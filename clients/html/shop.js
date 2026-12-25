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
    fetchClientSecret: async () => {
      say("");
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
      if (amount !== "exact") return say(`You sent ${amount} than the order. All of the money goes back by itself.`);
      confirmOrder(reference).catch((err) => say(err.message));
    },
    onFailed: ({ reason }) => say(reason === "cancelled" ? "You cancelled. Nothing was paid." : "Time ran out. Please try again."),
    onError: (err) => say(`Something went wrong: ${err.message}`),
  });
}

api("/api/products")
  .then(({ publishableKey, products }) => {
    Keeway.configure({ publishableKey });
    products.forEach(addProduct);
  })
  .catch((err) => say(err.message));
