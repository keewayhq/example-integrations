export function keewayFailed(err: Error): never {
  console.error(err);
  throw createError({ statusCode: 502, statusMessage: "Could not reach Keeway. Try again." });
}
