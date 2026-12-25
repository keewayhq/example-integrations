# Keeway with a redirect

No pop up: the button sends the customer to pay.keeway.io, and they come back to your page. It checks the order when they return. Start reading at `shop.js`.

## Run it

Set `CLIENT_DIR` when you start any server from [`servers`](../../servers). With [`node-express`](../../servers/node-express), after you filled in its `.env`:

```sh
cd ../../servers/node-express
npm install
CLIENT_DIR=../../clients/html-redirect npm start
```

Open http://localhost:4242.
