<script lang="ts">
  import "@keeway/js/element"; // registers <keeway-button>
  import type { KeewayButtonEventMap } from "@keeway/js";
  import { confirmOrder, startCheckout, type Product } from "./api";

  let { product, say }: { product: Product; say: (text: string) => void } = $props();
  let reference = "";

  async function createSession() {
    say("");
    const checkout = await startCheckout(product.id);
    reference = checkout.reference;
    return checkout.sessionId;
  }
</script>

<!-- After a failed payment the checkout stays open, so the customer can pay again. -->
<keeway-button
  {createSession}
  onkeeway-success={() => confirmOrder(reference).then(say, (err: Error) => say(err.message))}
  onkeeway-payment-failed={(e: KeewayButtonEventMap["keeway-payment-failed"]) =>
    say(`Payment failed (${e.detail.reason}). The money goes back by itself.`)}
  onkeeway-cancel={() => say("You closed the checkout. Nothing was paid.")}
  onkeeway-expired={() => say("The checkout ran out of time. Please try again.")}
  onkeeway-error={(e: KeewayButtonEventMap["keeway-error"]) => say(`Something went wrong: ${e.detail.message}`)}
></keeway-button>
