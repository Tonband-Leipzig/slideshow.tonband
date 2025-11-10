import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    proxy: {
      // Proxy Gallery API to remote server to avoid CORS in development
      "/gallery-api/": {
        target: "https://www.tonbandleipzig.de/tonband/Slideshow/",
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/gallery-api\//, ""),
      },
      // Proxy API requests to remote server to avoid CORS in development
      "/api/": {
        target: process.env.VITE_GALLERY_API_URL || process.env.VITE_SERVER_BASE_URL || "",
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/api\//, (process.env.VITE_GALLERY_API_URL ? "" : "api/")),
      },
      // Proxy uploads (images) to remote server to avoid CORS in development
      "/uploads/": {
        // If env is relative (starts with '/'), fall back to production host for dev proxy
        target: (process.env.VITE_UPLOADS_PUBLIC_BASE && !process.env.VITE_UPLOADS_PUBLIC_BASE.startsWith('/'))
          ? process.env.VITE_UPLOADS_PUBLIC_BASE
          : "https://www.tonbandleipzig.de/tonband/uploads/",
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/uploads\//, ""),
      },
    },
  },
  plugins: [
    react(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
