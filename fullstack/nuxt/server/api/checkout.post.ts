export default defineEventHandler(async (event) => {
  const { productId } = await readBody(event);
  const checkout = await createCheckout(productId).catch(keewayFailed);
  if (!checkout) throw createError({ statusCode: 404, statusMessage: "Unknown product" });
  setResponseStatus(event, 201);
  return checkout;
});
