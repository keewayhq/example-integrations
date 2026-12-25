<script setup lang="ts">
import "@keeway/js/element"; // registers <keeway-button>
import { confirmOrder, startCheckout, type Product } from "./api";

const props = defineProps<{ product: Product }>();
const emit = defineEmits<{ say: [text: string] }>();
const say = (text: string) => emit("say", text);

let reference = "";

async function createSession() {
  say("");
  const checkout = await startCheckout(props.product.id);
  reference = checkout.reference;
  return checkout.sessionId;
}

const paid = () => confirmOrder(reference).then(say, (err: Error) => say(err.message));
</script>

<template>
  <!-- After a failed payment the checkout stays open, so the customer can pay again. -->
  <keeway-button
    :createSession.prop="createSession"
    @keeway-success="paid"
    @keeway-payment-failed="say(`Payment failed (${$event.detail.reason}). The money goes back by itself.`)"
    @keeway-cancel="say('You closed the checkout. Nothing was paid.')"
    @keeway-expired="say('The checkout ran out of time. Please try again.')"
    @keeway-error="say(`Something went wrong: ${$event.detail.message}`)"
  />
</template>
