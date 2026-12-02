import ICAL from "ical.js";
import { venueSlug, venueNameFromLocation } from "../lib/venue.js";
import { proxiedImageUrl } from "../lib/image-proxy.js";

// ---------------------------------------------------------------------------
// Cache en mémoire (persiste tant que l'instance serverless reste "chaude").
// Évite de marteler Nextcloud : un seul appel CalDAV toutes les CACHE_TTL_MS.
// ---------------------------------------------------------------------------
let cache = { data: null, fetchedAt: 0 };
const CACHE_TTL_MS = (Number(process.env.CACHE_TTL_SECONDS) || 300) * 1000;

// Requête CalDAV : on demande tous les VEVENT du calendrier sur une fenêtre.
function buildReportBody(rangeStart, rangeEnd) {
  return `<?xml version="1.0" encoding="utf-8" ?>
<c:calendar-query xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav">
  <d:prop>
    <d:getetag />
    <c:calendar-data />
  </d:prop>
  <c:filter>
    <c:comp-filter name="VCALENDAR">
      <c:comp-filter name="VEVENT">
        <c:time-range start="${rangeStart}" end="${rangeEnd}" />
      </c:comp-filter>
    </c:comp-filter>
  </c:filter>
</c:calendar-query>`;
}

// Formate une date JS en timestamp CalDAV (UTC, format basique iCal).
function toCalDavStamp(date) {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

// Extrait les blocs <calendar-data> de la réponse XML multistatus.
// On reste volontairement tolérant : pas de parseur XML lourd, juste les
// sections calendar-data qui contiennent le VCALENDAR brut.
function extractCalendarData(xml) {
  const blocks = [];
  const regex = /<(?:[a-z0-9]+:)?calendar-data[^>]*>([\s\S]*?)<\/(?:[a-z0-9]+:)?calendar-data>/gi;
  let m;
  while ((m = regex.exec(xml)) !== null) {
    const decoded = m[1]
      // entités numériques décimales (&#13; &#233; …) et hexadécimales (&#x...;)
      .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
      .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, "&");
    blocks.push(decoded.trim());
  }
  return blocks;
}

// Récupère une propriété custom X-... ou standard sur un VEVENT.
function getProp(vevent, name) {
  const p = vevent.getFirstProperty(name);
  return p ? p.getFirstValue() : null;
}

// Catégories qui masquent un événement du site public (brouillon / privé).
// Insensible à la casse et aux accents.
const HIDDEN_CATEGORIES = new Set(["brouillon", "draft", "prive", "private"]);

function stripAccents(s) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "");
}

function isHidden(categories) {
  return categories.some((c) => HIDDEN_CATEGORIES.has(stripAccents(c.trim().toLowerCase())));
}

// Genre / brouillon / privé se pilotent via des hashtags dans la description
// (ex. "#Théâtre #Brouillon"), plutôt que la propriété CALDAV CATEGORIES :
// les clients grand public (Calendrier macOS/iOS) n'exposent pas cette
// propriété dans leur interface, alors que la description reste éditable.
function extractHashtags(text) {
  if (!text) return { tags: [], cleaned: "" };
  const seen = new Set();
  const tags = [];
  const cleaned = text
    .replace(/(^|\s)#([\p{L}\p{N}_-]+)/gu, (_, pre, tag) => {
      if (!seen.has(tag)) { seen.add(tag); tags.push(tag); }
      return "";
    })
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return { tags, cleaned };
}

// Images : une ligne "IMAGE=https://…" dans la description (aucun client
// de calendrier grand public ne permet de régler la propriété IMAGE).
// Chaque ligne devient une image Markdown à sa place dans le texte, pour
// pouvoir alterner texte et images :
//   Texte\nIMAGE=https://site/1.jpg\nSuite  →  Texte\n![](</api/image?url=…1.jpg>)\nSuite
function extractImages(text) {
  const images = [];
  const withImages = text.replace(/^[ \t]*image[ \t]*=[ \t]*(\S+)[ \t]*$/gim, (line, url) => {
    if (!/^https?:\/\//i.test(url)) return line;
    const proxied = proxiedImageUrl(url); // voir lib/image-proxy.js
    images.push(proxied);
    return `![](<${proxied}>)`;
  });
  return { images, description: withImages };
}

// Lien « En savoir plus » de repli : si le champ URL est vide, la dernière
// ligne de la description qui ne contient qu'une adresse http(s) devient le
// lien (et est retirée du texte).
function extractLinkLine(text) {
  const lines = text.split("\n");
  for (let i = lines.length - 1; i >= 0; i--) {
    if (/^\s*https?:\/\/\S+\s*$/i.test(lines[i])) {
      const url = lines[i].trim();
      lines.splice(i, 1);
      return { url, description: lines.join("\n").replace(/\s+$/, "") };
    }
  }
  return { url: null, description: text };
}

// Transforme un VEVENT ical.js en objet JSON propre pour le front.
function normalizeEvent(vevent) {
  const event = new ICAL.Event(vevent);

  const { tags: categories, cleaned } = extractHashtags(event.description || "");
  const { images, description: withImages } = extractImages(cleaned);
  const propUrl = getProp(vevent, "url");
  const link = propUrl ? { url: null, description: withImages } : extractLinkLine(withImages);
  const description = link.description;

  // Vignette de la carte : la première image de la description, sinon la
  // propriété standard IMAGE (RFC 7986) si un client l'a renseignée.
  const imageProp = getProp(vevent, "image");
  const image = images[0] || (/^https?:\/\//i.test(imageProp || "") ? proxiedImageUrl(imageProp) : null);

  const start = event.startDate ? event.startDate.toJSDate() : null;
  const end = event.endDate ? event.endDate.toJSDate() : null;
  const allDay = event.startDate ? event.startDate.isDate : false;
  const location = event.location || "";

  return {
    uid: event.uid || null,
    title: event.summary || "(sans titre)",
    description, // Markdown, hashtags retirés, lignes IMAGE= changées en images
    location,
    venue: venueSlug(venueNameFromLocation(location)) || null, // clé vers /api/lieux
    categories,
    image,
    images, // images insérées dans la description, dans l'ordre
    url: propUrl || link.url,
    start: start ? start.toISOString() : null,
    end: end ? end.toISOString() : null,
    allDay,
  };
}

// Interroge Nextcloud et renvoie la liste normalisée d'événements.
async function fetchEvents() {
  const base = process.env.CALDAV_URL;
  const user = process.env.CALDAV_USERNAME;
  const pass = process.env.CALDAV_PASSWORD;

  if (!base || !user || !pass) {
    throw new Error(
      "Configuration manquante : définis CALDAV_URL, CALDAV_USERNAME et CALDAV_PASSWORD dans les variables d'environnement Vercel."
    );
  }

  // Fenêtre temporelle : par défaut, 1 mois en arrière à 1 an en avant.
  const now = new Date();
  const pastDays = Number(process.env.RANGE_PAST_DAYS) || 30;
  const futureDays = Number(process.env.RANGE_FUTURE_DAYS) || 365;
  const rangeStart = new Date(now.getTime() - pastDays * 86400000);
  const rangeEnd = new Date(now.getTime() + futureDays * 86400000);

  const auth = "Basic " + Buffer.from(`${user}:${pass}`).toString("base64");

  const res = await fetch(base, {
    method: "REPORT",
    headers: {
      Authorization: auth,
      "Content-Type": "application/xml; charset=utf-8",
      Depth: "1",
    },
    body: buildReportBody(toCalDavStamp(rangeStart), toCalDavStamp(rangeEnd)),
  });

  if (res.status === 401) {
    throw new Error(
      "Authentification refusée (401). Vérifie l'app password Nextcloud et le nom d'utilisateur."
    );
  }
  if (!res.ok) {
    throw new Error(`Le serveur CalDAV a répondu ${res.status} ${res.statusText}.`);
  }

  const xml = await res.text();
  const calendarBlocks = extractCalendarData(xml);

  const events = [];
  for (const block of calendarBlocks) {
    try {
      const jcal = ICAL.parse(block);
      const comp = new ICAL.Component(jcal);
      const vevents = comp.getAllSubcomponents("vevent");
      for (const ve of vevents) {
        const normalized = normalizeEvent(ve);
        if (!isHidden(normalized.categories)) events.push(normalized);
      }
    } catch (e) {
      // Un bloc malformé ne doit pas faire échouer tout l'agenda.
      console.error("Bloc iCal ignoré :", e.message);
    }
  }

  // Tri par date de début croissante par défaut.
  events.sort((a, b) => {
    if (!a.start) return 1;
    if (!b.start) return -1;
    return new Date(a.start) - new Date(b.start);
  });

  return events;
}

export default async function handler(req, res) {
  // CORS : la page front peut être hébergée ailleurs (GitHub Pages, etc.).
  const allowed = process.env.ALLOWED_ORIGIN || "*";
  res.setHeader("Access-Control-Allow-Origin", allowed);
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  try {
    const fresh = Date.now() - cache.fetchedAt < CACHE_TTL_MS;
    if (cache.data && fresh) {
      res.setHeader("X-Cache", "HIT");
      res.setHeader("Cache-Control", "public, max-age=60");
      res.status(200).json({ events: cache.data, cached: true });
      return;
    }

    const events = await fetchEvents();
    cache = { data: events, fetchedAt: Date.now() };

    res.setHeader("X-Cache", "MISS");
    res.setHeader("Cache-Control", "public, max-age=60");
    res.status(200).json({ events, cached: false });
  } catch (err) {
    console.error(err);
    // Si on a un cache, même périmé, mieux vaut le servir qu'une erreur.
    if (cache.data) {
      res.setHeader("X-Cache", "STALE");
      res.status(200).json({ events: cache.data, cached: true, stale: true });
      return;
    }
    res.status(500).json({ error: err.message });
  }
}
