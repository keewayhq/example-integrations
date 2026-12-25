$(function () {
  const say = (text) => $("#message").text(text);
  const failed = (xhr) => say(xhr.responseJSON?.error ?? "Something went wrong. Please try again.");

  $.getJSON("/api/products")
    .done(({ publishableKey, products }) => {
      Keeway.configure({ publishableKey });
      products.forEach(addProduct);
    })
    .fail(failed);

  function addProduct(product) {
    const $item = $("<li class='product'>")
      .append($("<h2>").text(product.name), $("<p>").text(`${product.currency} ${product.amount}`))
      .appendTo("#products");
    let reference;

    Keeway.button($item[0], {
      // Runs on click. Send only the product id: the server knows the price.
      fetchClientSecret: async () => {
        say("");
        const checkout = await $.ajax("/api/checkout", {
          method: "POST",
          contentType: "application/json",
          data: JSON.stringify({ productId: product.id }),
        });
        reference = checkout.reference;
        return checkout.clientSecret;
      },
      // The browser saying "paid" is not proof. Ask our own server.
      onSent: ({ amount }) => {
        // Less or more cancels the order, so only "exact" is worth a check.
        if (amount !== "exact") return say(`You sent ${amount} than the order. All of the money goes back by itself.`);
        $.getJSON(`/api/orders/${encodeURIComponent(reference)}`)
          .done((order) =>
            say(order.status === "paid" ? `Order ${reference} is paid. Thank you!` : `Order ${reference} is not paid yet.`),
          )
          .fail(failed);
      },
      onFailed: ({ reason }) => say(reason === "cancelled" ? "You cancelled. Nothing was paid." : "Time ran out. Please try again."),
      onError: (err) => say(`Something went wrong: ${err.message}`),
    });
  }
});
