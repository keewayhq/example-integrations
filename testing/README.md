# Tests

One set of tests for all samples. `samples.json` says how to set up and start each one.

```sh
npm install
npx playwright install chromium
```

Set the sample up with its `setup` line from `samples.json`, then:

```sh
SAMPLE=servers/go node --test server.test.mjs
SAMPLE=clients/react node --test browser.test.mjs
```

The browser test starts web clients behind `servers/node-express`, so run `npm install` there first.

By default they talk to `keeway-mock.mjs`, a stand-in for the test mode of Keeway. To use the real one, set your test keys:

```sh
KEEWAY_API_URL=https://api.keeway.io KEEWAY_SECRET_KEY=sk_test_... KEEWAY_PUBLISHABLE_KEY=pk_test_... SAMPLE=servers/go node --test server.test.mjs
```
