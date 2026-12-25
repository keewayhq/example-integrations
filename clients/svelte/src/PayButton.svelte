<script lang="ts">
  import "@keeway/js/element"; // registers <keeway-button>
  import type { KeewayButtonEventMap } from "@keeway/js";
  import { confirmOrder, startCheckout, type Product } from "./api";

  let { product, say }: { product: Product; say: (text: string) => void } = $props();
  let reference = "";

  async function fetchClientSecret() {
    say("");
    const checkout = await startCheckout(product.id);
    reference = checkout.reference;
    return checkout.clientSecret;
  }

  function sent(e: KeewayButtonEventMap["keeway-sent"]) {
    // Less or more cancels the order, so only "exact" is worth a check.
    if (e.detail.amount !== "exact") return say(`You sent ${e.detail.amount} than the order. All of the money goes back by itself.`);
    confirmOrder(reference).then(say, (err: Error) => say(err.message));
  }
</script>

<keeway-button
  {fetchClientSecret}
  onkeeway-sent={sent}
  onkeeway-failed={(e: KeewayButtonEventMap["keeway-failed"]) =>
    say(e.detail.reason === "cancelled" ? "You cancelled. Nothing was paid." : "Time ran out. Please try again.")}
  onkeeway-error={(e: KeewayButtonEventMap["keeway-error"]) => say(`Something went wrong: ${e.detail.message}`)}
></keeway-button>
