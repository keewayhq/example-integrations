async function api(path, options) {
  const res = await fetch(path, options);
  const body = await res.json();
  if (!res.ok) throw new Error(body.error);
  return body;
}

document.addEventListener("alpine:init", () => {
  Alpine.data("shop", () => ({
    products: [],
    message: "",

    async init() {
      try {
        this.products = (await api("/api/products")).products;
      } catch (err) {
        this.message = err.message;
      }
    },

    addButton(el, product) {
      let reference;
      Keeway.button(el, {
        // Runs on click. Send only the product id: the server knows the price.
        createSession: async () => {
          this.message = "";
          const checkout = await api("/api/checkout", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ productId: product.id }),
          });
          reference = checkout.reference;
          return checkout.sessionId;
        },
        onSuccess: () => this.confirm(reference),
        // The checkout stays open, so the customer can pay again.
        onPaymentFailed: ({ reason }) => (this.message = `Payment failed (${reason}). The money goes back by itself.`),
        onCancel: () => (this.message = "You closed the checkout. Nothing was paid."),
        onExpired: () => (this.message = "The checkout ran out of time. Please try again."),
        onError: (err) => (this.message = `Something went wrong: ${err.message}`),
      });
    },

    // The browser saying "paid" is not proof. Ask our own server.
    async confirm(reference) {
      try {
        const order = await api(`/api/orders/${encodeURIComponent(reference)}`);
        this.message =
          order.status === "paid" ? `Order ${reference} is paid. Thank you!` : `Order ${reference} is not paid yet.`;
      } catch (err) {
        this.message = err.message;
      }
    },
  }));
});
