from users.models import User
from .models import Notification


def notify_user(
    user,
    *,
    title: str,
    message: str,
    category: str = 'property',
    target_page: str = '',
    target_type: str = '',
    target_id: int | None = None,
):
    return Notification.objects.create(
        user=user,
        category=category,
        target_page=target_page,
        target_type=target_type,
        target_id=target_id,
        title=title[:200],
        message=message,
    )


def notify_customers(**kwargs):
    customers = User.objects.filter(role='customer', is_active=True)
    objs = [
        Notification(
            user=u,
            category=kwargs.get('category', 'property'),
            target_page=kwargs.get('target_page', ''),
            target_type=kwargs.get('target_type', ''),
            target_id=kwargs.get('target_id'),
            title=str(kwargs.get('title', ''))[:200],
            message=kwargs.get('message', ''),
        )
        for u in customers
    ]
    if objs:
        Notification.objects.bulk_create(objs)


def notify_admins(**kwargs):
    admins = User.objects.filter(role__in=['admin', 'manager'], is_active=True)
    objs = [
        Notification(
            user=u,
            category=kwargs.get('category', 'request'),
            target_page=kwargs.get('target_page', ''),
            target_type=kwargs.get('target_type', ''),
            target_id=kwargs.get('target_id'),
            title=str(kwargs.get('title', ''))[:200],
            message=kwargs.get('message', ''),
        )
        for u in admins
    ]
    if objs:
        Notification.objects.bulk_create(objs)
