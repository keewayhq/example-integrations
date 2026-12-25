import os
import uuid

from flask import Flask, jsonify, request

import keeway

PORT = int(os.environ.get("PORT", "4242"))
APP_URL = os.environ.get("APP_URL", f"http://localhost:{PORT}")
CLIENT_DIR = os.path.abspath(os.environ.get("CLIENT_DIR", "../../clients/html"))

# Prices live on the server. Amounts are text, never floats.
PRODUCTS = [
    {"id": "tote", "name": "Ankara tote bag", "amount": "18500.00", "currency": "NGN"},
    {"id": "mug", "name": "Enamel mug", "amount": "12.50", "currency": "USD"},
]

# Use your database here.
orders = {}

app = Flask(__name__, static_folder=CLIENT_DIR, static_url_path="")


def mark_paid(order):
    if order["status"] == "paid":  # webhooks can repeat
        return
    order["status"] = "paid"
    print(f"Order {order['reference']} is paid. Ship it.", flush=True)


@app.get("/")
def index():
    return app.send_static_file("index.html")


@app.get("/api/products")
def products():
    return jsonify(publishableKey=os.environ["KEEWAY_PUBLISHABLE_KEY"], products=PRODUCTS)


@app.post("/api/checkout")
def checkout():
    product_id = request.get_json().get("productId")
    product = next((p for p in PRODUCTS if p["id"] == product_id), None)
    if product is None:
        return jsonify(error="Unknown product"), 404

    reference = f"ORD-{uuid.uuid4().hex[-12:]}"
    session = keeway.create_session(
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
    return jsonify(clientSecret=session["client_secret"], reference=reference), 201


@app.get("/api/orders/<reference>")
def order_status(reference):
    order = orders.get(reference)
    if order is None:
        return jsonify(error="Unknown order"), 404
    # The webhook may still be on its way, so ask Keeway.
    if order["status"] != "paid" and keeway.retrieve_session(order["session_id"])["status"] == "paid":
        mark_paid(order)
    return jsonify(reference=order["reference"], status=order["status"])


@app.post("/webhooks/keeway")
def webhook():
    secrets = [os.environ.get("KEEWAY_WEBHOOK_SECRET"), os.environ.get("KEEWAY_WEBHOOK_SECRET_OLD")]
    try:
        # The signature covers the raw body, so check it before reading the JSON.
        keeway.verify_webhook(request.get_data(), request.headers.get("Keeway-Signature"), secrets)
    except keeway.BadSignature:
        return jsonify(error="Bad signature"), 400
    event = request.get_json()
    if event["type"] == "checkout.session.paid":
        order = orders.get(event["data"]["reference"])
        if order:
            mark_paid(order)
    return jsonify(received=True)


@app.errorhandler(keeway.KeewayError)
def keeway_failed(err):
    app.logger.error("Keeway: %s", err)
    return jsonify(error="Could not reach Keeway. Try again."), 502


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=PORT)
