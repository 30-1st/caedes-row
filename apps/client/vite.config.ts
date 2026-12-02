// Caedes Row client build, created by Kymarli Fisher (D-74).
import { defineConfig } from "vite";

export default defineConfig({
  root: import.meta.dirname,
  publicDir: "public",
  server: { host: true, fs: { allow: ["../.."] } },
  // Three.js is most of the bundle (about 150 KB gzipped); one chunk keeps phone loading simple.
  build: {
    outDir: "dist",
    emptyOutDir: true,
    target: "es2022",
    chunkSizeWarningLimit: 800,
  },
});
