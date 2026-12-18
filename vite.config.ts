import { defineConfig } from "vite";
import dyadComponentTagger from "@dyad-sh/react-vite-component-tagger";
import react from "@vitejs/plugin-react-swc";
import path from "path";

export default defineConfig(() => ({
  root: path.resolve(__dirname),
  server: {
    host: "::",
    port: 8080,
    proxy: {
      "/__": "http://localhost:8080",
      "/_next": "http://localhost:8080",
      // Dev saja: Worker produksi hanya mengizinkan origin resmi, sehingga fetch
      // lintas-origin dari localhost/LAN diblokir CORS. Proxy ini membuat /api
      // same-origin saat pengembangan tanpa mengubah perilaku produksi.
      "/api": {
        // SIPAKSA_API_TARGET dipakai untuk menguji Worker staging (wrangler dev
        // --remote) tanpa mengubah target produksi.
        target:
          process.env.SIPAKSA_API_TARGET ||
          "https://sipaksa.azaseradigital.workers.dev",
        changeOrigin: true,
      },
    },
    watch: {
      ignored: [
        "**/.git/**",
        "**/node_modules/**",
        "**/dist/**",
        "**/.firebase/**",
      ],
    }
  },
  plugins: [dyadComponentTagger(), react()],
  build: {
    emptyOutDir: true,
    rollupOptions: {
      output: {
        entryFileNames: `assets/[name]-[hash]-${Date.now()}.js`,
        chunkFileNames: `assets/[name]-[hash]-${Date.now()}.js`,
        assetFileNames: `assets/[name]-[hash]-${Date.now()}.[ext]`,
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));