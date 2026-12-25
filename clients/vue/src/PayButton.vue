<script setup lang="ts">
import "@keeway/js/element"; // registers <keeway-button>
import type { SentAmount } from "@keeway/js";
import { confirmOrder, startCheckout, type Product } from "./api";

const props = defineProps<{ product: Product }>();
const emit = defineEmits<{ say: [text: string] }>();
const say = (text: string) => emit("say", text);

let reference = "";

async function fetchClientSecret() {
  say("");
  const checkout = await startCheckout(props.product.id);
  reference = checkout.reference;
  return checkout.clientSecret;
}

function sent(amount: SentAmount) {
  // Less or more cancels the order, so only "exact" is worth a check.
  if (amount !== "exact") return say(`You sent ${amount} than the order. All of the money goes back by itself.`);
  confirmOrder(reference).then(say, (err: Error) => say(err.message));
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
