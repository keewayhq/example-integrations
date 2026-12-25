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

  private fetchClientSecret = async (product: Product) => {
    this.say("");
    const checkout = await startCheckout(product.id);
    this.reference = checkout.reference;
    return checkout.clientSecret;
  };

  private sent = (e: KeewayButtonEventMap["keeway-sent"]) => {
    // Less or more cancels the order, so only "exact" is worth a check.
    if (e.detail.amount !== "exact") return this.say(`You sent ${e.detail.amount} than the order. All of the money goes back by itself.`);
    confirmOrder(this.reference).then(this.say, this.failed);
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
                  .fetchClientSecret=${() => this.fetchClientSecret(product)}
                  @keeway-sent=${this.sent}
                  @keeway-failed=${(e: KeewayButtonEventMap["keeway-failed"]) =>
                    this.say(e.detail.reason === "cancelled" ? "You cancelled. Nothing was paid." : "Time ran out. Please try again.")}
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
