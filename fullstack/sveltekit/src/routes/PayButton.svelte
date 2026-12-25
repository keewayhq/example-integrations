<script lang="ts">
  import { button } from "@keeway/js";
  import type { Attachment } from "svelte/attachments";

  let { productId, say }: { productId: string; say: (text: string) => void } = $props();

  async function api<T>(path: string, options?: RequestInit): Promise<T> {
    const res = await fetch(path, options);
    const body = await res.json();
    if (!res.ok) throw new Error(body.error);
    return body;
  }

  // Runs in the browser only, so it is safe with server rendering.
  const payButton: Attachment<HTMLElement> = (host) => {
    let reference = "";
    const drawn = button(host, {
      // Runs on click. Send only the product id: the server knows the price.
      fetchClientSecret: async () => {
        say("");
        const checkout = await api<{ clientSecret: string; reference: string }>("/api/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productId }),
        });
        reference = checkout.reference;
        return checkout.clientSecret;
      },
      // The browser saying "paid" is not proof. Ask our own server.
      onSent: ({ amount }) => {
        // Less or more cancels the order, so only "exact" is worth a check.
        if (amount !== "exact") return say(`You sent ${amount} than the order. All of the money goes back by itself.`);
        api<{ status: string }>(`/api/orders/${reference}`)
          .then(({ status }) => say(`Order ${reference} is ${status === "paid" ? "paid. Thank you!" : "not paid yet."}`))
          .catch((err: Error) => say(err.message));
      },
      onFailed: ({ reason }) => say(reason === "cancelled" ? "You cancelled. Nothing was paid." : "Time ran out. Please try again."),
      onError: (err) => say(`Something went wrong: ${err.message}`),
    });
    return () => drawn.destroy();
  };
</script>

<div {@attach payButton}></div>
