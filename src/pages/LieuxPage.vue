<!--
  Page des structures partenaires :
    lieux.html            → liste des lieux
    lieux.html?lieu=ciel  → fiche d'un lieu + ses événements
-->
<script setup>
import { ref, computed, watch, onMounted } from "vue";
import {
  API_URL, LIEUX_URL, fmtDate, renderMarkdown,
  lieuUrl, fetchJson, byMonth, plural,
} from "../utils.js";
import EventCard from "../components/EventCard.vue";
import EventModal from "../components/EventModal.vue";

const lieux = ref([]);
const eventList = ref([]);
const loading = ref(true);
const error = ref("");

const wanted = new URLSearchParams(location.search).get("lieu");   // null = liste

const selected = ref(null);

onMounted(async () => {
  try {
    const [lieuxData, eventsData] = await Promise.all([
      fetchJson(LIEUX_URL),
      fetchJson(API_URL).catch(() => ({ events: [] })),
    ]);
    lieux.value = lieuxData.lieux || [];
    eventList.value = (eventsData.events || [])
      .filter(e => e.start)
      .map(e => ({ ...e, date: fmtDate(e.start, e.allDay) }));
  } catch (err) {
    error.value = err.message;
  } finally {
    loading.value = false;
  }
});

const venues = computed(() => new Set(lieux.value.map(l => l.slug)));
const lieu = computed(() => lieux.value.find(l => l.slug === wanted));
const lieuEvents = computed(() => eventList.value.filter(e => e.venue === wanted));
const months = computed(() => byMonth(lieuEvents.value));

watch(lieu, (l) => { if (l) document.title = `${l.name} — ALT GR`; });

const countLabel = (slug) => {
  const n = eventList.value.filter(e => e.venue === slug).length;
  return n ? plural(n, "événement") : "Aucun événement";
};

// Premières lignes de la description, en texte brut, pour la liste.
function excerpt(markdown, max = 180) {
  const tmp = document.createElement("div");
  tmp.innerHTML = renderMarkdown(markdown);
  // Espace entre paragraphes / lignes, sinon "grenoblois.Le point fort".
  tmp.querySelectorAll("p, br, li, h1, h2, h3, h4").forEach(el => el.after(" "));
  const text = tmp.textContent.replace(/\s+/g, " ").trim();
  return text.length > max ? text.slice(0, max).replace(/\s+\S*$/, "") + "…" : text;
}


</script>

<template>
  <header class="masthead">
    <p class="kicker"><a href="index.html">ALT GR</a> · arts numériques à Grenoble</p>
    <h1>{{ lieu ? lieu.name : "Structures partenaires" }}</h1>
    <p v-if="!lieu" class="sub">Les lieux et associations grenoblois qui font vivre l'agenda ALT GR.</p>
  </header>

  <nav class="controls">
    <a v-if="wanted" class="btn" href="lieux.html">← Toutes les structures</a>
    <a v-else class="btn" href="index.html">← Agenda</a>
  </nav>

  <div v-if="loading" class="skeleton">
    <div v-for="n in 3" :key="n" class="sk"></div>
  </div>

  <div v-else-if="error" class="state">
    <strong>Impossible de charger les structures.</strong><br>{{ error }}
  </div>

  <main v-else-if="!wanted">
    <div v-if="!lieux.length" class="state">Aucune structure pour le moment.</div>
    <div v-else class="grid">
      <a v-for="l in lieux" :key="l.slug" class="card venue-card" :href="lieuUrl(l.slug)">
        <div class="body">
          <h3>{{ l.name }}</h3>
          <p class="desc">{{ excerpt(l.description) }}</p>
          <span class="count">{{ countLabel(l.slug) }} →</span>
        </div>
      </a>
    </div>
  </main>

  <main v-else-if="!lieu">
    <div class="state">
      <strong>Structure introuvable.</strong><br>
      <a href="lieux.html">Voir toutes les structures</a>
    </div>
  </main>

  <main v-else>
    <article class="lieu-desc" v-html="renderMarkdown(lieu.description)"></article>

    <h2 class="section-title">
      {{ lieuEvents.length ? "À l'agenda" : "Aucun événement prévu ici pour le moment" }}
    </h2>

    <template v-for="m in months" :key="m.key">
      <div class="month-band">
        <h2>{{ m.label }}</h2>
        <span class="count">{{ plural(m.events.length, "événement") }}</span>
      </div>

      <div class="grid">
        <EventCard
          v-for="ev in m.events" :key="ev.id ?? ev.start + ev.title"
          :ev="ev" :venues="venues"
          @open="selected = ev"
        />
      </div>
    </template>
  </main>

  <EventModal :ev="selected" :venues="venues" @close="selected = null" />
</template>

<style scoped>
.venue-card { color: inherit; text-decoration: none; }
.venue-card .body { padding: 30px 18px 18px; display: flex; flex-direction: column; gap: 11px; flex: 1; }
.venue-card h3 {
  font-family: "Archivo Black", sans-serif;
  font-weight: 400;
  font-size: 24px;
  line-height: 1.12;
  margin: 0;
  letter-spacing: -0.01em;
}
.venue-card .desc { margin: 0; font-size: 14px; color: #463f37; }
.venue-card .count {
  margin-top: auto;
  font-size: 13px;
  font-weight: 600;
  color: var(--accent);
}
</style>
