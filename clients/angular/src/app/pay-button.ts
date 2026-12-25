import { Component, CUSTOM_ELEMENTS_SCHEMA, input, output } from "@angular/core";
import "@keeway/js/element"; // registers <keeway-button>
import type { KeewayButtonEventMap } from "@keeway/js";
import { confirmOrder, startCheckout } from "./api";

@Component({
  selector: "app-pay-button",
  schemas: [CUSTOM_ELEMENTS_SCHEMA], // lets the template use <keeway-button>
  template: `
    <keeway-button
      [fetchClientSecret]="fetchClientSecret"
      (keeway-sent)="sent($event)"
      (keeway-failed)="failed($event)"
      (keeway-error)="broken($event)"
    ></keeway-button>
  `,
})
export class PayButton {
  readonly productId = input.required<string>();
  readonly say = output<string>();
  private reference = "";

  // An arrow function, because the button calls it on its own.
  protected readonly fetchClientSecret = async () => {
    this.say.emit("");
    const checkout = await startCheckout(this.productId());
    this.reference = checkout.reference;
    return checkout.clientSecret;
  };

  protected async sent(event: Event) {
    const { amount } = (event as KeewayButtonEventMap["keeway-sent"]).detail;
    // Less or more cancels the order, so only "exact" is worth a check.
    if (amount !== "exact") return this.say.emit(`You sent ${amount} than the order. All of the money goes back by itself.`);
    try {
      this.say.emit(await confirmOrder(this.reference));
    } catch (err) {
      this.say.emit((err as Error).message);
    }
  }

  protected failed(event: Event) {
    const { reason } = (event as KeewayButtonEventMap["keeway-failed"]).detail;
    this.say.emit(reason === "cancelled" ? "You cancelled. Nothing was paid." : "Time ran out. Please try again.");
  }

  protected broken(event: Event) {
    this.say.emit(`Something went wrong: ${(event as KeewayButtonEventMap["keeway-error"]).detail.message}`);
  }
}
