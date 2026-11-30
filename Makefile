SERVER_DIR := server
FRONTEND_DIR := frontend
VENV := $(SERVER_DIR)/venv
PYTHON := $(VENV)/bin/python
PIP := $(VENV)/bin/pip
SERVER_PORT := 8000
FRONTEND_PORT := 8081

.PHONY: help install install-server install-frontend migrate superuser \
	server frontend frontend-web frontend-tunnel dev dev-web \
	kill-ports kill-server kill-frontend ports db-check check test test-unit

.DEFAULT_GOAL := help

help:
	@echo "Available targets (frontend + server only):"
	@echo "  make install          Install server (venv + pip) and frontend (npm) dependencies"
	@echo "  make install-server   Create server/venv, install requirements.txt, init .env"
	@echo "  make install-frontend Install frontend npm dependencies"
	@echo "  make migrate          Run Django makemigrations and migrate"
	@echo "  make superuser        Create Django superuser"
	@echo "  make server           Run Django server on port $(SERVER_PORT)"
	@echo "  make frontend         Start Expo dev server"
	@echo "  make frontend-web     Start Expo Web dev server"
	@echo "  make frontend-tunnel  Start Expo dev server with --tunnel"
	@echo "  make dev              Run server and frontend together (Ctrl+C stops both)"
	@echo "  make dev-web          Run server and frontend-web together"
	@echo "  make kill-ports       Kill processes on server ($(SERVER_PORT)) and frontend ($(FRONTEND_PORT))"
	@echo "  make kill-server      Kill process on port $(SERVER_PORT)"
	@echo "  make kill-frontend    Kill processes on Expo ports ($(FRONTEND_PORT), 19000, 19001)"
	@echo "  make ports            Show port & service summary table"
	@echo "  make db-check         Verify Supabase/PostgreSQL connection from server/.env"
	@echo "  make check            Run DB check, Django check, and frontend TypeScript check"
	@echo "  make test             Interactive WhatsApp OTP send & verify test (server/test.py)"
	@echo "  make test-unit        Run automated Django verification unit tests"

install: install-server install-frontend

install-server:
	@if [ ! -d "$(VENV)" ]; then python3 -m venv "$(VENV)"; fi
	$(PIP) install --upgrade pip
	$(PIP) install -r "$(SERVER_DIR)/requirements.txt"
	@if [ ! -f "$(SERVER_DIR)/.env" ] && [ -f "$(SERVER_DIR)/.env.example" ]; then \
		cp "$(SERVER_DIR)/.env.example" "$(SERVER_DIR)/.env"; \
		echo "Created $(SERVER_DIR)/.env from .env.example"; \
	fi

install-frontend:
	cd "$(FRONTEND_DIR)" && npm install

APPS := users properties ownership bookings payments documents notifications verification

migrate:
	cd "$(SERVER_DIR)" && . ./venv/bin/activate && python manage.py makemigrations $(APPS) && python manage.py migrate

superuser:
	cd "$(SERVER_DIR)" && . ./venv/bin/activate && set -a && [ -f .env ] && . ./.env; set +a; \
	python manage.py shell -c "import os; from users.models import User; u=os.getenv('DJANGO_SUPERUSER_USERNAME'); p=os.getenv('DJANGO_SUPERUSER_PASSWORD'); assert u and p, 'Set DJANGO_SUPERUSER_USERNAME and DJANGO_SUPERUSER_PASSWORD in server/.env'; obj,created=User.objects.get_or_create(username=u, defaults={'is_staff':True,'is_superuser':True,'role':'admin'}); obj.is_staff=True; obj.is_superuser=True; obj.role='admin'; obj.set_password(p); obj.save(); print(('Created' if created else 'Updated') + f' superuser: {u}')"

server:
	cd "$(SERVER_DIR)" && . ./venv/bin/activate && PYTHONUNBUFFERED=1 python -u manage.py runserver 0.0.0.0:$(SERVER_PORT)

frontend:
	cd "$(FRONTEND_DIR)" && npx expo start

frontend-web:
	cd "$(FRONTEND_DIR)" && npx expo start --web

frontend-tunnel:
	cd "$(FRONTEND_DIR)" && npx expo start --tunnel

ports:
	@printf "\n+-------------------+-------+-----------------------------------+\n"
	@printf "| %-17s | %-5s | %-33s |\n" "Service" "Port" "URL"
	@printf "+-------------------+-------+-----------------------------------+\n"
	@printf "| %-17s | %-5s | %-33s |\n" "Django API" "$(SERVER_PORT)" "http://127.0.0.1:$(SERVER_PORT)/api"
	@printf "| %-17s | %-5s | %-33s |\n" "Django Admin" "$(SERVER_PORT)" "http://127.0.0.1:$(SERVER_PORT)/admin"
	@printf "| %-17s | %-5s | %-33s |\n" "Expo Frontend" "$(FRONTEND_PORT)" "http://localhost:$(FRONTEND_PORT)"
	@printf "+-------------------+-------+-----------------------------------+\n\n"

dev: kill-ports db-check migrate
	@(cd "$(SERVER_DIR)" && . ./venv/bin/activate && PYTHONUNBUFFERED=1 python -u manage.py runserver 0.0.0.0:$(SERVER_PORT)) & \
	SERVER_PID=$$!; \
	( \
		i=0; \
		while [ $$i -lt 40 ]; do \
			if lsof -ti :$(SERVER_PORT) >/dev/null 2>&1 && lsof -ti :$(FRONTEND_PORT) >/dev/null 2>&1; then \
				sleep 1; \
				break; \
			fi; \
			sleep 0.5; \
			i=$$((i + 1)); \
		done; \
		make --no-print-directory ports; \
	) & \
	BANNER_PID=$$!; \
	trap "kill $$SERVER_PID $$BANNER_PID 2>/dev/null || true" EXIT INT TERM; \
	(cd "$(FRONTEND_DIR)" && npx expo start)

dev-web: kill-ports db-check migrate
	@(cd "$(SERVER_DIR)" && . ./venv/bin/activate && PYTHONUNBUFFERED=1 python -u manage.py runserver 0.0.0.0:$(SERVER_PORT)) & \
	SERVER_PID=$$!; \
	( \
		i=0; \
		while [ $$i -lt 40 ]; do \
			if lsof -ti :$(SERVER_PORT) >/dev/null 2>&1 && lsof -ti :$(FRONTEND_PORT) >/dev/null 2>&1; then \
				sleep 1; \
				break; \
			fi; \
			sleep 0.5; \
			i=$$((i + 1)); \
		done; \
		make --no-print-directory ports; \
	) & \
	BANNER_PID=$$!; \
	trap "kill $$SERVER_PID $$BANNER_PID 2>/dev/null || true" EXIT INT TERM; \
	(cd "$(FRONTEND_DIR)" && npx expo start --web)

kill-server:
	@for p in $(SERVER_PORT); do \
		pids=$$(lsof -ti :$$p 2>/dev/null || true); \
		if [ -n "$$pids" ]; then kill -9 $$pids && echo "Killed port $$p (PID: $$pids)"; \
		elif command -v fuser >/dev/null 2>&1; then fuser -k $$p/tcp 2>/dev/null || true; fi; \
	done

kill-frontend:
	@for p in $(FRONTEND_PORT) 19000 19001; do \
		pids=$$(lsof -ti :$$p 2>/dev/null || true); \
		if [ -n "$$pids" ]; then kill -9 $$pids && echo "Killed port $$p (PID: $$pids)"; \
		elif command -v fuser >/dev/null 2>&1; then fuser -k $$p/tcp 2>/dev/null || true; fi; \
	done

kill-ports: kill-server kill-frontend

db-check:
	@cd "$(SERVER_DIR)" && . ./venv/bin/activate && set -a && [ -f .env ] && . ./.env; set +a; \
	python manage.py shell -v 0 -c "import os; from django.db import connection; url=os.getenv('DATABASE_URL',''); \
	assert url.startswith('postgres'), 'Set Supabase PostgreSQL DATABASE_URL in server/.env'; \
	print('[DB] Mode: Supabase/PostgreSQL'); \
	connection.ensure_connection(); \
	cur=connection.cursor(); cur.execute('SELECT 1'); \
	tables=connection.introspection.table_names(); \
	print(f'[DB] Connected OK ({connection.vendor}, {len(tables)} tables)')"

check: db-check
	cd "$(SERVER_DIR)" && . ./venv/bin/activate && python manage.py check
	cd "$(FRONTEND_DIR)" && npx tsc --noEmit

test:
	cd "$(SERVER_DIR)" && . ./venv/bin/activate && python test.py

test-unit:
	cd "$(SERVER_DIR)" && . ./venv/bin/activate && python test.py --unit
