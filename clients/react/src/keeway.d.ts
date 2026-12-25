import type { KeewayButtonElement, KeewayButtonEventMap } from "@keeway/js";
import type { DetailedHTMLProps, HTMLAttributes } from "react";

type Events = { [K in keyof KeewayButtonEventMap as `on${K}`]?: (event: KeewayButtonEventMap[K]) => void };

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "keeway-button": DetailedHTMLProps<HTMLAttributes<KeewayButtonElement>, KeewayButtonElement> &
        Events & {
          clientSecret?: string;
          fetchClientSecret?: () => Promise<string>;
          theme?: "black" | "white" | "outline";
          shape?: "rect" | "pill";
        };
    }
  }
}
