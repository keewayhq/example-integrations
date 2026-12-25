import { html, LitElement } from "lit";
import { customElement, state } from "lit/decorators.js";
import "@keeway/js/element"; // registers <keeway-button>
import type { KeewayButtonEventMap } from "@keeway/js";
import { confirmOrder, getProducts, startCheckout, type Product } from "./api";
import "./style.css";

@customElement("sample-shop")
export class SampleShop extends LitElement {
  @state() private products: Product[] = [];
  @state() private message = "";
  private reference = "";

  // Use the page's own styles.
  protected createRenderRoot() {
    return this;
  }

  connectedCallback() {
    super.connectedCallback();
    getProducts().then((products) => (this.products = products), this.failed);
  }

  private say = (text: string) => {
    this.message = text;
  };
  private failed = (err: Error) => this.say(err.message);

  private createSession = async (product: Product) => {
    this.say("");
    const checkout = await startCheckout(product.id);
    this.reference = checkout.reference;
    return checkout.sessionId;
  };

  render() {
    return html`
      <main>
        <h1>Sample shop</h1>
        <p class="muted">Test mode. No real money moves.</p>
        <ul class="products">
          ${this.products.map(
            (product) => html`
              <li class="product">
                <h2>${product.name}</h2>
                <p>${product.currency} ${product.amount}</p>
                <keeway-button
                  .createSession=${() => this.createSession(product)}
                  @keeway-success=${() => confirmOrder(this.reference).then(this.say, this.failed)}
                  @keeway-payment-failed=${(e: KeewayButtonEventMap["keeway-payment-failed"]) =>
                    this.say(`Payment failed (${e.detail.reason}). The money goes back by itself.`)}
                  @keeway-cancel=${() => this.say("You closed the checkout. Nothing was paid.")}
                  @keeway-expired=${() => this.say("The checkout ran out of time. Please try again.")}
                  @keeway-error=${(e: KeewayButtonEventMap["keeway-error"]) => this.say(`Something went wrong: ${e.detail.message}`)}
                ></keeway-button>
              </li>
            `,
          )}
        </ul>
        <p class="message" role="status">${this.message}</p>
      </main>
    `;
  }
}
