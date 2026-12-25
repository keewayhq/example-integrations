# Keeway with plain HTML

The script tag and `<keeway-button>`. No build step. Start reading at `shop.js`.

## Run it

Set `CLIENT_DIR` when you start any server from [`servers`](../../servers). With [`node-express`](../../servers/node-express), after you filled in its `.env`:

```sh
cd ../../servers/node-express
npm install
CLIENT_DIR=../../clients/html npm start
```

Open http://localhost:4242.
