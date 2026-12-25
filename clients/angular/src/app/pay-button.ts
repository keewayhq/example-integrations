import { Component, CUSTOM_ELEMENTS_SCHEMA, input, output } from "@angular/core";
import "@keeway/js/element"; // registers <keeway-button>
import type { KeewayButtonEventMap } from "@keeway/js";
import { confirmOrder, startCheckout } from "./api";

@Component({
  selector: "app-pay-button",
  schemas: [CUSTOM_ELEMENTS_SCHEMA], // lets the template use <keeway-button>
  template: `
    <keeway-button
      [createSession]="createSession"
      (keeway-success)="paid()"
      (keeway-payment-failed)="failed($event)"
      (keeway-cancel)="say.emit('You closed the checkout. Nothing was paid.')"
      (keeway-expired)="say.emit('The checkout ran out of time. Please try again.')"
      (keeway-error)="broken($event)"
    ></keeway-button>
  `,
})
export class PayButton {
  readonly productId = input.required<string>();
  readonly say = output<string>();
  private reference = "";

  // An arrow function, because the button calls it on its own.
  protected readonly createSession = async () => {
    this.say.emit("");
    const checkout = await startCheckout(this.productId());
    this.reference = checkout.reference;
    return checkout.sessionId;
  };

  protected async paid() {
    try {
      this.say.emit(await confirmOrder(this.reference));
    } catch (err) {
      this.say.emit((err as Error).message);
    }
  }

  // The checkout stays open, so the customer can pay again.
  protected failed(event: Event) {
    const { reason } = (event as KeewayButtonEventMap["keeway-payment-failed"]).detail;
    this.say.emit(`Payment failed (${reason}). The money goes back by itself.`);
  }

  protected broken(event: Event) {
    this.say.emit(`Something went wrong: ${(event as KeewayButtonEventMap["keeway-error"]).detail.message}`);
  }
}
