# GymFlow API

Authentication and tenant-isolated workspace APIs for GymFlow. The API uses FastAPI, SQLAlchemy 2, PostgreSQL, Alembic, Pydantic v2, Argon2 password hashing and signed JWT access tokens. The Members, Membership Plans, Membership Assignments, Payments & Dues, and Attendance pages use the API when an access token is available; unrelated dashboard modules retain their existing local data.

## Requirements

- Python 3.12 or newer
- PostgreSQL 14 or newer

The current local development machine may have a different Python version; use a Python 3.12+ interpreter for deployment and CI.

## Local setup

Run commands from the `backend` directory.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
Copy-Item .env.example .env
```

Create a PostgreSQL database and user, then set `DATABASE_URL` in `.env`, for example:

```text
postgresql+psycopg://gymflow:YOUR_DATABASE_PASSWORD@localhost:5432/gymflow
```

Generate a signing secret rather than reusing the example value:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Put the generated value in `SECRET_KEY`. Do not commit `.env`. For production set `REFRESH_COOKIE_SECURE=true`; use HTTPS and configure `CORS_ORIGINS` to the exact frontend origins. `REFRESH_COOKIE_SAMESITE=none` requires a secure cookie.

## Environment variables

| Variable | Purpose | Default |
| --- | --- | --- |
| `DATABASE_URL` | SQLAlchemy PostgreSQL URL using psycopg 3 | `postgresql+psycopg://localhost/gymflow` |
| `SECRET_KEY` | JWT signing key, at least 32 characters | Required |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Access-token lifetime | `15` |
| `REFRESH_TOKEN_EXPIRE_DAYS` | Refresh-token lifetime | `30` |
| `CORS_ORIGINS` | JSON array of allowed browser origins | Local Vite origins |
| `REFRESH_COOKIE_NAME` | HttpOnly refresh-cookie name | `gymflow_refresh` |
| `REFRESH_COOKIE_SECURE` | Set cookie `Secure` flag | `false` |
| `REFRESH_COOKIE_SAMESITE` | Cookie SameSite policy (`lax`, `strict`, `none`) | `lax` |

## Database migrations

Apply the initial schema:

```powershell
alembic upgrade head
```

Create a migration after changing ORM models:

```powershell
alembic revision --autogenerate -m "describe the schema change"
alembic upgrade head
```

Rollback one migration:

```powershell
alembic downgrade -1
```

## Run the API

```powershell
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

The application checks the database connection at startup. OpenAPI/Swagger UI is at `http://127.0.0.1:8000/docs`; ReDoc is at `http://127.0.0.1:8000/redoc`, and readiness is at `/health`.

## API endpoints

- `POST /api/v1/auth/register` — create a gym and owner in one database transaction
- `POST /api/v1/auth/login` — authenticate and issue an access token plus an HttpOnly refresh cookie
- `POST /api/v1/auth/refresh` — rotate the refresh cookie and issue a new access token
- `POST /api/v1/auth/logout` — revoke the refresh token and clear its cookie
- `GET /api/v1/auth/me` — authenticated user and gym
- `GET /api/v1/gyms/me` — authenticated gym workspace
- `GET /api/v1/users` and `GET /api/v1/users/{user_id}` — owner/manager access, scoped to the current gym
- `POST /api/v1/members` — register a member in the authenticated gym
- `GET /api/v1/members` — search, filter, sort, and paginate the authenticated gym's members
- `GET /api/v1/members/stats` — tenant-specific member totals
- `GET /api/v1/members/{member_id}` — read a member profile
- `PATCH /api/v1/members/{member_id}` — update supplied profile fields
- `DELETE /api/v1/members/{member_id}` — archive a member without deleting the record
- `POST /api/v1/plans` — create a plan for the authenticated gym
- `GET /api/v1/plans` — search, filter, sort, and paginate plans
- `GET /api/v1/plans/stats` — tenant-specific plan statistics
- `GET /api/v1/plans/{plan_id}` — read plan details
- `PATCH /api/v1/plans/{plan_id}` — update supplied plan fields
- `DELETE /api/v1/plans/{plan_id}` — archive a plan without deleting it
- `POST /api/v1/memberships` — assign an active plan to a registered member
- `GET /api/v1/memberships` — filter, sort, and paginate membership history
- `GET /api/v1/memberships/{membership_id}` — read a membership snapshot
- `POST /api/v1/memberships/{membership_id}/renew` — create a separate renewal record
- `POST /api/v1/memberships/{membership_id}/pause` — pause an active membership
- `POST /api/v1/memberships/{membership_id}/resume` — resume a paused membership
- `POST /api/v1/memberships/{membership_id}/cancel` — cancel without deleting history
- `GET /api/v1/memberships/stats` — tenant-specific membership statistics
- `GET /api/v1/memberships/expiring` — list memberships expiring within a date window

Refresh tokens are opaque, stored only as SHA-256 hashes, rotated on refresh, and delivered only through an HttpOnly cookie. The short-lived access token is returned in the JSON response and sent as a Bearer token. User emails are normalized and unique across the service because login uses email without a tenant selector. Private queries derive `gym_id` exclusively from the validated access token and persisted user; caller-supplied tenant identifiers are never used for authorization.

### Member API

Every member route requires `Authorization: Bearer <access_token>`. Member codes are generated by the API, and member email addresses are unique within each gym. The list endpoint accepts `search`, `status` (`active`, `inactive`, or `archived`), `page`, `page_size` (maximum 100), `sort_by` (`joined_at`, `full_name`, or `created_at`), and `sort_order` (`asc` or `desc`).

Create a member:

```http
POST /api/v1/members
Authorization: Bearer <access_token>
Content-Type: application/json
```

```json
{
  "full_name": "Ayesha Khan",
  "phone": "+92 300 1234567",
  "email": "ayesha@example.com",
  "gender": "female",
  "date_of_birth": "1997-04-12",
  "address": "Gulberg, Lahore",
  "emergency_contact_name": "Amina Khan",
  "emergency_contact_phone": "+92 321 7654321",
  "notes": "Prefers morning sessions"
}
```

The response contains the generated `id` and `member_code`, profile fields, `status`, and timestamps. It does not expose `gym_id` or internal security data. Optional profile fields can be omitted or set to `null`; only `full_name` and `phone` are required.

List and update examples:

```http
GET /api/v1/members?search=ayesha&status=active&page=1&page_size=20&sort_by=joined_at&sort_order=desc
PATCH /api/v1/members/<member_id>
Content-Type: application/json
```

```json
{
  "address": "DHA, Lahore",
  "status": "inactive"
}
```

Example create response:

```json
{
  "id": "d4c48070-ef83-4fe9-87f2-cf64e36fac04",
  "member_code": "GF-A1B2C3D4",
  "full_name": "Ayesha Khan",
  "email": "ayesha@example.com",
  "phone": "+92 300 1234567",
  "gender": "female",
  "date_of_birth": "1997-04-12",
  "address": "Gulberg, Lahore",
  "emergency_contact_name": "Amina Khan",
  "emergency_contact_phone": "+92 321 7654321",
  "profile_image_url": null,
  "notes": "Prefers morning sessions",
  "status": "active",
  "joined_at": "2026-12-05T10:00:00Z",
  "created_at": "2026-12-05T10:00:00Z",
  "updated_at": "2026-12-05T10:00:00Z"
}
```

The list response contains `members`, `total`, `page`, `page_size`, and `total_pages`. A member belonging to another gym returns `404`. Deleting a member only sets `status` to `archived`; the record remains available through the archived filter and profile endpoint. Statistics are calculated in the database and include total, active, inactive, archived, and newly joined this month.

The member table is added by the reversible `0002_gym_members` migration. Apply it with `alembic upgrade head`; roll back only the member table with `alembic downgrade -1`.

### Membership Plans API

Every plan route requires `Authorization: Bearer <access_token>`. Plan data and statistics are scoped to the authenticated user's gym. Owners and managers can create, edit, and archive plans; all five existing roles can view them. A plan owned by another gym returns `404`. The API ignores caller-supplied tenant identifiers and obtains the plan currency from the authenticated gym configuration.

Create a plan:

```http
POST /api/v1/plans
Authorization: Bearer <access_token>
Content-Type: application/json
```

```json
{
  "name": "Quarterly Plus",
  "description": "Three months of full gym access",
  "duration_value": 3,
  "duration_unit": "months",
  "price": "13500.00",
  "registration_fee": "0.00",
  "included_features": ["Gym floor", "Locker room", "Group classes"],
  "access_restrictions": "No guest access"
}
```

Prices are decimal values (never binary floating point), and the response includes the gym currency. The request does not accept a currency or `gym_id`. `duration_days` is normalized using a calendar reference date (January 1, 2000) so month and year lengths account for leap years; future expiry calculations should use the stored `duration_value` and `duration_unit` as calendar intervals rather than adding the normalized day count.

Example create response:

```json
{
  "id": "d4c48070-ef83-4fe9-87f2-cf64e36fac04",
  "name": "Quarterly Plus",
  "description": "Three months of full gym access",
  "duration_value": 3,
  "duration_unit": "months",
  "duration_days": 91,
  "price": "13500.00",
  "registration_fee": "0.00",
  "currency": "PKR",
  "included_features": ["Gym floor", "Locker room", "Group classes"],
  "access_restrictions": "No guest access",
  "status": "active",
  "created_at": "2026-12-08T10:00:00Z",
  "updated_at": "2026-12-08T10:00:00Z",
  "archived_at": null
}
```

List plans with `search`, `status` (`active` or `inactive`), `page`, `page_size` (maximum 100), `sort_by` (`name`, `price`, or `created_at`), `sort_order` (`asc` or `desc`), and `include_archived` (defaults to `false`):

```http
GET /api/v1/plans?search=quarterly&status=active&page=1&page_size=20&sort_by=price&sort_order=asc&include_archived=false
```

The list response contains `plans`, `total`, `page`, `page_size`, and `total_pages`. A `PATCH` body accepts only supplied fields: `name`, `description`, `duration_value`, `duration_unit`, `price`, `registration_fee`, `included_features`, `access_restrictions`, and `status`. Duration changes recalculate `duration_days`. `DELETE` sets `archived_at` and status to inactive; it does not remove the record. Statistics count active and inactive non-archived plans separately and report archived plans independently.

Plans are added by the reversible `0003_membership_plans` migration, which only creates the membership plan table and its indexes. Apply or roll back using the standard commands:

```powershell
alembic upgrade head
alembic downgrade -1
```

### Membership Assignments API

Every membership route requires `Authorization: Bearer <access_token>`. Assignments only accept active members and active, non-archived plans belonging to the authenticated gym. The database also enforces composite tenant-scoped foreign keys to prevent cross-gym member/plan references. Owners and managers can perform all membership state changes; receptionists can assign and renew; all existing roles can view tenant membership information.

Assign a plan:

```http
POST /api/v1/memberships
Authorization: Bearer <access_token>
Content-Type: application/json
```

```json
{
  "member_id": "d4c48070-ef83-4fe9-87f2-cf64e36fac04",
  "plan_id": "78c0087d-3592-4c89-8f4b-ef95c76538c1",
  "start_date": "2026-12-09",
  "agreed_price": "4500.00",
  "registration_fee": "250.00",
  "discount_amount": "500.00",
  "notes": "Winter offer"
}
```

The price and registration fee default to their current plan values. Assignments store a plan-name, duration, feature, currency, and pricing snapshot; later plan edits or archives do not change those historical values. `total_amount` is agreed price plus registration fee minus discount; it is an amount due, not a payment or receipt. Discounts larger than the combined charge are rejected.

Dates use the gym's configured timezone. The plan's duration value/unit is added to the selected start date using calendar arithmetic (months clamp to the final day of shorter months, and years account for leap days). The resulting end date remains valid through that date; a membership becomes expired when its end date is before the current gym-local date. Expiration is synchronized in list, stats, detail, and state-transition queries, so no manual status job is required.

Renewal creates a new row and leaves the previous membership unchanged. If an active membership is renewed without a selected start date, the renewal starts the day after its current end date. For an expired membership, the default is the current gym-local date. A future start date can be provided in either case. Renewals may select another active plan.

Pausing records its timestamp and optional reason. On resume, the end date is extended by the number of calendar days between the pause and resume dates in the gym timezone. A membership can only be paused while active and only resumed while paused. Cancellation is allowed for active or paused records and preserves the membership; optional cancellation reasons are appended to its notes.

The list endpoint supports `member_id`, `plan_id`, `status` (`active`, `expired`, `paused`, `cancelled`), `start_date_from`, `start_date_to`, `end_date_from`, `end_date_to`, `search` (member name or phone), `page`, `page_size` (maximum 100), `sort_by` (`start_date`, `end_date`, `created_at`, or `total_amount`), and `sort_order` (`asc` or `desc`). It returns `memberships`, `total`, `page`, `page_size`, and `total_pages`.

`GET /api/v1/memberships/expiring?upcoming_days=7` lists active memberships expiring between the gym-local current date and the requested number of days (maximum 365). Membership stats include active, expiring-within-seven-days, expired, paused, cancelled, and total memberships.

The reversible `0004_memberships` migration adds the assignment table, its indexes and constraints, and the composite parent indexes required for database-enforced tenant consistency. It does not remove or rewrite existing records.

### Payments & Dues API

Every endpoint requires `Authorization: Bearer <access_token>` and derives its gym from the authenticated user. Owners and managers can view and record payments and issue refunds; receptionists can view and record payments; accountants can view, record, and refund; trainers are denied financial access. A payment must target a membership in the current gym and cannot be recorded for a cancelled membership. Expired memberships can still receive outstanding-balance payments.

Payments are immutable ledger transactions. A payment applies to exactly one membership, so allocation rows are unnecessary. Multiple partial payments are supported. Only `completed` payments reduce dues; `pending` and `failed` transactions do not. Refunds are separate immutable records and never rewrite the original payment. For a membership:

```text
Outstanding = Membership total charge - completed payments + refunds
```

The amount of completed payments is limited to the currently outstanding balance, and refunds cannot exceed the remaining refundable amount. PostgreSQL row locks serialize concurrent payment/refund validation. SQLite test runs verify ordinary API behavior, not PostgreSQL row-lock concurrency. Membership total charge and the gym-configured currency are used; frontend-supplied tenant or currency values are not accepted. The initial gym currency is PKR.

Available routes:

- `POST /api/v1/payments` — record a completed, pending, or failed payment; references are generated when omitted and unique within a gym
- `GET /api/v1/payments` — search by payment reference, external reference, member name, or phone; filter by status, method, member, membership, and transaction date; paginate and sort
- `GET /api/v1/payments/{payment_id}` — payment and refund detail
- `POST /api/v1/payments/{payment_id}/refund` — record a partial or full refund (owner, manager, accountant)
- `GET /api/v1/payments/member/{member_id}` — tenant-scoped member payment history and membership balances
- `GET /api/v1/payments/membership/{membership_id}` — membership payment history and balance
- `GET /api/v1/payments/summary` — net total, today/month collections, dues, unpaid/partially-paid and overdue counts
- `GET /api/v1/payments/daily-summary?transaction_date=YYYY-MM-DD` — daily gross, refunds, net and payment-method breakdown (defaults to gym-local today)
- `GET /api/v1/payments/monthly-summary?year=2026&month=12` — monthly collections, refunds and payment-method breakdown in the gym timezone
- `GET /api/v1/payments/dues` and `GET /api/v1/payments/overdue` — paginated outstanding balances
- `GET /api/v1/payments/export?date_from=YYYY-MM-DD&date_to=YYYY-MM-DD` — tenant-scoped payment/refund CSV report

Record a payment:

```http
POST /api/v1/payments
Authorization: Bearer <access_token>
Content-Type: application/json
```

```json
{
  "membership_id": "d4c48070-ef83-4fe9-87f2-cf64e36fac04",
  "amount": "2500.00",
  "payment_method": "bank_transfer",
  "payment_type": "membership_fee",
  "transaction_date": "2026-12-26T10:15:00+05:00",
  "external_reference": "BANK-TRANSFER-98213",
  "notes": "December installment"
}
```

Example response excerpt:

```json
{
  "payment_reference": "PAY-20261226-4D7B3A81",
  "amount": "2500.00",
  "currency": "PKR",
  "payment_method": "bank_transfer",
  "status": "completed",
  "refunded_amount": "0.00",
  "net_amount": "2500.00",
  "member_full_name": "Ayesha Khan",
  "plan_name": "Monthly Plus",
  "refunds": []
}
```

Payment methods are `cash`, `bank_transfer`, `card`, `online`, `cheque`, and `other`. Transaction states accepted for writes are `completed`, `pending`, and `failed`; API read status additionally reports `partially_refunded` and `refunded`, derived from the refund ledger. Online is only a manually recorded method; no gateway integration or payment receipt is fabricated. CSV output includes payment, refund and net-collected values and neutralizes spreadsheet formula prefixes.

The reversible `0005_payment_ledger` migration adds the payments and payment_refunds tables, tenant-aware foreign keys, decimal/check constraints, indexes, and the unique composite parent indexes required by the composite references. It does not alter or delete existing member, plan, or membership rows.

### Attendance & Check-in API

Every endpoint requires `Authorization: Bearer <access_token>` and derives the gym exclusively from the authenticated user. Owners, managers, and receptionists can check members in and out. Owners, managers, receptionists, and trainers can view attendance; accountants are denied access. Member and membership foreign keys are tenant-aware, and a member with an open attendance session cannot be checked in again. PostgreSQL row locks serialize check-in attempts by member; a partial unique database index is an additional guard against duplicate open sessions.

Check-in requires an active, non-archived member and an active membership whose start/end dates include the current gym-local date. Paused, cancelled, future, and expired memberships are rejected. If multiple memberships exist, only a currently eligible one is selected. Outstanding dues do not prevent entry. Check-out requires an existing open session and remains allowed if membership or member state has changed since check-in. Attendance does not renew memberships or create payments.

Available routes:

- `POST /api/v1/attendance/check-in` — check in a member with `member_id` and optional `check_in_method` (`manual`, `qr_code`, `barcode`, `other`)
- `POST /api/v1/attendance/check-out` — close the member's open session
- `GET /api/v1/attendance/eligibility/{member_id}` — show membership eligibility and any existing open session
- `GET /api/v1/attendance` — tenant-scoped history with date, member, membership, status, check-in method, search, sorting, and pagination filters
- `GET /api/v1/attendance/current` — currently checked-in members
- `GET /api/v1/attendance/daily?attendance_date=YYYY-MM-DD` — records for a gym-local day (defaults to today)
- `GET /api/v1/attendance/member/{member_id}` — member history and attendance percentage
- `GET /api/v1/attendance/stats?no_attendance_days=30` — today's counts, unique members, trends, peak local check-in hours, and members with no recent check-in
- `GET /api/v1/attendance/weekly` and `GET /api/v1/attendance/monthly` — period totals, unique members, and daily trends
- `GET /api/v1/attendance/export` — tenant-scoped CSV export with the history filters

Timestamps are stored in UTC and include the gym timezone in responses. Daily boundaries and peak hours use the configured gym timezone. Member attendance percentage is the number of distinct membership days with at least one check-in divided by eligible active-membership days; overlapping membership days are counted once. The existing membership model does not retain prior pause intervals after resume, so only a currently active pause can be excluded accurately from historical eligibility-day calculations. QR/barcode methods are accepted as check-in method values for future scanner integration; no scanner is implemented.

The reversible `0006_attendance` migration creates the attendance table, tenant/member/membership/actor foreign keys, lookup indexes, and the partial unique index for open sessions. It does not modify existing membership, payment, or member records.

### Business Operations API

The `0007_business_operations` migration adds tenant-scoped staff records and trainer assignments, gym expenses, payroll periods and payroll entries, and in-app notifications. Financial and payroll records use `Numeric(12, 2)`/Decimal values and snapshot payroll costs. No statutory Pakistan tax or social-security calculation is inferred; deductions remain manually entered labels and amounts.

- `POST/PATCH/DELETE /api/v1/staff` and related tenant-scoped staff routes — staff directory, archive/reactivate, and trainer-member assignments
- `POST/PATCH/DELETE /api/v1/expenses` — operating expenses, archive, filtering, summaries, recurring generation, and CSV export
- `POST/GET/PATCH /api/v1/payroll/periods` — draft periods, generated entries, manual adjustments, approval, and recorded payment
- `GET /api/v1/notifications` — tenant notifications, unread count, read, read-all, and on-demand idempotent generation
- `GET /api/v1/reports/summary` and `/api/v1/reports/export` — real member, collection, refund, expense, payroll, and attendance aggregates

There is no background worker or scheduler in the existing application. Membership expiry, renewal, birthday, dues, and payroll notifications are generated by `POST /api/v1/notifications/generate`; recurring expenses are generated by `POST /api/v1/expenses/generate-recurring?through_date=YYYY-MM-DD`. These operations are documented as manual/on-demand mechanisms, not automatic background jobs.

Owners and managers manage staff and operational records. Receptionists have limited staff visibility. Accountants can view financial reports and expenses; payroll write access remains owner/manager only. Trainers can view tenant staff data for the existing permission model and assigned-member information, but cannot access payroll or unrelated employee salaries. All object lookups are tenant-scoped.

### Workout and Personal Training API

The `0008_workout_suite` migration adds the exercise library, workout plans and weekly schedules, planned exercise prescriptions, training sessions, session exercise logs, progress measurements, correction audit records, and fitness goals. It preserves historical workout/session/progress records and uses tenant-safe composite foreign keys.

- `/api/v1/exercises` — shared and gym-specific exercise library CRUD/archive
- `/api/v1/workout-plans` — plan CRUD, weekly schedules, duplication, and archive
- `/api/v1/training-sessions` — scheduling, status transitions, overlap prevention, calendar/history filters, and exercise logging
- `/api/v1/member-progress` — measurements, calculated BMI, progress history, corrections, and fitness goals

Owners and managers have gym-wide workout access. Trainers may only manage plans, sessions, and progress for active trainer-member assignments; receptionists may schedule/view sessions but are not granted private progress access. Completed sessions are protected from silent editing. BMI is calculated only when both valid weight and height are present, using kg/cm or lbs/inches.

## Tests

Tests use a separate temporary SQLite database and do not require a running PostgreSQL server:

```powershell
python -m pytest
```

Run only the membership plan API tests:

```powershell
python -m pytest tests/test_plans.py
```

Run only the membership assignment API tests:

```powershell
python -m pytest tests/test_memberships.py
```

Run payment tests:

```powershell
python -m pytest tests/test_payments.py
```

Run attendance tests:

```powershell
python -m pytest tests/test_attendance.py
```

Validate a migration using the configured database only after confirming the target is a disposable development/test database:

```powershell
alembic upgrade head
alembic downgrade -1
alembic upgrade head
```

The PostgreSQL URL in `.env` is used by Alembic and the normal application. Test fixtures create and dispose their own isolated database per test.
