// Fonctions pures partagées entre les pages (ce ne sont pas des composables).
import { marked } from "marked";
import DOMPurify from "dompurify";

export const API_URL = "/api/events";
export const LIEUX_URL = "/api/lieux";

const MONTHS = ["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];

export const categoryColor = (name) => {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360;
  return `hsl(${h} 52% 42%)`;
};

export function fmtDate(iso, allDay) {
  const d = new Date(iso);
  return {
    day: d.getDate(),
    monthYear: `${MONTHS[d.getMonth()].slice(0,3)} ${d.getFullYear()}`,
    monthFull: `${MONTHS[d.getMonth()]} ${d.getFullYear()}`,
    monthKey: `${d.getFullYear()}-${String(d.getMonth()).padStart(2,"0")}`,
    time: allDay ? "Toute la journée" : d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }),
  };
}

// Markdown → HTML assaini, à utiliser avec v-html uniquement.
//   stripImages     : aperçu de carte (texte seul, sans image ni paragraphe vide)
//   trimImageBreaks : fenêtre de détail (l'image est en bloc : le <br> qui
//                     l'entoure ferait un trou)
export function renderMarkdown(src, { stripImages = false, trimImageBreaks = false } = {}) {
  if (!src) return "";
  const html = DOMPurify.sanitize(marked.parse(src, { breaks: true }));
  if (!stripImages && !trimImageBreaks) return html;

  const tpl = document.createElement("template");
  tpl.innerHTML = html;
  if (stripImages) {
    tpl.content.querySelectorAll("img").forEach(img => img.remove());
    tpl.content.querySelectorAll("p").forEach(p => { if (!p.textContent.trim()) p.remove(); });
  }
  if (trimImageBreaks) {
    tpl.content.querySelectorAll("img").forEach(img => {
      [img.previousSibling, img.nextSibling].forEach(n => { if (n?.nodeName === "BR") n.remove(); });
    });
  }
  return tpl.innerHTML;
}

export function safeUrl(u) {
  try {
    const parsed = new URL(u, location.origin);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") return parsed.href;
  } catch {}
  return null;
}

export const lieuUrl = (slug) => `lieux.html?lieu=${encodeURIComponent(slug)}`;

export async function fetchJson(url) {
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error("HTTP " + res.status);
  return res.json();
}

// Regroupe des événements (déjà triés) par mois, dans l'ordre chronologique.
// Chaque événement doit porter sa date formatée dans `date` (voir fmtDate).
export function byMonth(events) {
  const groups = new Map();
  events.forEach(e => {
    if (!groups.has(e.date.monthKey)) groups.set(e.date.monthKey, []);
    groups.get(e.date.monthKey).push(e);
  });
  return [...groups.keys()].sort().map(key => ({
    key,
    label: groups.get(key)[0].date.monthFull,
    events: groups.get(key),
  }));
}

export const plural = (n, word) => `${n} ${word}${n > 1 ? "s" : ""}`;
