import {
  BadRequestException,
  Controller,
  Headers,
  HttpCode,
  Post,
  Req,
  type RawBodyRequest,
} from "@nestjs/common";
import type { Request } from "express";
import { verifyWebhook, WebhookSignatureError, type KeewayEvent } from "@keeway/js/server";
import { OrdersService } from "./orders.service.js";

@Controller("webhooks/keeway")
export class WebhookController {
  constructor(private readonly orders: OrdersService) {}

  @Post()
  @HttpCode(200)
  async receive(@Req() req: RawBodyRequest<Request>, @Headers("keeway-signature") signature?: string) {
    let event: KeewayEvent;
    try {
      // The signature covers the raw body. main.ts turns rawBody on.
      event = await verifyWebhook(req.rawBody?.toString("utf8") ?? "", signature, [
        process.env.KEEWAY_WEBHOOK_SECRET ?? "",
        process.env.KEEWAY_WEBHOOK_SECRET_OLD ?? "",
      ]);
    } catch (err) {
      if (err instanceof WebhookSignatureError) throw new BadRequestException({ error: "Bad signature" });
      throw err;
    }
    if (event.type === "checkout.session.paid") this.orders.markPaid(event.data.reference);
    return { received: true };
  }
}
