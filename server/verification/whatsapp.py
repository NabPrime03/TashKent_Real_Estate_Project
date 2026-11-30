import json
import logging
import os
import re
import urllib.error
import urllib.request
from rest_framework import serializers

logger = logging.getLogger(__name__)


def normalize_phone(raw_phone: str) -> str:
    cleaned = re.sub(r'[\s\-()]', '', (raw_phone or '').strip())
    if re.match(r'^\d{10}$', cleaned):
        cleaned = f'+91{cleaned}'
    elif re.match(r'^91\d{10}$', cleaned):
        cleaned = f'+{cleaned}'
    if not re.match(r'^\+[1-9]\d{7,14}$', cleaned):
        raise serializers.ValidationError({'phone': 'Enter a valid phone number (e.g. +919876543210).'})
    return cleaned


def _post_whatsapp(phone: str, body: dict, tag: str, success_message: str) -> dict:
    phone_number_id = os.getenv('WHATSAPP_PHONE_NUMBER_ID', '').strip()
    access_token = os.getenv('WHATSAPP_ACCESS_TOKEN', '').strip()

    if not phone_number_id or not access_token:
        logger.info('[%s] Provider not configured; skipping send for phone=****%s', tag, phone[-4:])
        return {
            'sent': False,
            'integrated': False,
            'message_id': '',
            'message': 'WhatsApp Cloud API not yet integrated — coming soon.',
        }

    url = f'https://graph.facebook.com/v20.0/{phone_number_id}/messages'
    payload = {
        'messaging_product': 'whatsapp',
        'recipient_type': 'individual',
        'to': phone.lstrip('+'),
        **body,
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode('utf-8'),
        headers={
            'Authorization': f'Bearer {access_token}',
            'Content-Type': 'application/json',
        },
        method='POST',
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            res_body = json.loads(resp.read().decode('utf-8'))
            msg_id = ''
            messages = res_body.get('messages') or []
            if messages and isinstance(messages[0], dict):
                msg_id = messages[0].get('id', '')
            logger.info('[%s] Sent message_id=%s phone=****%s', tag, msg_id, phone[-4:])
            return {
                'sent': True,
                'integrated': True,
                'message_id': msg_id,
                'message': success_message,
            }
    except urllib.error.HTTPError as exc:
        err_body = exc.read().decode('utf-8', errors='ignore')
        logger.error('[%s] Meta API HTTP %s: %s', tag, exc.code, err_body[:200])
        raise serializers.ValidationError({'detail': f'WhatsApp delivery failed (HTTP {exc.code}).'})
    except Exception as exc:
        logger.error('[%s] Delivery error: %s', tag, exc.__class__.__name__)
        raise serializers.ValidationError({'detail': 'Could not reach WhatsApp service.'})


def send_whatsapp_otp(phone: str, otp: str, purpose: str = 'register') -> dict:
    return _post_whatsapp(
        phone,
        {
            'type': 'template',
            'template': {
                'name': 'otp_verification',
                'language': {'code': 'en'},
                'components': [
                    {
                        'type': 'body',
                        'parameters': [{'type': 'text', 'text': otp}],
                    },
                    {
                        'type': 'button',
                        'sub_type': 'url',
                        'index': '0',
                        'parameters': [{'type': 'text', 'text': otp}],
                    },
                ],
            },
        },
        tag='WhatsAppOTP',
        success_message='Verification code sent to your WhatsApp.',
    )


def send_investment_confirmed(
    phone: str,
    buyer_name: str,
    amount: str,
    units: str | int,
    layout_name: str,
    order_id: str,
) -> dict:
    return _post_whatsapp(
        phone,
        {
            'type': 'template',
            'template': {
                'name': 'investment_confirmed',
                'language': {'code': 'en'},
                'components': [
                    {
                        'type': 'body',
                        'parameters': [
                            {'type': 'text', 'text': str(buyer_name)},
                            {'type': 'text', 'text': str(amount)},
                            {'type': 'text', 'text': str(units)},
                            {'type': 'text', 'text': str(layout_name)},
                            {'type': 'text', 'text': str(order_id)},
                        ],
                    }
                ],
            },
        },
        tag='WhatsAppConfirm',
        success_message='Investment confirmation sent to WhatsApp.',
    )


def send_investment_receipt_pdf(
    phone: str,
    pdf_url: str,
    filename: str,
    buyer_name: str,
    project_name: str,
) -> dict:
    return _post_whatsapp(
        phone,
        {
            'type': 'template',
            'template': {
                'name': 'send_investment_receipt',
                'language': {'code': 'en'},
                'components': [
                    {
                        'type': 'header',
                        'parameters': [
                            {
                                'type': 'document',
                                'document': {
                                    'link': pdf_url,
                                    'filename': filename,
                                },
                            }
                        ],
                    },
                    {
                        'type': 'body',
                        'parameters': [
                            {'type': 'text', 'text': str(buyer_name)},
                            {'type': 'text', 'text': str(project_name)},
                        ],
                    },
                ],
            },
        },
        tag='WhatsAppReceiptPDF',
        success_message='Receipt PDF sent to WhatsApp.',
    )


def send_whatsapp_text(phone: str, body: str, preview_url: bool = True) -> dict:
    return _post_whatsapp(
        phone,
        {
            'type': 'text',
            'text': {
                'preview_url': preview_url,
                'body': body,
            },
        },
        tag='WhatsAppText',
        success_message='WhatsApp message sent.',
    )
