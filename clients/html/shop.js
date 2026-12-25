const message = document.querySelector("#message");
const say = (text) => (message.textContent = text);

async function api(path, options) {
  const res = await fetch(path, options);
  const body = await res.json();
  if (!res.ok) throw new Error(body.error);
  return body;
}

// The browser saying "paid" is not proof. Ask our own server.
async function confirmOrder(reference) {
  say("Checking your payment...");
  const order = await api(`/api/orders/${encodeURIComponent(reference)}`);
  say(order.status === "paid" ? `Order ${reference} is paid. Thank you!` : `Order ${reference} is not paid yet.`);
}

function addProduct(product) {
  const item = document.createElement("li");
  item.className = "product";
  const name = document.createElement("h2");
  name.textContent = product.name;
  const price = document.createElement("p");
  price.textContent = `${product.currency} ${product.amount}`;
  item.append(name, price);
  document.querySelector("#products").append(item);

  let reference;
  Keeway.button(item, {
    // Runs on click. Send only the product id: the server knows the price.
    createSession: async () => {
      say("");
      const checkout = await api("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id }),
      });
      reference = checkout.reference;
      return checkout.sessionId;
    },
    onSuccess: () => confirmOrder(reference).catch((err) => say(err.message)),
    // The checkout stays open, so the customer can pay again.
    onPaymentFailed: ({ reason }) => say(`Payment failed (${reason}). The money goes back by itself.`),
    onCancel: () => say("You closed the checkout. Nothing was paid."),
    onExpired: () => say("The checkout ran out of time. Please try again."),
    onError: (err) => say(`Something went wrong: ${err.message}`),
  });
}

api("/api/products")
  .then(({ products }) => products.forEach(addProduct))
  .catch((err) => say(err.message));
