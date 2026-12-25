<script lang="ts">
  import { configure } from "@keeway/js";
  import { onMount } from "svelte";
  import "./style.css";
  import PayButton from "./PayButton.svelte";

  let { data } = $props();
  let message = $state("");

  onMount(() => {
    configure({ publishableKey: data.publishableKey });
  });
</script>

<svelte:head>
  <title>Sample shop | Pay with Keeway</title>
</svelte:head>

<main>
  <h1>Sample shop</h1>
  <p class="muted">Test mode. No real money moves.</p>
  <ul class="products">
    {#each data.products as product (product.id)}
      <li class="product">
        <h2>{product.name}</h2>
        <p>{product.currency} {product.amount}</p>
        <PayButton productId={product.id} say={(text) => (message = text)} />
      </li>
    {/each}
  </ul>
  <p class="message" role="status">{message}</p>
</main>
