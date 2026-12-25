import { createCheckout } from "#lib/server/shop.ts";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async ({ request }) => {
  const { productId } = await request.json();
  try {
    const checkout = await createCheckout(productId);
    return checkout ? Response.json(checkout, { status: 201 }) : Response.json({ error: "Unknown product" }, { status: 404 });
  } catch (err) {
    console.error(err);
    return Response.json({ error: "Could not reach Keeway. Try again." }, { status: 502 });
  }
};
