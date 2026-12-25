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
        const { publishableKey, products } = await api("/api/products");
        Keeway.configure({ publishableKey });
        this.products = products;
      } catch (err) {
        this.message = err.message;
      }
    },

    addButton(el, product) {
      let reference;
      Keeway.button(el, {
        // Runs on click. Send only the product id: the server knows the price.
        fetchClientSecret: async () => {
          this.message = "";
          const checkout = await api("/api/checkout", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ productId: product.id }),
          });
          reference = checkout.reference;
          return checkout.clientSecret;
        },
        onSent: ({ amount }) => {
          // Less or more cancels the order, so only "exact" is worth a check.
          if (amount !== "exact") return void (this.message = `You sent ${amount} than the order. All of the money goes back by itself.`);
          this.confirm(reference);
        },
        onFailed: ({ reason }) => (this.message = reason === "cancelled" ? "You cancelled. Nothing was paid." : "Time ran out. Please try again."),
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
