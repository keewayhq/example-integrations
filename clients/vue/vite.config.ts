import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

export default defineConfig({
  plugins: [vue({ template: { compilerOptions: { isCustomElement: (tag) => tag === "keeway-button" } } })],
  // Any server from ../../servers, running on port 4242.
  server: { proxy: { "/api": "http://localhost:4242" } },
});
