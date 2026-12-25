import { defineConfig } from "vite";
import preact from "@preact/preset-vite";

export default defineConfig({
  plugins: [preact()],
  // Any server from ../../servers, running on port 4242.
  server: { proxy: { "/api": "http://localhost:4242" } },
});
