import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  publicDir: "public",
  build: {
    outDir: "dist-game",
    emptyOutDir: true,
    rollupOptions: {
      input: "player.html",
      output: {
        manualChunks(id) {
          if (id.includes("/node_modules/three/")) return "game-three";
          return undefined;
        },
      },
    },
  },
});
