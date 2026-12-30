import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const root = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  base: "./",
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        editor: resolve(root, "index.html"),
        player: resolve(root, "player.html")
      },
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          if (id.includes("/react/") || id.includes("/react-dom/") || id.includes("/scheduler/")) return "vendor-react";
          if (id.includes("/three/")) return "vendor-three";
          if (id.includes("/@supabase/")) return "vendor-supabase";
          if (id.includes("/lucide-react/")) return "vendor-icons";
          return undefined;
        }
      }
    }
  }
});
