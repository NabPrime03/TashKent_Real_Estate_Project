SERVER_DIR := server
FRONTEND_DIR := frontend
VENV := $(SERVER_DIR)/venv
PYTHON := $(VENV)/bin/python
PIP := $(VENV)/bin/pip
SERVER_PORT := 8000
FRONTEND_PORT := 8081
STUDIO_PORT := 8082
DB_FILE := $(SERVER_DIR)/db.sqlite3

.PHONY: help install install-server install-frontend migrate superuser \
	server studio frontend frontend-web frontend-tunnel dev dev-web \
	kill-ports kill-server kill-frontend kill-studio ports check

.DEFAULT_GOAL := help

help:
	@echo "Available targets (frontend + server only):"
	@echo "  make install          Install server (venv + pip) and frontend (npm) dependencies"
	@echo "  make install-server   Create server/venv, install requirements.txt, init .env"
	@echo "  make install-frontend Install frontend npm dependencies"
	@echo "  make migrate          Run Django makemigrations and migrate"
	@echo "  make superuser        Create Django superuser"
	@echo "  make server           Run Django server on port $(SERVER_PORT)"
	@echo "  make studio           Run SQLite Web Studio for db.sqlite3 on port $(STUDIO_PORT)"
	@echo "  make frontend         Start Expo dev server"
	@echo "  make frontend-web     Start Expo Web dev server"
	@echo "  make frontend-tunnel  Start Expo dev server with --tunnel"
	@echo "  make dev              Run server, SQLite Studio, and frontend together (Ctrl+C stops all)"
	@echo "  make dev-web          Run server, SQLite Studio, and frontend-web together"
	@echo "  make kill-ports       Kill processes on server ($(SERVER_PORT)), studio ($(STUDIO_PORT)), and frontend ($(FRONTEND_PORT))"
	@echo "  make kill-server      Kill process on port $(SERVER_PORT)"
	@echo "  make kill-studio      Kill process on port $(STUDIO_PORT)"
	@echo "  make kill-frontend    Kill processes on Expo ports ($(FRONTEND_PORT), 19000, 19001)"
	@echo "  make ports            Show port & service summary table"
	@echo "  make check            Run Django check and frontend TypeScript check"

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

APPS := users properties ownership bookings payments documents notifications

migrate:
	cd "$(SERVER_DIR)" && . ./venv/bin/activate && python manage.py makemigrations $(APPS) && python manage.py migrate

superuser:
	cd "$(SERVER_DIR)" && . ./venv/bin/activate && set -a && [ -f .env ] && . ./.env; set +a; \
	python manage.py shell -c "import os; from users.models import User; u=os.getenv('DJANGO_SUPERUSER_USERNAME'); p=os.getenv('DJANGO_SUPERUSER_PASSWORD'); assert u and p, 'Set DJANGO_SUPERUSER_USERNAME and DJANGO_SUPERUSER_PASSWORD in server/.env'; obj,created=User.objects.get_or_create(username=u, defaults={'is_staff':True,'is_superuser':True}); obj.is_staff=True; obj.is_superuser=True; obj.set_password(p); obj.save(); print(('Created' if created else 'Updated') + f' superuser: {u}')"

server:
	cd "$(SERVER_DIR)" && . ./venv/bin/activate && PYTHONUNBUFFERED=1 python -u manage.py runserver 0.0.0.0:$(SERVER_PORT)

studio:
	cd "$(SERVER_DIR)" && . ./venv/bin/activate && sqlite_web db.sqlite3 --host 127.0.0.1 --port $(STUDIO_PORT)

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
	@printf "| %-17s | %-5s | %-33s |\n" "SQLite DB Studio" "$(STUDIO_PORT)" "http://127.0.0.1:$(STUDIO_PORT)"
	@printf "+-------------------+-------+-----------------------------------+\n\n"

dev: kill-ports migrate
	@(cd "$(SERVER_DIR)" && . ./venv/bin/activate && PYTHONUNBUFFERED=1 python -u manage.py runserver 0.0.0.0:$(SERVER_PORT)) & \
	SERVER_PID=$$!; \
	(cd "$(SERVER_DIR)" && . ./venv/bin/activate && sqlite_web db.sqlite3 --host 127.0.0.1 --port $(STUDIO_PORT) --no-browser) & \
	STUDIO_PID=$$!; \
	( \
		i=0; \
		while [ $$i -lt 40 ]; do \
			if lsof -ti :$(SERVER_PORT) >/dev/null 2>&1 && lsof -ti :$(STUDIO_PORT) >/dev/null 2>&1 && lsof -ti :$(FRONTEND_PORT) >/dev/null 2>&1; then \
				sleep 1; \
				break; \
			fi; \
			sleep 0.5; \
			i=$$((i + 1)); \
		done; \
		make --no-print-directory ports; \
	) & \
	BANNER_PID=$$!; \
	trap "kill $$SERVER_PID $$STUDIO_PID $$BANNER_PID 2>/dev/null || true" EXIT INT TERM; \
	(cd "$(FRONTEND_DIR)" && npx expo start)

dev-web: kill-ports migrate
	@(cd "$(SERVER_DIR)" && . ./venv/bin/activate && PYTHONUNBUFFERED=1 python -u manage.py runserver 0.0.0.0:$(SERVER_PORT)) & \
	SERVER_PID=$$!; \
	(cd "$(SERVER_DIR)" && . ./venv/bin/activate && sqlite_web db.sqlite3 --host 127.0.0.1 --port $(STUDIO_PORT) --no-browser) & \
	STUDIO_PID=$$!; \
	( \
		i=0; \
		while [ $$i -lt 40 ]; do \
			if lsof -ti :$(SERVER_PORT) >/dev/null 2>&1 && lsof -ti :$(STUDIO_PORT) >/dev/null 2>&1 && lsof -ti :$(FRONTEND_PORT) >/dev/null 2>&1; then \
				sleep 1; \
				break; \
			fi; \
			sleep 0.5; \
			i=$$((i + 1)); \
		done; \
		make --no-print-directory ports; \
	) & \
	BANNER_PID=$$!; \
	trap "kill $$SERVER_PID $$STUDIO_PID $$BANNER_PID 2>/dev/null || true" EXIT INT TERM; \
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

kill-studio:
	@for p in $(STUDIO_PORT); do \
		pids=$$(lsof -ti :$$p 2>/dev/null || true); \
		if [ -n "$$pids" ]; then kill -9 $$pids && echo "Killed port $$p (PID: $$pids)"; \
		elif command -v fuser >/dev/null 2>&1; then fuser -k $$p/tcp 2>/dev/null || true; fi; \
	done

kill-ports: kill-server kill-studio kill-frontend

check:
	cd "$(SERVER_DIR)" && . ./venv/bin/activate && python manage.py check
	cd "$(FRONTEND_DIR)" && npx tsc --noEmit
