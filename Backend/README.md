# QueryCraft API

## Setup

From this directory, copy `.env.example` to `.env` and set a private `JWT_SECRET`
(at least 32 characters), a MongoDB connection string, and a unique admin password
(at least 12 characters). The first successful startup creates that admin account
if it does not already exist.

```powershell
npm install
npm run dev
```

The API listens on port `4000` by default. The local frontend and
`https://querycraft-front.onrender.com` are allowed by default. `FRONTEND_URL`
may contain additional comma-separated browser origins.

## Endpoints

| Method | Path | Access |
| --- | --- | --- |
| GET | `/api/health` | Public |
| POST | `/api/auth/signup` | Public |
| POST | `/api/auth/login` | Public |
| GET | `/api/auth/me` | Admin |
| GET, POST | `/api/surveys` | Admin |
| GET, PUT, DELETE | `/api/surveys/:id` | Admin |
| GET | `/api/surveys/:id/analytics` | Admin |
| GET | `/api/public/surveys/:id` | Public |
| POST | `/api/public/surveys/:id/responses` | Public |

Admin requests use `Authorization: Bearer <token>`. Request validation errors
return status `422` with a JSON `message` and, when available, a `details` object.
Signup creates an admin account with a bcrypt-hashed password. Passwords must be
non-empty and no more than 72 UTF-8 bytes; duplicate email addresses are rejected.
Surveys belong to the account that creates them, and accounts can manage only their
own surveys. Existing surveys without an owner are assigned to the account configured
by `ADMIN_EMAIL` when the backend starts. Published survey links remain publicly
accessible to respondents.
