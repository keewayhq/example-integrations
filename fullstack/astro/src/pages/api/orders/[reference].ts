import type { APIRoute } from "astro";
import { getOrder } from "../../../lib/shop";

export const GET: APIRoute = async ({ params }) => {
  try {
    const order = await getOrder(params.reference!);
    return order ? Response.json(order) : Response.json({ error: "Unknown order" }, { status: 404 });
  } catch (err) {
    console.error(err);
    return Response.json({ error: "Could not reach Keeway. Try again." }, { status: 502 });
  }
};
