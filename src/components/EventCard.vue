<script setup>
import { ref, computed, watch } from "vue";
import { categoryColor, renderMarkdown, safeUrl, lieuUrl } from "../utils.js";

// Un événement. La carte prend la largeur de son conteneur : étroite dans
// la grille, large dans la fenêtre de détail.
//   réduit (défaut) : aperçu ; un clic émet « open »
//   `full` : image et description en entier
const props = defineProps({
  ev: { type: Object, required: true },
  venues: { type: Set, default: () => new Set() },   // slugs qui ont une fiche lieu
  full: Boolean,
});
const emit = defineEmits(["open"]);

// Une image qui ne charge pas (site source en panne, lien mort…) disparaît
// au lieu de laisser une icône cassée.
const imageBroken = ref(false);
watch(() => props.ev.image, () => { imageBroken.value = false; });

// En complet, si le texte a ses propres images, la vignette fait doublon.
const showThumb = computed(() =>
  props.ev.image && !imageBroken.value && !(props.full && (props.ev.images || []).length)
);
const link = computed(() => props.ev.url && safeUrl(props.ev.url));
const hasVenue = computed(() => props.ev.venue && props.venues.has(props.ev.venue));

// Un clic ouvre le détail, sauf sur un lien de la carte.
function onClick(e) {
  if (!props.full && !e.target.closest("a")) emit("open");
}
// Les images du Markdown sont injectées en v-html : l'événement error ne
// remonte pas, on l'écoute en phase de capture.
function onDescImgError(e) {
  if (e.target.tagName === "IMG") e.target.remove();
}
</script>

<template>
  <article
    class="card"
    :class="{ full, 'no-thumb': !showThumb }"
    :tabindex="full ? undefined : 0"
    :role="full ? undefined : 'button'"
    :aria-label="full ? undefined : `Voir le détail : ${ev.title}`"
    @click="onClick"
    @keydown.enter.self.prevent="!full && emit('open')"
    @keydown.space.self.prevent="!full && emit('open')"
  >
    <img v-if="showThumb" class="thumb" :src="ev.image" alt="" :loading="full ? undefined : 'lazy'" @error="imageBroken = true">

    <div class="body">
      <span class="date-tag">
        <span class="d">{{ ev.date.day }}</span>
        <span class="my">{{ ev.date.monthYear }}</span>
        <span class="time">· {{ ev.date.time }}</span>
      </span>
      <h3>{{ ev.title }}</h3>
      <template v-if="ev.location">
        <a v-if="hasVenue" class="loc" :href="lieuUrl(ev.venue)">↳ {{ ev.location }}</a>
        <div v-else class="loc">↳ {{ ev.location }}</div>
      </template>
      <div
        v-if="ev.description" class="desc"
        @error.capture="onDescImgError"
        v-html="renderMarkdown(ev.description, full ? { trimImageBreaks: true } : { stripImages: true })"
      ></div>
      <a v-if="link" class="more" :href="link" target="_blank" rel="noopener noreferrer">En savoir plus →</a>
      <div v-if="ev.categories.length" class="cats">
        <span v-for="category in ev.categories" :key="category" class="tag" :style="{ '--cat': categoryColor(category) }">{{ category }}</span>
      </div>
    </div>
  </article>
</template>

<style scoped>
.card:not(.full) { cursor: pointer; }

.thumb {
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  display: block;
  background: var(--paper-deep);
  border-bottom: 1px solid var(--line);
}
.full .thumb { aspect-ratio: auto; height: auto; }

.body { padding: 20px 18px 18px; display: flex; flex-direction: column; gap: 11px; flex: 1; }
.no-thumb .body { padding-top: 30px; }

.date-tag {
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
  font-family: "Fraunces", serif;
  color: var(--accent);
}

.date-tag .d { font-size: 30px; font-weight: 600; line-height: 1; }
.date-tag .my { font-size: 13px; text-transform: uppercase; letter-spacing: 0.1em; color: var(--ink-soft); }
.date-tag .time { font-size: 13px; color: var(--ink-soft); letter-spacing: 0.02em; }

h3 {
  font-family: "Archivo Black", sans-serif;
  font-weight: 400;
  font-size: 19px;
  line-height: 1.12;
  margin: 0;
  letter-spacing: -0.01em;
}
.full h3 { font-size: clamp(26px, 5vw, 40px); line-height: 1.05; }

.loc {
  font-size: 13px;
  color: var(--ink-soft);
  display: flex;
  align-items: center;
  gap: 5px;
}

a.loc { text-decoration: none; width: fit-content; }
a.loc:hover { color: var(--ink); text-decoration: underline; }

.desc {
  font-size: 14px;
  color: #463f37;
  margin-top: 2px;
  /* Aperçu : le texte complet est dans la fenêtre de détail. */
  display: -webkit-box;
  -webkit-line-clamp: 4;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.full .desc { display: block; font-size: 16px; overflow: visible; }

.desc :deep(p) { margin: 0 0 8px; }
.desc :deep(p:last-child) { margin-bottom: 0; }
.desc :deep(ul), .desc :deep(ol) { margin: 0 0 8px; padding-left: 18px; }
.desc :deep(a) { color: var(--accent); }
.desc :deep(strong) { font-weight: 600; }
/* Images de la description : pleine largeur de la carte, bord à bord. */
.desc :deep(img) {
  display: block;
  width: calc(100% + 36px);
  max-width: none;
  height: auto;
  margin: 16px -18px;
}

.more {
  align-self: flex-start;
  font-size: 13px;
  font-weight: 600;
  color: var(--accent);
  text-decoration: none;
}
.full .more { font-size: 15px; }
.more:hover { text-decoration: underline; }

.cats { display: flex; flex-wrap: wrap; gap: 6px; margin-top: auto; padding-top: 6px; }

/* Fenêtre de détail : les genres passent sous la date, avant le titre. */
.full .date-tag { order: -2; }
.full .cats { order: -1; margin-top: 0; padding-top: 0; }

.tag {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.04em;
  padding: 3px 9px;
  border-radius: 999px;
  color: #fff;
  background: var(--cat, var(--ink-soft));
}
</style>
