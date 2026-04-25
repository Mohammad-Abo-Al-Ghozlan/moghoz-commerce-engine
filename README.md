|\  /|
| \/ |OGhozDEV

# Django E-Commerce (Next.js + Django REST)

Full‑stack e‑commerce starter:

- **Frontend**: Next.js App Router + Tailwind + shadcn/ui components
- **Backend**: Django REST Framework + SimpleJWT + SQLite

---

## Prerequisites

- **Node.js** (recommended: latest LTS)
- **npm**
- **Python 3.10+**

---

## Quick start

Start the Django API (SQLite), then start the Next.js frontend.

1) Backend (API):

```bash
cd backend
python manage.py migrate
python manage.py seed_data --profile small --reset
python manage.py runserver 8000
```

2) Frontend (Next.js) — from the repo root, create `.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000/api
```

Then run:

```bash
npm install
npm run dev
```

Open:

- Frontend: http://localhost:3000
- API: http://localhost:8000/api

---

## Run the backend (Django API)

SQLite is used by default and stored at `backend/db.sqlite3`.

### 1) Create & activate a virtual environment

From the repo root:

```bash
python -m venv .venv
# Windows PowerShell
.\.venv\Scripts\Activate.ps1
```

### 2) Install Python dependencies

```bash
cd backend
```

```bash
pip install -r requirements.txt
```

### 3) Migrate and run

```bash
python manage.py migrate
python manage.py runserver
```

### (Optional) Seed mock data (SQLite)

This repo includes a management command that generates realistic demo data (users, categories, products, variants, orders, carts, reviews, contact messages).

From `backend/`:

```bash
python manage.py seed_data --profile small --reset
```

Notes:

- `--reset` wipes existing data first (keeps superusers).
- A superuser is created if missing: `admin@store.dev` / `Admin123!`

API base URL:

- http://localhost:8000/api

Admin:

```bash
python manage.py createsuperuser
```

Admin UI:

- http://localhost:8000/admin/

---

## Run the frontend

Create `./.env.local` in the project root:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000/api
```

Then start the frontend:

```bash
npm install
npm run dev
```

Tip: run **backend** (`python manage.py runserver`) and **frontend** (`npm run dev`) in two separate terminals. If you change the frontend origin/port, update `CORS_ALLOWED_ORIGINS` on the backend.

### Troubleshooting

- **Port 3000 already in use**: Next will auto-pick another port (e.g. 3001). Either open the printed URL, or stop the existing process and restart.
	- Windows example: `taskkill /PID <pid> /F`

---

## Environment variables

### Frontend (Next.js)

- `NEXT_PUBLIC_API_URL` — Base URL for the Django API (default: `http://localhost:8000/api`)

### Backend (Django)

- `DJANGO_SECRET_KEY` — Django secret key
- `DJANGO_DEBUG` — `True`/`False` (default: `True`)
- `DJANGO_ALLOWED_HOSTS` — Comma-separated hosts (default: `localhost,127.0.0.1`)
- `CORS_ALLOWED_ORIGINS` — Comma-separated origins (default includes `http://localhost:3000`)

---

## API routes (backend)

All routes are prefixed by `/api/`. For the authoritative list, check the Django URL configs under `backend/*/urls.py`.

### Users

- `/api/users/register/`
- `/api/users/login/` (JWT obtain pair)
- `/api/users/token/refresh/`
- `/api/users/logout/`
- `/api/users/profile/`
- `/api/users/password/change/`

### Products

- `/api/products/`
- `/api/products/featured/`
- `/api/products/search/`
- `/api/products/<slug>/`
- `/api/products/<slug>/reviews/`
- `/api/products/<slug>/reviews/create/`

### Cart

- `/api/cart/`
- `/api/cart/add/`
- `/api/cart/item/<item_id>/`
- `/api/cart/item/<item_id>/remove/`
- `/api/cart/clear/`

### Orders

- `/api/orders/`
- `/api/orders/checkout/`
- `/api/orders/track/<order_number>/`
- `/api/orders/<order_number>/`
- `/api/orders/<order_number>/cancel/`

### Addresses

- `/api/addresses/`
- `/api/addresses/<id>/`
- `/api/addresses/<id>/set-default/`

### Contact

- `/api/contact/`

---

## Project structure

- `app/` — Next.js App Router pages
- `components/` — UI + layout components
- `lib/` — API client, types, stores
- `backend/` — Django project (`ecommerce/`) + apps (`users`, `products`, `orders`, etc.)

---

## Production notes (optional)

- Set `DJANGO_DEBUG=False` and a strong `DJANGO_SECRET_KEY`.
- Configure `DJANGO_ALLOWED_HOSTS` and `CORS_ALLOWED_ORIGINS` appropriately.
- Run Django behind a proper WSGI server (e.g. `gunicorn`) and serve static/media correctly.
