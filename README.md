# SeatReserve

A full-stack event ticket booking application built with Django REST Framework, PostgreSQL, JWT authentication, React, Vite and Tailwind CSS.

## Features

### Authentication
- User registration and login.
- JWT access and refresh token authentication.
- Role-aware access for customers and administrators.

### Event Management
- Authenticated users can browse and search upcoming events.
- Administrators can create, update and delete events.
- Administrators can add seats to existing events.
- Event codes are unique.

### Booking Management
- Users can book tickets for available events.
- Ticket quantities must be positive whole numbers and cannot exceed available inventory.
- Booking is not permitted for past events.
- Booking records preserve the ticket price at the time of purchase.
- Users can view their booking history.
- Users can cancel their own bookings before the event starts.
- Cancellation restores available seats.
- Transactional inventory updates help prevent overselling and duplicate cancellation.

### Frontend
- Registration and login.
- Event listing and search.
- Ticket booking.
- Booking history and cancellation.
- Administrator dashboard for event management.

## Technology Stack

| Component | Technology |
|---|---|
| Backend | Python 3.13, Django 5.2 |
| API | Django REST Framework |
| Authentication | Simple JWT |
| Database | PostgreSQL |
| Frontend | React 19, Vite 6 |
| Styling | Tailwind CSS 4 |
| Testing | pytest, pytest-django |

## Repository Structure

```text
SeatReserve/
├── backend/
│   ├── accounts/
│   ├── bookings/
│   ├── config/
│   ├── events/
│   ├── manage.py
│   ├── pytest.ini
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   ├── package.json
│   ├── package-lock.json
│   └── .env.example
├── docs/
│   └── IMPLEMENTATION_NOTES.md
├── screenshots/
├── .gitignore
└── README.md
```

## Prerequisites

- Python 3.12 or later.
- Node.js and npm.
- PostgreSQL.
- Git.

## Backend Setup

1. Create a PostgreSQL database and user:

```sql
CREATE DATABASE event_booking;
CREATE USER event_booking_user WITH PASSWORD 'change-this-password';
GRANT ALL PRIVILEGES ON DATABASE event_booking TO event_booking_user;
```

For PostgreSQL versions with stricter schema privileges, also grant the user appropriate privileges on the `public` schema while connected to the database.

2. Navigate to the backend and create a virtual environment:

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
```

On Windows PowerShell:

```powershell
.venv\Scripts\Activate.ps1
```

3. Install dependencies:

```bash
pip install -r requirements.txt
```

4. Configure environment variables:

```bash
cp .env.example .env
```

Edit `.env` with your local PostgreSQL credentials and Django settings.

5. Run migrations:

```bash
python manage.py migrate
```

6. Create an administrator account:

```bash
python manage.py createsuperuser
```

7. Start the backend:

```bash
python manage.py runserver
```

Backend URL: http://127.0.0.1:8000/

## Frontend Setup

Open a separate terminal:

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Frontend URL: http://localhost:5173/

Configure `VITE_API_BASE_URL` in the frontend environment file if the backend API uses a different address.

## API Endpoints

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/register/` | Public |
| POST | `/api/auth/login/` | Public |
| POST | `/api/auth/refresh/` | Refresh token |
| GET | `/api/auth/me/` | Authenticated |
| GET | `/api/events/` | Authenticated |
| GET | `/api/events/search/` | Authenticated |
| POST | `/api/events/` | Admin |
| PUT/PATCH | `/api/events/{id}/` | Admin |
| DELETE | `/api/events/{id}/` | Admin |
| POST | `/api/events/{id}/book/` | Authenticated |
| POST | `/api/events/{id}/add-seats/` | Admin |
| GET | `/api/bookings/me/` | Authenticated |
| POST | `/api/bookings/{id}/cancel/` | Booking owner |

### Example Booking Request

```http
POST /api/events/1/book/
Authorization: Bearer <access-token>
Content-Type: application/json

{
  "tickets": 2
}
```

## Running Tests

From the backend directory with the virtual environment activated:

```bash
pytest -v
```

The test suite requires PostgreSQL test database access through the configured environment settings.

The implemented tests cover authentication, event management, booking validation, booking history, cancellation, inventory handling and concurrency-related scenarios.

**Concurrency note:** `select_for_update()` behaviour is database-specific. Run transaction and concurrency tests against PostgreSQL rather than relying on SQLite.

## Verification Results

The following checks were completed during development:

| Verification | Result |
|---|---|
| Backend automated tests | 30 passed |
| Django system check | Passed |
| Migration consistency check | No model changes detected |
| Frontend production build | Passed |
| Admin event create/update/delete | Manually verified |
| Admin add-seats operation | Manually verified |
| Customer authorization for admin event creation | HTTP 403 verified |
| Booking and cancellation workflows | Manually verified |

These are development verification results, not a claim of production deployment or formal load testing.

## Screenshots

The following screenshots demonstrate the main application workflows.

### Login
![Login screen](screenshots/01-login.png)

### Event Listing
![Event listing](screenshots/02-events.png)

### Ticket Booking
![Ticket booking](screenshots/03-booking.png)

### My Bookings
![Customer booking history](screenshots/04-my-bookings.png)

### Admin Dashboard
![Administrator dashboard](screenshots/05-admin-dashboard.png)

## Environment Variables and Security

Use the example environment files:

- `backend/.env.example`
- `frontend/.env.example`

Create local `.env` files for actual configuration. Never commit real credentials, secret keys, access tokens or database passwords.

## Additional Documentation

See `docs/IMPLEMENTATION_NOTES.md` for implementation status, verification details and remaining considerations.