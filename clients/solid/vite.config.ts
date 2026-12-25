import { defineConfig } from "vite";
import solid from "vite-plugin-solid";

export default defineConfig({
  plugins: [solid()],
  // Any server from ../../servers, running on port 4242.
  server: { proxy: { "/api": "http://localhost:4242" } },
});
