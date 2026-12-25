import { createSignal, For, onCleanup, onMount } from "solid-js";
import { button } from "@keeway/js";
import { confirmOrder, getProducts, startCheckout, type Product } from "./api";

export function App() {
  const [products, setProducts] = createSignal<Product[]>([]);
  const [message, setMessage] = createSignal("");

  onMount(() => {
    getProducts().then(setProducts, (err: Error) => setMessage(err.message));
  });

  return (
    <main>
      <h1>Sample shop</h1>
      <p class="muted">Test mode. No real money moves.</p>
      <ul class="products">
        <For each={products()}>
          {(product) => (
            <li class="product">
              <h2>{product.name}</h2>
              <p>
                {product.currency} {product.amount}
              </p>
              <PayButton product={product} say={setMessage} />
            </li>
          )}
        </For>
      </ul>
      <p class="message" role="status">
        {message()}
      </p>
    </main>
  );
}

function PayButton(props: { product: Product; say: (text: string) => void }) {
  let host!: HTMLDivElement;
  let reference = "";

  onMount(() => {
    const payButton = button(host, {
      createSession: async () => {
        props.say("");
        const checkout = await startCheckout(props.product.id);
        reference = checkout.reference;
        return checkout.sessionId;
      },
      onSuccess: () => confirmOrder(reference).then(props.say, (err: Error) => props.say(err.message)),
      // The checkout stays open, so the customer can pay again.
      onPaymentFailed: ({ reason }) => props.say(`Payment failed (${reason}). The money goes back by itself.`),
      onCancel: () => props.say("You closed the checkout. Nothing was paid."),
      onExpired: () => props.say("The checkout ran out of time. Please try again."),
      onError: (err) => props.say(`Something went wrong: ${err.message}`),
    });
    onCleanup(() => payButton.destroy());
  });

  return <div ref={host} />;
}
