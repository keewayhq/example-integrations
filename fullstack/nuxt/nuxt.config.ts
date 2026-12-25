export default defineNuxtConfig({
  compatibilityDate: "2026-12-01",
  css: ["~/assets/style.css"],
  app: {
    head: { title: "Sample shop | Pay with Keeway", htmlAttrs: { lang: "en" } },
  },
  vue: {
    compilerOptions: { isCustomElement: (tag) => tag === "keeway-button" },
  },
});
