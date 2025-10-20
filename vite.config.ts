import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    proxy: {
      // Proxy API requests to remote server to avoid CORS in development
      "/api/": {
        target: process.env.VITE_GALLERY_API_URL || process.env.VITE_SERVER_BASE_URL || "",
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/api\//, (process.env.VITE_GALLERY_API_URL ? "" : "api/")),
      },
      // Proxy uploads (images) to remote server to avoid CORS in development
      "/uploads/": {
        target: process.env.VITE_UPLOADS_PUBLIC_BASE || "",
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/uploads\//, ""),
      },
    },
  },
  plugins: [
    react(),
    mode === 'development' && componentTagger(),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
