import { Component, signal, type OnInit } from "@angular/core";
import { getProducts, type Product } from "./api";
import { PayButton } from "./pay-button";

@Component({
  selector: "app-shop",
  imports: [PayButton],
  template: `
    <main>
      <h1>Sample shop</h1>
      <p class="muted">Test mode. No real money moves.</p>
      <ul class="products">
        @for (product of products(); track product.id) {
          <li class="product">
            <h2>{{ product.name }}</h2>
            <p>{{ product.currency }} {{ product.amount }}</p>
            <app-pay-button [productId]="product.id" (say)="message.set($event)" />
          </li>
        }
      </ul>
      <p class="message" role="status">{{ message() }}</p>
    </main>
  `,
})
export class Shop implements OnInit {
  protected readonly products = signal<Product[]>([]);
  protected readonly message = signal("");

  async ngOnInit() {
    try {
      this.products.set(await getProducts());
    } catch (err) {
      this.message.set((err as Error).message);
    }
  }
}
