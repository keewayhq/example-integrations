import { defineEnvVars } from "@sveltejs/kit/env";

// Read when the server starts, so a build needs no keys.
const text = { schema: (value: string | undefined) => value };

export const variables = defineEnvVars({
  KEEWAY_SECRET_KEY: text,
  KEEWAY_PUBLISHABLE_KEY: text,
  KEEWAY_WEBHOOK_SECRET: text,
  KEEWAY_WEBHOOK_SECRET_OLD: text,
  APP_URL: text,
  KEEWAY_API_URL: text,
});
