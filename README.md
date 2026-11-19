# Tally: QueryCraft (frontend phase)

React + JavaScript + Vite, styled with plain CSS / CSS Modules.
The backend does not exist yet; a mock API stands in for it.
(The full README with architecture and trade-offs comes with the backend phase.)

## Run it

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173).

- Admin sign-in: `admin@example.com` / `admin123` (demo credentials, mock only)
- A published sample survey is seeded on first run: `/s/s_demo`
- To reset all data, clear this site's localStorage in your browser dev tools.

## Routes

| Route                          | Access | Purpose                         |
| ------------------------------ | ------ | ------------------------------- |
| `/login`                       | public | Admin sign-in                   |
| `/admin`                       | admin  | List surveys, copy link, delete |
| `/admin/surveys/new`           | admin  | QueryCraft                      |
| `/admin/surveys/:id/edit`      | admin  | Edit survey                     |
| `/admin/surveys/:id/analytics` | admin  | Results dashboard               |
| `/s/:id`                       | public | Respondent form (no login)      |

## Folder layout

```
src/
  api/        mockApi.js (fake backend), token.js, index.js (swap point)
  context/    AuthContext (session + login/logout)
  utils/      surveyLogic.js (conditions, validation, schema helpers)
  components/ QuestionEditor, ConditionEditor, QuestionRenderer, AppShell...
  pages/      Login, SurveyList, SurveyBuilder, SurveyForm, Analytics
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

A response is stored separately: `{ id, surveyId, submittedAt, answers: { [questionId]: value } }`.
Choice answers store option ids, so renaming an option never breaks old results.

## Switching to the real backend later

Every component imports from `src/api/index.js`. When the backend is ready, write
`src/api/httpApi.js` with the same methods and return shapes (see the REST mapping at the
top of `mockApi.js`), then change the single export line in `src/api/index.js`.
