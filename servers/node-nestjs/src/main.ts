import "reflect-metadata";
import { resolve } from "node:path";
import { Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { KeewayErrorFilter } from "./keeway-error.filter.js";
import { OrdersService } from "./orders.service.js";
import { ShopController } from "./shop.controller.js";
import { WebhookController } from "./webhook.controller.js";

@Module({ controllers: [ShopController, WebhookController], providers: [OrdersService] })
class AppModule {}

const port = Number(process.env.PORT ?? 4242);
const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true });
app.useGlobalFilters(new KeewayErrorFilter());
app.useStaticAssets(resolve(process.env.CLIENT_DIR ?? "../../clients/html"));
await app.listen(port);
