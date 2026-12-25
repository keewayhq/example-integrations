<script setup lang="ts">
import { onMounted, ref } from "vue";
import { getProducts, type Product } from "./api";
import PayButton from "./PayButton.vue";

const products = ref<Product[]>([]);
const message = ref("");

onMounted(async () => {
  try {
    products.value = await getProducts();
  } catch (err) {
    message.value = (err as Error).message;
  }
});
</script>

<template>
  <main>
    <h1>Sample shop</h1>
    <p class="muted">Test mode. No real money moves.</p>
    <ul class="products">
      <li v-for="product in products" :key="product.id" class="product">
        <h2>{{ product.name }}</h2>
        <p>{{ product.currency }} {{ product.amount }}</p>
        <PayButton :product="product" @say="message = $event" />
      </li>
    </ul>
    <p class="message" role="status">{{ message }}</p>
  </main>
</template>
