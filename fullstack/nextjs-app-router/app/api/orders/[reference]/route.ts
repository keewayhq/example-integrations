import { getOrder } from "@/lib/shop";

export async function GET(_request: Request, { params }: RouteContext<"/api/orders/[reference]">) {
  const { reference } = await params;
  try {
    const order = await getOrder(reference);
    return order ? Response.json(order) : Response.json({ error: "Unknown order" }, { status: 404 });
  } catch (err) {
    console.error(err);
    return Response.json({ error: "Could not reach Keeway. Try again." }, { status: 502 });
  }
}
