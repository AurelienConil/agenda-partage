import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import apiDev from "./scripts/vite-api-plugin.js";

// Deux pages : l'agenda et les structures partenaires.
export default defineConfig({
  plugins: [vue(), apiDev()],
  build: {
    rollupOptions: {
      input: { index: "index.html", lieux: "lieux.html" },
    },
  },
});
