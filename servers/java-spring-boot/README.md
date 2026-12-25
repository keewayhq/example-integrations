# Keeway with Spring Boot

A small shop server: it creates the checkout, checks the webhook and marks the order paid. Start reading at `src/main/java/shop/ShopController.java`.

There is no Keeway package for this language yet, so [`src/main/java/shop/Keeway.java`](src/main/java/shop/Keeway.java) is a small client: create and read a checkout, and check a webhook. Copy it into your own project. Orders live in memory. Use your database.

## Run it

```sh
cp .env.example .env
```

Put your test key and webhook secret in `.env`, then:

```sh
mvn package
set -a && . ./.env && set +a
java -jar target/shop.jar
```

Open http://localhost:4242. It shows the page from [`clients/html`](../../clients/html).

See the [main README](../../README.md) for keys, webhooks on your computer and test payments.
