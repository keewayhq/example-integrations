export default defineEventHandler(async (event) => {
  // The signature covers the raw body, so do not use readBody() here.
  const raw = (await readRawBody(event)) ?? "";
  if (!(await receiveWebhook(raw, getHeader(event, "Keeway-Signature")))) {
    throw createError({ statusCode: 400, statusMessage: "Bad signature" });
  }
  return { received: true };
});
