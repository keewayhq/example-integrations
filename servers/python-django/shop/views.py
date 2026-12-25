import functools
import json
import logging
import os
import uuid

from django.conf import settings
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST

import keeway

from .models import Order

# Prices live on the server. Amounts are text, never floats.
PRODUCTS = [
    {"id": "tote", "name": "Ankara tote bag", "amount": "18500.00", "currency": "NGN"},
    {"id": "mug", "name": "Enamel mug", "amount": "12.50", "currency": "USD"},
]


def fail(status, message):
    return JsonResponse({"error": message}, status=status)


def keeway_errors(view):
    @functools.wraps(view)
    def wrapped(*args, **kwargs):
        try:
            return view(*args, **kwargs)
        except keeway.KeewayError as err:
            logging.error("Keeway: %s", err)
            return fail(502, "Could not reach Keeway. Try again.")

    return wrapped


def mark_paid(reference):
    # Changes one row the first time and none after that, so repeats are safe.
    changed = Order.objects.filter(reference=reference, paid_at=None).update(paid_at=timezone.now())
    if changed:
        print(f"Order {reference} is paid. Ship it.", flush=True)


@require_GET
def products(request):
    return JsonResponse({"publishableKey": os.environ["KEEWAY_PUBLISHABLE_KEY"], "products": PRODUCTS})


@csrf_exempt  # the page is static here. With Django templates, keep the CSRF check.
@require_POST
@keeway_errors
def checkout(request):
    product_id = json.loads(request.body).get("productId")
    product = next((p for p in PRODUCTS if p["id"] == product_id), None)
    if product is None:
        return fail(404, "Unknown product")

    reference = f"ORD-{uuid.uuid4().hex[-12:]}"
    session = keeway.create_session(
        {
            "amount": product["amount"],
            "currency": product["currency"],
            "reference": reference,
            "description": product["name"],
            "success_url": f"{settings.APP_URL}/?order={reference}",
            "cancel_url": settings.APP_URL,
        },
        idempotency_key=reference,
    )
    Order.objects.create(reference=reference, session_id=session["id"])
    return JsonResponse({"clientSecret": session["client_secret"], "reference": reference}, status=201)


@require_GET
@keeway_errors
def order_status(request, reference):
    order = Order.objects.filter(reference=reference).first()
    if order is None:
        return fail(404, "Unknown order")
    # The webhook may still be on its way, so ask Keeway.
    if order.status != "paid" and keeway.retrieve_session(order.session_id)["status"] == "paid":
        mark_paid(reference)
        order.refresh_from_db()
    return JsonResponse({"reference": order.reference, "status": order.status})


@csrf_exempt  # Keeway signs its requests instead
@require_POST
def webhook(request):
    try:
        # The signature covers the raw body, so check it before reading the JSON.
        keeway.verify_webhook(request.body, request.headers.get("Keeway-Signature"), settings.KEEWAY_WEBHOOK_SECRETS)
    except keeway.BadSignature:
        return fail(400, "Bad signature")
    event = json.loads(request.body)
    if event["type"] == "checkout.session.paid":
        mark_paid(event["data"]["reference"])
    return JsonResponse({"received": True})
