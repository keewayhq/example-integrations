import { randomUUID } from "node:crypto";
import { Injectable, Logger, NotFoundException } from "@nestjs/common";
import { createKeeway } from "@keeway/js/server";

// Prices live on the server. Amounts are text, never floats.
export const products = [
  { id: "tote", name: "Ankara tote bag", amount: "18500.00", currency: "NGN" },
  { id: "mug", name: "Enamel mug", amount: "12.50", currency: "USD" },
] as const;

interface Order {
  reference: string;
  sessionId: string;
  status: "pending" | "paid";
}

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);
  private readonly appUrl = process.env.APP_URL ?? "http://localhost:4242";
  private readonly orders = new Map<string, Order>(); // use your database here
  private readonly keeway = createKeeway({
    secretKey: process.env.KEEWAY_SECRET_KEY!,
    apiUrl: process.env.KEEWAY_API_URL, // leave unset, for our tests only
  });

  async checkout(productId: string) {
    const product = products.find((p) => p.id === productId);
    if (!product) throw new NotFoundException({ error: "Unknown product" });

    const reference = `ORD-${randomUUID().slice(-12)}`;
    const session = await this.keeway.checkout.sessions.create(
      {
        amount: product.amount,
        currency: product.currency,
        reference,
        description: product.name,
        success_url: `${this.appUrl}/?order=${reference}`,
        cancel_url: this.appUrl,
      },
      { idempotencyKey: reference },
    );
    this.orders.set(reference, { reference, sessionId: session.id, status: "pending" });
    return { clientSecret: session.client_secret, reference };
  }

  async status(reference: string) {
    const order = this.orders.get(reference);
    if (!order) throw new NotFoundException({ error: "Unknown order" });
    // The webhook may still be on its way, so ask Keeway.
    if (order.status !== "paid") {
      const session = await this.keeway.checkout.sessions.retrieve(order.sessionId);
      if (session.status === "paid") this.markPaid(reference);
    }
    return { reference, status: order.status };
  }

  markPaid(reference: string) {
    const order = this.orders.get(reference);
    if (!order || order.status === "paid") return; // webhooks can repeat
    order.status = "paid";
    this.logger.log(`Order ${reference} is paid. Ship it.`);
  }
}
