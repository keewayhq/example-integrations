<script setup lang="ts">
// ".client" in the file name: Nuxt draws this in the browser only.
import "@keeway/js/element"; // registers <keeway-button>

const props = defineProps<{ productId: string }>();
const emit = defineEmits<{ say: [text: string] }>();
const say = (text: string) => emit("say", text);

let reference = "";

// Runs on click. Send only the product id: the server knows the price.
async function createSession() {
  say("");
  const checkout = await $fetch("/api/checkout", { method: "POST", body: { productId: props.productId } });
  reference = checkout.reference;
  return checkout.sessionId;
}

// The browser saying "paid" is not proof. Ask our own server.
async function confirm() {
  try {
    const { status } = await $fetch(`/api/orders/${reference}`);
    say(`Order ${reference} is ${status === "paid" ? "paid. Thank you!" : "not paid yet."}`);
  } catch {
    say("We could not check your order. Please refresh.");
  }
}
</script>

<template>
  <!-- After a failed payment the checkout stays open, so the customer can pay again. -->
  <keeway-button
    :createSession.prop="createSession"
    @keeway-success="confirm"
    @keeway-payment-failed="say(`Payment failed (${$event.detail.reason}). The money goes back by itself.`)"
    @keeway-cancel="say('You closed the checkout. Nothing was paid.')"
    @keeway-expired="say('The checkout ran out of time. Please try again.')"
    @keeway-error="say(`Something went wrong: ${$event.detail.message}`)"
  />
</template>
