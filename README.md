# QueryCraft

React + Vite frontend with an Express API and MongoDB backend.

## Run the backend

In a terminal from `Backend`:

```powershell
Copy-Item .env.example .env
# Set MONGODB_URI, JWT_SECRET, ADMIN_EMAIL, and ADMIN_PASSWORD in .env
npm install
npm run dev
```

## Run the frontend

From the repository root, in a separate terminal:

```powershell
Copy-Item .env.example .env
npm install
npm run dev
```

Vite runs on `http://localhost:5173` by default. `VITE_API_URL` defaults to
`http://localhost:4000/api`; set it in the root `.env` if the backend runs elsewhere.
The first backend startup creates the admin account configured in `Backend/.env`.
The login page also lets visitors create an account; signed-up accounts can then sign in.
All accounts currently have admin access to the survey workspace.
See [Backend/README.md](./Backend/README.md) for backend setup and endpoints.

## Routes

| Route                          | Access | Purpose                         |
| ------------------------------ | ------ | ------------------------------- |
| `/login`                       | public | Admin sign-in                   |
| `/admin`                       | admin  | List surveys, copy link, delete |
| `/admin/surveys/new`           | admin  | QueryCraft                      |
| `/admin/surveys/:id/edit`      | admin  | Edit survey                     |
| `/admin/surveys/:id/analytics` | admin  | Results dashboard               |
| `/s/:id`                       | public | Respondent form (no login)      |

## Code layout

```
Frontend/src/  React app and HTTP API client
Backend/src/   Express routes, controllers, MongoDB models, and validation
```

## Survey schema (stored as JSON)

```json
{
    "id": "s_demo",
    "title": "Product feedback",
    "description": "...",
    "status": "published",
    "questions": [
        {
            "id": "q_used",
            "type": "single",
            "label": "Used it before?",
            "required": true,
            "options": [
                { "id": "o_yes", "label": "Yes" },
                { "id": "o_no", "label": "No" }
            ],
            "condition": null
        },
        {
            "id": "q_rating",
            "type": "rating",
            "label": "Rate it",
            "required": true,
            "condition": {
                "questionId": "q_used",
                "operator": "equals",
                "value": "o_yes"
            }
        }
    ]
}
```

A response is stored separately in MongoDB: `{ id, surveyId, submittedAt, answers: { [questionId]: value } }`.
Choice answers store option ids, so renaming an option never breaks old results.

The frontend API client lives in `Frontend/src/api/httpApi.js`; all pages access it through
`Frontend/src/api/index.js`.
