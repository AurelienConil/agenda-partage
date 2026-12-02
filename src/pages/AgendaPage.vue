<script setup>
import { ref, computed, onMounted } from "vue";
import {
  API_URL, LIEUX_URL, categoryColor, fmtDate, fetchJson, byMonth, plural,
} from "../utils.js";
import EventCard from "../components/EventCard.vue";
import EventModal from "../components/EventModal.vue";

const eventList = ref([]);
const venues = ref(new Set());      // slugs qui ont une fiche lieu
const loading = ref(true);
const error = ref("");
const stale = ref(false);

const sort = ref("date");           // "date" | "category"
const activeCategories = ref(new Set());
const selected = ref(null);         // événement affiché dans la modale

onMounted(async () => {
  try {
    // Les lieux sont un bonus : s'ils ne chargent pas, l'agenda s'affiche
    // quand même, avec les lieux en texte simple.
    const [data, lieux] = await Promise.all([
      fetchJson(API_URL),
      fetchJson(LIEUX_URL).catch(() => ({ lieux: [] })),
    ]);
    eventList.value = (data.events || [])
      .filter(e => e.start)
      .map(e => ({ ...e, date: fmtDate(e.start, e.allDay) }));
    venues.value = new Set((lieux.lieux || []).map(l => l.slug));
    stale.value = !!data.stale;
  } catch (err) {
    error.value = err.message;
  } finally {
    loading.value = false;
  }
});

const allCategories = computed(() => {
  const all = new Set();
  eventList.value.forEach(e => e.categories.forEach(c => all.add(c)));
  return [...all].sort((a, b) => a.localeCompare(b, "fr"));
});

const filtered = computed(() =>
  activeCategories.value.size === 0
    ? eventList.value
    : eventList.value.filter(e => e.categories.some(c => activeCategories.value.has(c)))
);

// Un événement sans genre est rangé sous « Sans genre ».
const NO_CATEGORY = "Sans genre";
const inCategory = (ev, category) =>
  ev.categories.includes(category) || (category === NO_CATEGORY && !ev.categories.length);

// Sections affichées : par mois, ou par genre (un événement peut figurer
// dans plusieurs genres).
const sections = computed(() => {
  if (sort.value === "date") return byMonth(filtered.value);
  return [...allCategories.value, NO_CATEGORY]
    .map(category => ({
      key: category,
      label: category,
      color: categoryColor(category),
      events: filtered.value.filter(ev => inCategory(ev, category)),
    }))
    .filter(section => section.events.length);
});

function toggleCategory(category) {
  const next = new Set(activeCategories.value);
  next.has(category) ? next.delete(category) : next.add(category);
  activeCategories.value = next;
}
</script>

<template>
  <header class="masthead">
    <p class="kicker">Arts numériques · hybrides · expérimentaux · nouveaux médias — Grenoble</p>
    <h1>ALT&nbsp;GR</h1>
    <p class="sub">L'agenda partagé des structures culturelles grenobloises : arts numériques, arts hybrides, création expérimentale et nouveaux médias.</p>
  </header>

  <section v-if="eventList.length" class="controls">
    <div class="control-group">
      <label>Trier</label>
      <div class="seg" role="group" aria-label="Trier les événements">
        <button :aria-pressed="sort === 'date'" @click="sort = 'date'">Par date</button>
        <button :aria-pressed="sort === 'category'" @click="sort = 'category'">Par genre</button>
      </div>
    </div>
    <div class="control-group" style="flex:1; min-width:240px;">
      <label>Filtrer par genre</label>
      <div class="chips">
        <button
          v-for="category in allCategories" :key="category"
          class="chip"
          :style="{ '--cat': categoryColor(category) }"
          :aria-pressed="activeCategories.has(category)"
          @click="toggleCategory(category)"
        >{{ category }}</button>
      </div>
    </div>
    <div class="control-group control-end">
      <a class="btn" href="lieux.html">Structures partenaires →</a>
    </div>
  </section>

  <div v-if="loading" class="skeleton">
    <div v-for="n in 6" :key="n" class="sk"></div>
  </div>

  <div v-else-if="error" class="state">
    <strong>Impossible de charger l'agenda.</strong><br>{{ error }}<br><br>
    Vérifie que l'API <code>{{ API_URL }}</code> répond et que les variables d'environnement Nextcloud sont configurées.
  </div>

  <div v-else-if="!eventList.length" class="state">
    <strong>Agenda vide.</strong><br>Aucun événement n'a été trouvé sur la période.
  </div>

  <main v-else>
    <div v-if="!filtered.length" class="state">Aucun événement ne correspond à ce filtre.</div>

    <template v-for="section in sections" :key="section.key">
      <div class="month-band">
        <h2 :style="section.color ? { color: section.color } : null">{{ section.label }}</h2>
        <span class="count">{{ plural(section.events.length, "événement") }}</span>
      </div>

      <div class="grid">
        <EventCard
          v-for="ev in section.events" :key="ev.id ?? ev.start + ev.title"
          :ev="ev" :venues="venues"
          @open="selected = ev"
        />
      </div>
    </template>
  </main>

  <footer v-if="eventList.length">
    <span>{{ plural(eventList.length, "événement") }}<template v-if="stale"> · données en cache</template></span>
    <span>ALT GR · agenda partagé, mis à jour régulièrement</span>
  </footer>

  <EventModal :ev="selected" :venues="venues" @close="selected = null" />
</template>
