# Keeway with Expo

Two ways to pay, both from `@keeway/react-native`:

- [`src/PayButton.tsx`](src/PayButton.tsx) uses `KeewayButton`, the ready-made button.
- [`src/OwnButton.tsx`](src/OwnButton.tsx) uses your own button and `KeewayCheckout`, the checkout sheet.

The app never holds your secret key. It asks your server for a checkout, and asks it again if the order is paid.

## Run it

First start any server from [`servers`](../../servers), like [`node-express`](../../servers/node-express). Then, in this folder:

```sh
cp .env.example .env
npm install
npm start
```

Put your computer's wifi address in `.env`, so a real phone can reach the server. Use `http://localhost:4242` for the iOS simulator and `http://10.0.2.2:4242` for the Android emulator.

It runs in Expo Go. No development build needed.
