export default defineEventHandler(async (event) => {
  const order = await getOrder(getRouterParam(event, "reference")!).catch(keewayFailed);
  if (!order) throw createError({ statusCode: 404, statusMessage: "Unknown order" });
  return order;
});
