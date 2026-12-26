import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  build: { target: "chrome120", assetsInlineLimit: 0 },
  server: { port: 1420, strictPort: true, proxy: { "/api": "http://127.0.0.1:4317" } },
});
