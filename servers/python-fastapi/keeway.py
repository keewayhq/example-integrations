"""Talks to the Keeway API and checks webhooks. Copy it into your project."""

import hashlib
import hmac
import os
import time
from urllib.parse import quote

import httpx

API_URL = os.environ.get("KEEWAY_API_URL") or "https://api.keeway.io"


class KeewayError(Exception):
    def __init__(self, status, code, message):
        super().__init__(f"{status} {code}: {message}")
        self.status = status
        self.code = code


class BadSignature(Exception):
    pass


async def _request(method, path, body=None, idempotency_key=None):
    headers = {"Authorization": f"Bearer {os.environ['KEEWAY_SECRET_KEY']}"}
    if idempotency_key:
        headers["Idempotency-Key"] = idempotency_key
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            res = await client.request(method, API_URL + path, json=body, headers=headers)
        answer = res.json()
    except (httpx.HTTPError, ValueError) as err:
        raise KeewayError(0, "no_answer", str(err)) from err
    if res.is_error:
        error = answer.get("error") or {}
        raise KeewayError(res.status_code, error.get("code"), error.get("message"))
    return answer


async def create_session(params, idempotency_key):
    """Amounts are text, like "18500.00". Never a float."""
    return await _request("POST", "/v1/checkout/sessions", params, idempotency_key)


async def retrieve_session(session_id):
    return await _request("GET", f"/v1/checkout/sessions/{quote(session_id, safe='')}")


def verify_webhook(raw_body: bytes, header, secrets, tolerance=300):
    """Raises BadSignature unless Keeway signed these exact bytes with one of the secrets."""
    pairs = [part.strip().split("=", 1) for part in (header or "").split(",")]
    stamps = [pair[1] for pair in pairs if len(pair) == 2 and pair[0] == "t"]
    signatures = [pair[1] for pair in pairs if len(pair) == 2 and pair[0] == "v1"]
    if not stamps or not stamps[0].isdecimal() or abs(time.time() - int(stamps[0])) > tolerance:
        raise BadSignature
    signed = stamps[0].encode() + b"." + raw_body
    for secret in filter(None, secrets):
        expected = hmac.new(secret.encode(), signed, hashlib.sha256).hexdigest()
        if any(hmac.compare_digest(expected.encode(), s.encode()) for s in signatures):
            return
    raise BadSignature
