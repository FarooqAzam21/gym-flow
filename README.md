# GymFlow

GymFlow is a browser based gym operations MVP for gym owners and their staff. It combines a React dashboard and a FastAPI API for managing members, plans, memberships, payments, attendance, staff operations, and personal training.

## Project overview

- **Users:** gym owners, managers, receptionists, accountants, trainers, and staff using the gym’s internal operations dashboard.
- **Capabilities:** gym registration and login, members, membership plans and assignments, payment/refund ledger and dues, attendance, staff and trainer assignments, expenses, payroll, reports, notifications, exercise library, weekly workout plans, training sessions, exercise logs, progress records, and fitness goals.
- **Stack:** React 19, TypeScript, Vite 8, React Router, Tailwind CSS 4, FastAPI, Pydantic 2, SQLAlchemy 2, Alembic, PostgreSQL, psycopg 3, Argon2, and JWT.

Workspace pages read from the authenticated API. New workspaces start empty; no seeded sample gym records are included. The landing page describes product features and does not display sample customer records or fabricated dashboard figures. Workspace profile editing, configurable role permissions, and some reporting integrations remain unavailable; their screens disclose these limits rather than storing pretend values.

## Architecture

```mermaid
flowchart LR
  Browser[React + TypeScript + Vite] -->|JSON API, bearer access token| API[FastAPI /api/v1]
  Browser -->|HttpOnly refresh cookie| API
  API --> Auth[Auth dependencies, RBAC, gym scoping]
  Auth --> Services[Domain services]
  Services --> ORM[SQLAlchemy 2 models]
  ORM --> DB[(PostgreSQL)]
  Migrations[Alembic migrations] --> DB
```

- **Frontend:** `src/pages` contains dashboard pages; `src/components` contains landing and shared UI; `src/services` contains API clients; `src/hooks` and `src/types` contain state and domain types.
- **Backend:** `backend/app/routers` defines HTTP routes; `services` contains business logic; `schemas` validates request/response data; `models` defines SQLAlchemy tables; `dependencies` and `core` provide auth, settings, and database sessions.
- **Database:** PostgreSQL is the normal application database. Alembic migrations in `backend/alembic/versions` are the schema history. Tests use isolated temporary SQLite databases unless explicitly configured otherwise.
- **Authentication and tenant isolation:** access tokens are bearer tokens and refresh tokens are HttpOnly cookies. API dependencies resolve the authenticated user and role. Gym-owned lookups and writes are scoped to that user’s gym; tenant-aware composite foreign keys protect key relationships.

## Prerequisites

- Python 3.11 or newer (the current development environment reports Python 3.11.6).
- Node.js 24.x and npm 11.x (current environment); Node 20.19+ or 22.12+ is required by the installed Vite 8 toolchain.
- PostgreSQL 14+ for backend development; the inspected Docker container runs PostgreSQL 16.
- Docker Desktop with Docker Compose support when using a local container.
- Git and Windows PowerShell 5.1+ or PowerShell 7+.

## Existing Docker PostgreSQL setup

The inspected development Docker container is named `hrms-postgres-1`, uses `postgres:16-alpine`, and publishes container port 5432 on host port 5432. Its existing `hrms` database contains HRMS application tables and Alembic revision `0008_performance`; **do not point GymFlow migrations at that database**. GymFlow development uses its separate `gymflow_dev` database. Database passwords are kept in the ignored `backend/.env` file and are not documented here.

Run these commands in **Windows PowerShell**:

```powershell
docker ps --format "table {{.ID}}`t{{.Names}}`t{{.Image}}`t{{.Ports}}"
docker inspect hrms-postgres-1 --format '{{json .NetworkSettings.Ports}}'
docker logs --tail 100 hrms-postgres-1
docker exec hrms-postgres-1 pg_isready -U hrms -d gymflow_dev
docker exec -it hrms-postgres-1 psql -U hrms -d gymflow_dev
```

The last command opens `psql` **inside the PostgreSQL container**. Useful read-only checks there:

```sql
SELECT current_database(), current_user, version();
SELECT version_num FROM alembic_version;
\dt
\q
```

`docker start hrms-postgres-1` starts the existing stopped container. `docker stop hrms-postgres-1` stops it without deleting its data. Do not use volume-removal or `down -v` commands for this database. For a host-side `psql` connection, install the PostgreSQL client and connect to `localhost`, port `5432`, database `gymflow_dev`, user `hrms`; enter the password interactively when prompted. Do not place passwords in shell history.

The backend URL format is `postgresql+psycopg://USER:PERCENT_ENCODED_PASSWORD@localhost:5432/gymflow_dev`. Set it in `backend/.env`. If a credential includes reserved URL characters, percent-encode it. The SQLAlchemy URL must use the `postgresql+psycopg` dialect; SQLite is only used by isolated tests.

On the current workstation, port 8000 responds but does not expose GymFlow’s `/health` or OpenAPI routes. The local root `.env` is therefore configured to use GymFlow on port 8001. Keep `VITE_API_URL=http://localhost:8001/api/v1` for this setup, or change both the API server port and frontend URL together if 8000 becomes available.

## Backend setup

Run from the repository root in PowerShell:

```powershell
Set-Location .\backend
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `backend/.env`: set `DATABASE_URL` to a PostgreSQL URL for a GymFlow database and replace `SECRET_KEY` with a randomly generated value. Generate a key with:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

The current local `.env` is configured for the isolated development database and is ignored by Git. Keep it private. Start the API from `backend`:

```powershell
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8001
```

The API checks its configured database on startup. Health/readiness endpoint: `http://127.0.0.1:8001/health`.

## Owner registration and sign-in

With the API and frontend running, open `http://localhost:3000`, choose **Get Started**, and submit the gym name, owner name, phone, email, and a password of at least 12 characters. The form calls `POST /api/v1/auth/register`; on success it signs in the owner and opens the protected dashboard. **Log In** calls `POST /api/v1/auth/login`. The dashboard restores a session from its HttpOnly refresh cookie after reload and returns signed-out visitors to the landing page. Use a unique email for each new owner account. This MVP does not include GymFlow subscription checkout or billing.

## Frontend setup

Run from the repository root:

```powershell
npm.cmd install
Copy-Item .env.example .env
npm.cmd run dev
```

Vite serves the app at `http://localhost:3000`. Set `VITE_API_URL` in the root `.env` to the API base URL, including `/api/v1`. In a second PowerShell window:

```powershell
npm.cmd run lint
npm.cmd run build
npm.cmd run preview
```

`lint` runs the TypeScript compiler with no emit. The preview server defaults to port 4173. The project has no separate ESLint script configured.

## Environment variables

### Backend (`backend/.env`)

| Variable | Required | Purpose | Example |
| --- | --- | --- | --- |
| `DATABASE_URL` | Yes for normal use | SQLAlchemy database URL, PostgreSQL with psycopg 3 | `postgresql+psycopg://USER:PASSWORD@localhost:5432/gymflow_dev` |
| `SECRET_KEY` | Yes | JWT signing key, at least 32 characters | `replace-with-a-random-secret-at-least-32-characters` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | No | Access token lifetime (default 15) | `15` |
| `REFRESH_TOKEN_EXPIRE_DAYS` | No | Refresh token lifetime (default 30) | `30` |
| `JWT_ALGORITHM` | No | Supported signing algorithm (default `HS256`) | `HS256` |
| `CORS_ORIGINS` | No | JSON array of explicit browser origins | `["http://localhost:3000"]` |
| `REFRESH_COOKIE_NAME` | No | Refresh cookie name | `gymflow_refresh` |
| `REFRESH_COOKIE_SECURE` | No | Require HTTPS for cookie in production | `true` |
| `REFRESH_COOKIE_SAMESITE` | No | Cookie policy: `lax`, `strict`, or `none` | `lax` |

### Frontend (`.env`)

| Variable | Required | Purpose | Example |
| --- | --- | --- | --- |
| `VITE_API_URL` | No for default local API | API base URL including `/api/v1` | `http://localhost:8000/api/v1` |
| `DISABLE_HMR` | No | Vite config switch to disable hot reload/watch behavior | `false` |

The frontend API client defaults to `http://localhost:8000/api/v1`. Do not put secrets in `VITE_*` values: Vite embeds them in browser assets. `GEMINI_API_KEY` and `APP_URL` in the root example file are template leftovers and are not read by GymFlow’s current app. No third-party AI integration is part of this MVP.

## Database and Alembic

The migration chain currently runs from `0001_auth_foundation` through `0008_workout_suite`. Check history and current state from `backend` after activating its virtual environment:

```powershell
alembic history
alembic heads
alembic current
```

The inspected pre-existing `hrms` database was at revision `0008_performance`; that revision belongs to HRMS and must not be compared with or migrated by GymFlow. The isolated `gymflow_dev` database started without a GymFlow Alembic revision and is migrated to GymFlow head during validation.

Before production migrations, take and verify a database backup. Generate and review a migration before applying it:

```powershell
alembic revision --autogenerate -m "describe the schema change"
alembic upgrade head --sql
alembic upgrade head
alembic current
alembic check
```

Inspect generated operations and test against a separate development database. `alembic upgrade head --sql` renders SQL for review; it does not apply it. A one-revision rollback is `alembic downgrade -1`, but it may remove schema or data and must only be run after checking the migration’s downgrade code and taking a backup. Never roll back production casually.

## API documentation

- API base path: `/api/v1`.
- Swagger UI: `http://127.0.0.1:8000/docs`.
- OpenAPI document: `http://127.0.0.1:8000/openapi.json`.
- ReDoc: `http://127.0.0.1:8000/redoc`.
- Health: `GET /health`.
- Auth: `/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout` and related routes. Login returns an access token and sets a refresh cookie; send the access token as `Authorization: Bearer <token>`.
- Main route groups: `/gyms`, `/users`, `/members`, `/plans`, `/memberships`, `/payments`, `/attendance`, `/staff`, `/expenses`, `/payroll`, `/notifications`, `/reports`, `/exercises`, `/workout-plans`, `/training-sessions`, and `/member-progress`.

The authenticated gym context is derived from the access token; clients must not choose another gym by passing a gym identifier. To try authenticated routes, register a development gym, log in via Swagger or an HTTP client, copy the access token, then use Swagger’s **Authorize** control. Use only isolated development data.

## Testing and validation

From `backend` with the virtual environment active:

```powershell
python -m pytest
python -m pytest tests/test_workout.py
python -m pytest tests/test_auth.py tests/test_members.py
python -m pytest tests/test_payments.py tests/test_memberships.py
python -m pytest tests/test_attendance.py tests/test_operations.py
python -m compileall -q app tests
alembic check
```

The automated API test fixture creates a temporary SQLite database per test and does not require PostgreSQL. `alembic check` and direct PostgreSQL integration checks require the configured PostgreSQL database. Keep integration data isolated from real gym records. The frontend checks are `npm.cmd run lint` and `npm.cmd run build` from the root.

To run the full backend suite against the migrated `gymflow_dev` database, run this in **PowerShell from `backend`**. It reads the URL from the private `.env` into a process variable without printing it. The integration fixture checks for revision `0008_workout_suite` and deletes only gyms created by each test:

```powershell
$dbLine = Get-Content .env | Where-Object { $_.StartsWith('DATABASE_URL=') } | Select-Object -First 1
$env:GYMFLOW_TEST_DATABASE_URL = $dbLine.Substring('DATABASE_URL='.Length)
$env:GYMFLOW_TEST_POSTGRES = '1'
python -m pytest
Remove-Item Env:GYMFLOW_TEST_DATABASE_URL
Remove-Item Env:GYMFLOW_TEST_POSTGRES
```

Unset those two variables if a test run is interrupted. The normal test command continues to use temporary SQLite files.

## Deployment guide

The frontend builds to static files in `dist`; host those files on a static web server/CDN with SPA history fallback and configure `VITE_API_URL` at build time. Deploy the FastAPI application separately under a production ASGI server and provide a managed or securely hosted PostgreSQL database. No deployment provider is selected or deployment performed by this repository.

For production, use a least-privilege database role, a strong secret manager supplied `SECRET_KEY`, HTTPS, exact `CORS_ORIGINS`, and `REFRESH_COOKIE_SECURE=true`. Use an appropriate SameSite policy for the frontend/API domain arrangement. Run reviewed Alembic migrations as a controlled release step after a verified backup. Expose `/health` to the hosting platform, collect structured application and database logs without tokens or secrets, monitor connection failures, and rehearse database restore procedures. Restrict database network access and rotate credentials through the secret manager.

## Known limitations and roadmap

**MVP integration gaps to resolve before a live gym rollout:** workspace profile editing and configurable role permissions are unavailable. Complete browser-based end-to-end verification against the live API and confirm operational workflows and role permissions with the target gym before launch.

Deferred optional work includes a full member self-service portal, AI analytics, SMS/email integrations, an online payment gateway, QR/barcode scanning hardware integration, and advanced fitness analytics. No background scheduler is included; some notification and recurring-expense generation operations are on-demand API actions. Do not treat optional roadmap items as implemented.

## Troubleshooting

- **Connection refused:** in PowerShell run `docker ps` and `docker logs --tail 100 hrms-postgres-1`; confirm host port 5432 is published and `pg_isready` succeeds. Start the existing container with `docker start hrms-postgres-1` if it is stopped.
- **Wrong database URL:** verify database `gymflow_dev`, user, host port, and the `postgresql+psycopg` driver spelling. URL-encode reserved password characters; never paste secrets into shared logs.
- **Alembic reports an unexpected revision or tables:** verify `DATABASE_URL` points at the isolated GymFlow database. Do not migrate the `hrms` database; its schema/revision belongs to another application.
- **Python dependencies:** activate the backend virtual environment and run `python -m pip install -r requirements.txt`. Ensure Python 3.11+ is selected.
- **npm install/build:** use Node 20.19+ or 22.12+ for Vite 8 compatibility, then run `npm.cmd install` and inspect the first compiler error from `npm.cmd run lint` or `npm.cmd run build`.
- **CORS:** add the exact frontend origin (scheme, host, and port) to backend `CORS_ORIGINS`; wildcard origins are rejected with credentialed requests.
- **Authentication:** obtain a fresh access token from `/api/v1/auth/login`; send it as a Bearer token. Check the refresh cookie’s HTTPS/SameSite configuration when deploying across origins.

## Contribution and Git workflow

Create a focused branch, make a small change, and review the diff before committing. From the repository root:

```powershell
git status
git switch -c fix/short-description
git diff --check
git diff
git add README.md backend/app src
git commit -m "Describe the change"
git status
```

Do not stage `.env`, credentials, local database dumps, virtual environments, or build output. Review migration diffs and test schema changes against a disposable database before opening a pull request.

## Command cheat sheet

| Task | Command (run in) |
| --- | --- |
| API dev server | `python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8001` (`backend`) |
| Backend tests | `python -m pytest` (`backend`) |
| Backend compile | `python -m compileall -q app tests` (`backend`) |
| Frontend dev | `npm.cmd run dev` (root) |
| Frontend type check | `npm.cmd run lint` (root) |
| Frontend build | `npm.cmd run build` (root) |
| PostgreSQL status | `docker ps` (PowerShell) |
| PostgreSQL readiness | `docker exec hrms-postgres-1 pg_isready -U hrms -d gymflow_dev` (PowerShell) |
| Migration state | `alembic current` (`backend`) |
| Apply migrations | `alembic upgrade head` (`backend`, after review/backup) |
| Git review | `git status; git diff --check; git diff` (root) |
