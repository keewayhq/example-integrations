# Keeway with Django

A small shop server: it creates the checkout, checks the webhook and marks the order paid. Start reading at `shop/views.py`.

There is no Keeway package for this language yet, so [`keeway.py`](keeway.py) is a small client: create and read a checkout, and check a webhook. Copy it into your own project. Orders live in SQLite.

## Run it

```sh
cp .env.example .env
```

Put your test key and webhook secret in `.env`, then:

```sh
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
set -a && . ./.env && set +a
.venv/bin/python manage.py migrate
.venv/bin/python manage.py runserver 4242
```

Open http://localhost:4242. It shows the page from [`clients/html`](../../clients/html).

See the [main README](../../README.md) for keys, webhooks on your computer and test payments.
