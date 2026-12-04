"""Payment gateway integration layer.

Replace the placeholder functions in this file when connecting a real payment
gateway (e.g., Razorpay, Stripe, Payme, Click). The frontend and PaymentViewSet
read `gateway_connected`, `status`, `code`, and `message` from these responses,
so no frontend changes are required when swapping in a real gateway later.
"""


def process_gateway_payment(payment, details=None):
    """Attempt to process a payment via the configured payment gateway.

    Returns a dict with:
      - gateway_connected (bool)
      - status ('paid' | 'pending' | 'failed')
      - code (str)
      - message (str)
      - provider_order_id (str)
      - provider_payment_id (str)
    """
    return {
        'gateway_connected': False,
        'status': 'pending',
        'code': 'GATEWAY_NOT_INTEGRATED',
        'message': 'No payment gateway is integrated yet. Your payment has been saved as pending for verification.',
        'provider_order_id': '',
        'provider_payment_id': '',
    }


def check_gateway_payment_status(payment):
    """Query the configured payment gateway for an existing pending payment."""
    return {
        'gateway_connected': False,
        'status': 'pending',
        'code': 'GATEWAY_NOT_INTEGRATED',
        'message': 'No payment gateway is integrated yet.',
    }
