<script setup lang="ts">
// ".client" in the file name: Nuxt draws this in the browser only.
import "@keeway/js/element"; // registers <keeway-button>
import type { SentAmount } from "@keeway/js";

const props = defineProps<{ productId: string }>();
const emit = defineEmits<{ say: [text: string] }>();
const say = (text: string) => emit("say", text);

let reference = "";

// Runs on click. Send only the product id: the server knows the price.
async function fetchClientSecret() {
  say("");
  const checkout = await $fetch("/api/checkout", { method: "POST", body: { productId: props.productId } });
  reference = checkout.reference;
  return checkout.clientSecret;
}

// The browser saying "paid" is not proof. Ask our own server.
async function sent(amount: SentAmount) {
  // Less or more cancels the order, so only "exact" is worth a check.
  if (amount !== "exact") return say(`You sent ${amount} than the order. All of the money goes back by itself.`);
  try {
    const { status } = await $fetch(`/api/orders/${reference}`);
    say(`Order ${reference} is ${status === "paid" ? "paid. Thank you!" : "not paid yet."}`);
  } catch {
    say("We could not check your order. Please refresh.");
  }
}
</script>

<template>
  <keeway-button
    :fetchClientSecret.prop="fetchClientSecret"
    @keeway-sent="sent($event.detail.amount)"
    @keeway-failed="say($event.detail.reason === 'cancelled' ? 'You cancelled. Nothing was paid.' : 'Time ran out. Please try again.')"
    @keeway-error="say(`Something went wrong: ${$event.detail.message}`)"
  />
</template>
