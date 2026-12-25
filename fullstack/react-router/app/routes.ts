import { index, route, type RouteConfig } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("api/checkout", "routes/checkout.ts"),
  route("api/orders/:reference", "routes/order.ts"),
  route("webhooks/keeway", "routes/keeway-webhook.ts"),
] satisfies RouteConfig;
