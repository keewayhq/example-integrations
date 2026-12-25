<script lang="ts">
  import { onMount } from "svelte";
  import { getProducts, type Product } from "./api";
  import PayButton from "./PayButton.svelte";

  let products = $state<Product[]>([]);
  let message = $state("");
  const say = (text: string) => (message = text);

  onMount(() => {
    getProducts().then((found) => (products = found), (err: Error) => say(err.message));
  });
</script>

<main>
  <h1>Sample shop</h1>
  <p class="muted">Test mode. No real money moves.</p>
  <ul class="products">
    {#each products as product (product.id)}
      <li class="product">
        <h2>{product.name}</h2>
        <p>{product.currency} {product.amount}</p>
        <PayButton {product} {say} />
      </li>
    {/each}
  </ul>
  <p class="message" role="status">{message}</p>
</main>
