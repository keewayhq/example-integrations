const message = document.querySelector("#message");
const say = (text) => (message.textContent = text);

async function api(path, options) {
  const res = await fetch(path, options);
  const body = await res.json();
  if (!res.ok) throw new Error(body.error);
  return body;
}

function addProduct(product) {
  const item = document.createElement("li");
  item.className = "product";
  const name = document.createElement("h2");
  name.textContent = product.name;
  const price = document.createElement("p");
  price.textContent = `${product.currency} ${product.amount}`;

  const button = document.createElement("keeway-button");
  button.setAttribute("mode", "redirect"); // the whole page goes to pay.keeway.io
  button.fetchClientSecret = async () => {
    const checkout = await api("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId: product.id }),
    });
    return checkout.clientSecret;
  };
  button.addEventListener("keeway-error", (e) => say(`Something went wrong: ${e.detail.message}`));

  item.append(name, price, button);
  document.querySelector("#products").append(item);
}

async function start() {
  // Our server set success_url to /?order=<reference>. Anyone can type that
  // address, so ask our server before saying thank you.
  const reference = new URLSearchParams(location.search).get("order");
  if (reference) {
    const order = await api(`/api/orders/${encodeURIComponent(reference)}`);
    say(order.status === "paid" ? `Order ${reference} is paid. Thank you!` : `Order ${reference} is not paid yet.`);
  }
  const { publishableKey, products } = await api("/api/products");
  Keeway.configure({ publishableKey });
  products.forEach(addProduct);
}

start().catch((err) => say(err.message));
