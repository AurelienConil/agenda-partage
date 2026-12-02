<script setup>
import { ref, watch } from "vue";
import EventCard from "./EventCard.vue";

// Fenêtre de détail : montre l'événement `ev` dans une carte large.
// `ev` à null = fermée ; la fermeture émet « close ».
const props = defineProps({
  ev: { type: Object, default: null },
  venues: { type: Set, default: () => new Set() },
});
const emit = defineEmits(["close"]);

const dialog = ref(null);

watch(() => props.ev, (ev) => {
  const el = dialog.value;
  if (!el) return;
  if (ev && !el.open) { el.showModal(); el.scrollTop = 0; }
  else if (!ev && el.open) el.close();
}, { flush: "post" });

function onBackdropClick(e) {
  if (e.target === dialog.value) emit("close");
}
</script>

<template>
  <dialog ref="dialog" @click="onBackdropClick" @close="emit('close')">
    <button class="close" type="button" aria-label="Fermer" @click="emit('close')">×</button>
    <EventCard v-if="ev" :ev="ev" :venues="venues" full />
  </dialog>
</template>

<style scoped>
dialog {
  width: min(760px, calc(100% - 32px));
  max-height: calc(100dvh - 48px);
  padding: 0;
  border: 0;
  background: transparent;   /* la carte fait la surface */
  color: var(--ink);
  overflow-y: auto;
  overscroll-behavior: contain;
}

dialog::backdrop { background: rgba(20, 20, 20, 0.62); }

/* Reste visible en haut à droite pendant le défilement, par-dessus l'image
   (la marge négative lui retire sa place dans le flux). */
.close {
  position: sticky;
  top: 12px;
  display: block;
  margin: 12px 12px -52px auto;
  z-index: 4;
  width: 40px;
  height: 40px;
  border: 1.5px solid var(--ink);
  border-radius: 50%;
  background: var(--card);
  color: var(--ink);
  font-size: 24px;
  line-height: 1;
  cursor: pointer;
}
.close:hover { background: var(--ink); color: var(--card); }

@media (max-width: 560px) {
  dialog { width: calc(100% - 16px); max-height: calc(100dvh - 16px); }
}
</style>
