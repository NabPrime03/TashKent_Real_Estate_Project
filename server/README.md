# Real Estate Backend

Django + Django REST Framework backend for the fractional real-estate web and React Native applications.

## Included
- Client APIs: users, properties, ownership, bookings, payments, documents, notifications
- Admin APIs: users, projects, layouts, plots, bookings, payments, ownership, documents, notifications, dashboard
- Django Admin at `/admin/`
- JWT authentication
- SQLite by default for local development
- PostgreSQL-ready via `DATABASE_URL`
- Payment provider-neutral demo flow; real gateway signature verification must be implemented after provider selection

## Quick start

### Windows PowerShell
```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

### Windows CMD
```cmd
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

## API areas
- `/api/auth/token/`
- `/api/auth/token/refresh/`
- `/api/users/`
- `/api/properties/`
- `/api/ownership/`
- `/api/bookings/`
- `/api/payments/`
- `/api/documents/`
- `/api/notifications/`
- `/api/admin/`

Admin API requires a JWT belonging to a user with role `admin` or `manager`.

## Important production notes
- Set a strong `SECRET_KEY` and `DEBUG=False`.
- Configure PostgreSQL using `DATABASE_URL`.
- Configure CORS for real frontend domains.
- Replace the demo payment confirmation with the selected provider's order creation, callback/webhook, signature verification, amount validation, idempotency and refund handling.
- Review legal/KYC/ownership rules with the business/legal team before production launch.
