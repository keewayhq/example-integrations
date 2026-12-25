# Keeway with React Native, without Expo

Two ways to pay, both from `@keeway/react-native`:

- [`src/PayButton.tsx`](src/PayButton.tsx) uses `KeewayButton`, the ready-made button.
- [`src/OwnButton.tsx`](src/OwnButton.tsx) uses your own button and `KeewayCheckout`, the checkout sheet.

The app never holds your secret key. It asks your server for a checkout, and asks it again if the order is paid.

## Run it

First start any server from [`servers`](../../servers), like [`node-express`](../../servers/node-express). Then, in this folder:

```sh
npm install
npm run android
```

Or for iOS:

```sh
npm install
bundle install
cd ios && bundle exec pod install && cd ..
npm run ios
```

The simulator and the emulator find the server by themselves. For a real phone, change `SHOP_URL` in [`src/api.ts`](src/api.ts) to your computer's wifi address.
