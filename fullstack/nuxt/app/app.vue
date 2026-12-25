<script setup lang="ts">
import { configure } from "@keeway/js/element";

const { data } = await useFetch("/api/products");
const message = ref("");
configure({ publishableKey: data.value?.publishableKey });
</script>

<template>
  <main>
    <h1>Sample shop</h1>
    <p class="muted">Test mode. No real money moves.</p>
    <ul class="products">
      <li v-for="product in data?.products" :key="product.id" class="product">
        <h2>{{ product.name }}</h2>
        <p>{{ product.currency }} {{ product.amount }}</p>
        <PayButton :product-id="product.id" @say="message = $event" />
      </li>
    </ul>
    <p class="message" role="status">{{ message }}</p>
  </main>
</template>
