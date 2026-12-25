import type { KeewayButtonElement, KeewayButtonEventMap } from "@keeway/js";
import type { HTMLAttributes } from "preact";

type Events = { [K in keyof KeewayButtonEventMap as `on${K}`]?: (event: KeewayButtonEventMap[K]) => void };

declare module "preact" {
  namespace JSX {
    interface IntrinsicElements {
      "keeway-button": HTMLAttributes<KeewayButtonElement> &
        Events & {
          clientSecret?: string;
          fetchClientSecret?: () => Promise<string>;
          theme?: "black" | "white" | "outline";
          shape?: "rect" | "pill";
        };
    }
  }
}
