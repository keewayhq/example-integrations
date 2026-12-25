import { existsSync } from "node:fs";
import node from "@astrojs/node";
import { defineConfig } from "astro/config";

if (existsSync(".env")) process.loadEnvFile(); // gives the server its keys in dev

export default defineConfig({
  output: "server",
  adapter: node({ mode: "standalone" }),
});
