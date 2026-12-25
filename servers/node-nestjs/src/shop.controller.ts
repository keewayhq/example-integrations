import { Body, Controller, Get, Param, Post } from "@nestjs/common";
import { OrdersService, products } from "./orders.service.js";

@Controller("api")
export class ShopController {
  constructor(private readonly orders: OrdersService) {}

  @Get("products")
  products() {
    return { publishableKey: process.env.KEEWAY_PUBLISHABLE_KEY, products };
  }

  @Post("checkout")
  checkout(@Body() body: { productId: string }) {
    return this.orders.checkout(body.productId);
  }

  @Get("orders/:reference")
  order(@Param("reference") reference: string) {
    return this.orders.status(reference);
  }
}
