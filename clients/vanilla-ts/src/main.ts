import { openCheckout } from "@keeway/js";
import { confirmOrder, getProducts, startCheckout, type Product } from "./api";
import "./style.css";

const list = document.querySelector<HTMLUListElement>("#products")!;
const message = document.querySelector<HTMLParagraphElement>("#message")!;
const say = (text: string) => (message.textContent = text);

async function buy(product: Product) {
  say("");
  const { sessionId, reference } = await startCheckout(product.id);
  openCheckout(sessionId, {
    onSuccess: async () => say(await confirmOrder(reference)),
    // The checkout stays open, so the customer can pay again.
    onPaymentFailed: ({ reason }) => say(`Payment failed (${reason}). The money goes back by itself.`),
    onCancel: () => say("You closed the checkout. Nothing was paid."),
    onExpired: () => say("The checkout ran out of time. Please try again."),
    onError: (err) => say(`Something went wrong: ${err.message}`),
  });
}

for (const product of await getProducts()) {
  const item = document.createElement("li");
  item.className = "product";
  const name = document.createElement("h2");
  name.textContent = product.name;
  const price = document.createElement("p");
  price.textContent = `${product.currency} ${product.amount}`;

  // Your own button. It only has to call openCheckout().
  const button = document.createElement("button");
  button.className = "buy";
  button.textContent = `Buy ${product.name}`;
  button.addEventListener("click", async () => {
    button.disabled = true;
    await buy(product).catch((err: Error) => say(err.message));
    button.disabled = false;
  });

  item.append(name, price, button);
  list.append(item);
}
