from decimal import Decimal

import razorpay
from django.conf import settings
from django.core.exceptions import ImproperlyConfigured


def get_razorpay_client():
    if not settings.RAZORPAY_KEY_ID or not settings.RAZORPAY_KEY_SECRET:
        raise ImproperlyConfigured("Razorpay API keys are not configured.")

    return razorpay.Client(
        auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET)
    )


def process_gateway_payment(payment, details=None):
    client = get_razorpay_client()
    amount_paise = int(payment.amount * Decimal("100"))

    order = client.order.create(
        {
            "amount": amount_paise,
            "currency": settings.RAZORPAY_CURRENCY,
            "receipt": f"payment-{payment.id}",
            "notes": {"payment_id": str(payment.id)},
        }
    )

    payment.provider = "razorpay"
    payment.provider_order_id = order["id"]
    payment.save(
        update_fields=[
            "provider",
            "provider_order_id",
            "updated_at",
        ]
    )

    return {
        "gateway_connected": True,
        "status": "pending",
        "code": "ORDER_CREATED",
        "message": "Complete payment in Razorpay Checkout.",
        "provider_order_id": order["id"],
        "key_id": settings.RAZORPAY_KEY_ID,
        "order_id": order["id"],
        "amount": order["amount"],
        "currency": order["currency"],
    }


def check_gateway_payment_status(payment):
    client = get_razorpay_client()
    if payment.provider_payment_id:
        result = client.payment.fetch(payment.provider_payment_id)
        status_map = {"captured": "paid", "failed": "failed"}
        return {
            "gateway_connected": True,
            "status": status_map.get(result["status"], "pending"),
            "code": result["status"].upper(),
            "message": "Payment status checked with Razorpay.",
            "provider_payment_id": result["id"],
        }

    if not payment.provider_order_id:
        return {
            "gateway_connected": True,
            "status": "pending",
            "code": "AWAITING_PAYMENT",
            "message": "Waiting for payment confirmation.",
        }

    response = client.order.payments(payment.provider_order_id)
    expected_amount = int(payment.amount * Decimal("100"))
    attempts = [
        item
        for item in response["items"]
        if item["order_id"] == payment.provider_order_id
        and int(item["amount"]) == expected_amount
        and item["currency"] == settings.RAZORPAY_CURRENCY
    ]
    captured = next(
        (item for item in attempts if item["status"] == "captured"),
        None,
    )
    if captured:
        return {
            "gateway_connected": True,
            "status": "paid",
            "code": "CAPTURED",
            "message": "Captured payment found for this Razorpay order.",
            "provider_payment_id": captured["id"],
        }

    return {
        "gateway_connected": True,
        "status": "pending",
        "code": "AWAITING_CAPTURE",
        "message": "No captured payment was found for this Razorpay order.",
    }
