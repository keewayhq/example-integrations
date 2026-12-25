import { defineConfig } from "vite";

export default defineConfig({
  // Any server from ../../servers, running on port 4242.
  server: { proxy: { "/api": "http://localhost:4242" } },
});
