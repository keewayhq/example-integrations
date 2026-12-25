import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Any server from ../../servers, running on port 4242.
  server: { proxy: { "/api": "http://localhost:4242" } },
});
