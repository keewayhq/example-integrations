# Keeway with FastAPI

A small shop server: it creates the checkout, checks the webhook and marks the order paid. Start reading at `app.py`.

There is no Keeway package for this language yet, so [`keeway.py`](keeway.py) is a small client: create and read a checkout, and check a webhook. Copy it into your own project. Orders live in memory. Use your database.

## Run it

```sh
cp .env.example .env
```

Put your test key and webhook secret in `.env`, then:

```sh
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
set -a && . ./.env && set +a
.venv/bin/uvicorn app:app --port 4242
```

Open http://localhost:4242. It shows the page from [`clients/html`](../../clients/html).

See the [main README](../../README.md) for keys, webhooks on your computer and test payments.
