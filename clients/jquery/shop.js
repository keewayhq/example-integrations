$(function () {
  const say = (text) => $("#message").text(text);
  const failed = (xhr) => say(xhr.responseJSON?.error ?? "Something went wrong. Please try again.");

  $.getJSON("/api/products")
    .done(({ products }) => products.forEach(addProduct))
    .fail(failed);

  function addProduct(product) {
    const $item = $("<li class='product'>")
      .append($("<h2>").text(product.name), $("<p>").text(`${product.currency} ${product.amount}`))
      .appendTo("#products");
    let reference;

    Keeway.button($item[0], {
      // Runs on click. Send only the product id: the server knows the price.
      createSession: async () => {
        say("");
        const checkout = await $.ajax("/api/checkout", {
          method: "POST",
          contentType: "application/json",
          data: JSON.stringify({ productId: product.id }),
        });
        reference = checkout.reference;
        return checkout.sessionId;
      },
      // The browser saying "paid" is not proof. Ask our own server.
      onSuccess: () =>
        $.getJSON(`/api/orders/${encodeURIComponent(reference)}`)
          .done((order) =>
            say(order.status === "paid" ? `Order ${reference} is paid. Thank you!` : `Order ${reference} is not paid yet.`),
          )
          .fail(failed),
      // The checkout stays open, so the customer can pay again.
      onPaymentFailed: ({ reason }) => say(`Payment failed (${reason}). The money goes back by itself.`),
      onCancel: () => say("You closed the checkout. Nothing was paid."),
      onExpired: () => say("The checkout ran out of time. Please try again."),
      onError: (err) => say(`Something went wrong: ${err.message}`),
    });
  }
});
