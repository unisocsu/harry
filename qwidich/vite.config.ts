import { defineConfig } from "vite";

// base './' — so the same build works on GitHub Pages under /harry/qwidich/
export default defineConfig({
  base: "./",
  server: { port: 5173 },
  build: { target: "es2022", assetsInlineLimit: 0, chunkSizeWarningLimit: 700 },
});
