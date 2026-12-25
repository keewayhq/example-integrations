import json
import logging
import os
import uuid

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

import keeway

APP_URL = os.environ.get("APP_URL", "http://localhost:4242")
CLIENT_DIR = os.environ.get("CLIENT_DIR", "../../clients/html")

# Prices live on the server. Amounts are text, never floats.
PRODUCTS = [
    {"id": "tote", "name": "Ankara tote bag", "amount": "18500.00", "currency": "NGN"},
    {"id": "mug", "name": "Enamel mug", "amount": "12.50", "currency": "USD"},
]

# Use your database here.
orders = {}

app = FastAPI()


class CheckoutRequest(BaseModel):
    productId: str


def fail(status, message):
    return JSONResponse({"error": message}, status_code=status)


def mark_paid(order):
    if order["status"] == "paid":  # webhooks can repeat
        return
    order["status"] = "paid"
    print(f"Order {order['reference']} is paid. Ship it.", flush=True)


@app.get("/api/products")
async def products():
    return {"publishableKey": os.environ["KEEWAY_PUBLISHABLE_KEY"], "products": PRODUCTS}


@app.post("/api/checkout", status_code=201)
async def checkout(body: CheckoutRequest):
    product = next((p for p in PRODUCTS if p["id"] == body.productId), None)
    if product is None:
        return fail(404, "Unknown product")

    reference = f"ORD-{uuid.uuid4().hex[-12:]}"
    session = await keeway.create_session(
        {
            "amount": product["amount"],
            "currency": product["currency"],
            "reference": reference,
            "description": product["name"],
            "success_url": f"{APP_URL}/?order={reference}",
            "cancel_url": APP_URL,
        },
        idempotency_key=reference,
    )
    orders[reference] = {"reference": reference, "session_id": session["id"], "status": "pending"}
    return {"clientSecret": session["client_secret"], "reference": reference}


@app.get("/api/orders/{reference}")
async def order_status(reference: str):
    order = orders.get(reference)
    if order is None:
        return fail(404, "Unknown order")
    # The webhook may still be on its way, so ask Keeway.
    if order["status"] != "paid" and (await keeway.retrieve_session(order["session_id"]))["status"] == "paid":
        mark_paid(order)
    return {"reference": order["reference"], "status": order["status"]}


@app.post("/webhooks/keeway")
async def webhook(request: Request):
    # The signature covers the raw body, so check it before reading the JSON.
    raw = await request.body()
    secrets = [os.environ.get("KEEWAY_WEBHOOK_SECRET"), os.environ.get("KEEWAY_WEBHOOK_SECRET_OLD")]
    try:
        keeway.verify_webhook(raw, request.headers.get("Keeway-Signature"), secrets)
    except keeway.BadSignature:
        return fail(400, "Bad signature")
    event = json.loads(raw)
    if event["type"] == "checkout.session.paid":
        order = orders.get(event["data"]["reference"])
        if order:
            mark_paid(order)
    return {"received": True}


@app.exception_handler(keeway.KeewayError)
async def keeway_failed(request: Request, err: keeway.KeewayError):
    logging.error("Keeway: %s", err)
    return fail(502, "Could not reach Keeway. Try again.")


# Last, so it does not hide the routes above.
app.mount("/", StaticFiles(directory=CLIENT_DIR, html=True))
