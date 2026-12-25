import { existsSync } from "node:fs";
import { reactRouter } from "@react-router/dev/vite";
import { defineConfig } from "vite";

if (existsSync(".env")) process.loadEnvFile(); // gives the server its keys in dev

export default defineConfig({ plugins: [reactRouter()] });
