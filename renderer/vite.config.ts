import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

// Vite adds crossorigin="anonymous" to module scripts; this breaks CORS
// when Electron loads the built HTML via file:// protocol.
const removeCrossOrigin = {
  name: "remove-crossorigin",
  transformIndexHtml(html: string) {
    return html.replace(/\s+crossorigin(?:="[^"]*")?/g, "");
  },
};

export default defineConfig({
  root: path.resolve(__dirname),
  base: "./",
  plugins: [react(), removeCrossOrigin],
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    strictPort: true,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});
