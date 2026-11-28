# Briefwise AI

Briefwise AI turns vague software project briefs into structured, actionable requirements.

A user pastes a project brief (the problem, the users, the goals, the expected features). Google Gemini analyses it and returns:

- **Summary**: a short overview of the project
- **Requirements**: each one marked functional or non-functional, with a priority (`LOW` → `CRITICAL`)
- **Ambiguities**: things the brief leaves unclear
- **Assumptions**: things the analysis had to assume
- **Risks**: technical or delivery risks, each with a severity
- **Questions**: what to ask stakeholders before development starts

Then you can work with the result:

- **Review requirements**: accept, reject, edit or delete each one
- **Answer the AI's questions** and re-run the analysis, so the answers sharpen the requirements
- **Compare versions**: every analysis is kept, and you can switch between them
- **Export**: download a Markdown report, or a CSV of requirements for Jira, Linear or a spreadsheet
- **Track progress**: each brief shows whether it is not analysed, analysing, analysed or failed

Briefs and their analyses are saved per user, so each user has a private workspace of past projects. Example briefs on the new-brief page let first-time users try it straight away.

> **Status:** early development. The core flow (register or log in → create a brief → analyse it → view the results) is implemented end to end and covered by automated tests (106 tests across the API and web app). See [What's left to develop](#whats-left-to-develop).

---

## Tech stack

| Layer      | Technology |
|------------|------------|
| Monorepo   | npm workspaces (`apps/api`, `apps/web`) |
| Backend    | Node.js 22, Express 5, TypeScript (ESM), Zod |
| Database   | PostgreSQL 16 (Docker), Prisma 6 ORM |
| Auth       | bcrypt password hashing, JWT stored in an `httpOnly` cookie |
| AI         | Google Gemini via `@google/genai`, using JSON response mode |
| Frontend   | Next.js 16 (App Router), React 19, Tailwind CSS 4 |
| Security   | Helmet, CORS limited to the web origin, rate limiting on AI calls |
| Testing    | Vitest 5. API: Supertest against a real Postgres test database, with Gemini mocked. Web: React Testing Library + jsdom |
| CI         | GitHub Actions: build API, test API, build web |

---

## Architecture

```
┌──────────────┐   fetch (credentials: include)   ┌──────────────────────────────┐
│  Next.js web │ ───────────────────────────────▶ │  Express API  (:4000/api)    │
│   (:3001)    │ ◀─────── JSON { data } ───────── │                              │
└──────────────┘     cookie: briefwise_token      │  routes → controllers        │
                                                  │        → services            │
                                                  │        → repositories        │
                                                  └───────┬──────────────┬───────┘
                                                          │ Prisma       │ HTTPS
                                                          ▼              ▼
                                                   ┌────────────┐  ┌────────────┐
                                                   │ PostgreSQL │  │   Gemini   │
                                                   │  (:5433)   │  │    API     │
                                                   └────────────┘  └────────────┘
```

The API is layered:

- **Routes** (`apps/api/src/routes`) map URLs to controllers and apply middleware (`requireAuth`, `aiRateLimiter`).
- **Controllers** validate input with Zod and shape HTTP responses.
- **Services** hold business logic and ownership checks.
- **Repositories** are the only layer that calls Prisma.
- **`ai.service.ts`** calls Gemini, then parses and validates its JSON output against `analysisOutputSchema` before anything is stored.

### Data model (`prisma/schema.prisma`)

```
User 1──* Brief 1──* Analysis 1──* Requirement
              └──* Clarification
```

| Model         | Purpose |
|---------------|---------|
| `User`        | Email (unique) and bcrypt password hash |
| `Brief`       | Title, content, and `status`: `PENDING`, then `ANALYSING`, then `COMPLETED` or `FAILED`. Belongs to a user. |
| `Analysis`    | Summary, the full validated AI output (`rawResult` JSON), and the model name |
| `Requirement` | One row per extracted requirement (description, type, priority), plus a review `status` (`PROPOSED`, `ACCEPTED` or `REJECTED`) the user can change |
| `Clarification` | A stakeholder's answer to one of the AI's questions. All of a brief's answers are sent with its next analysis. |

Deletes cascade: deleting a user removes their briefs, and deleting a brief removes its analyses and requirements.

---

## API reference

All endpoints are prefixed with `/api`. Every endpoint except the auth endpoints needs a valid `briefwise_token` cookie.

| Method | Path                        | Auth | Description |
|--------|-----------------------------|------|-------------|
| GET    | `/health` *(no prefix)*     | –    | Liveness check → `{ "status": "ok" }` |
| POST   | `/api/auth/register`        | –    | `{ email, password }`. Creates an account and sets the auth cookie. |
| POST   | `/api/auth/login`           | –    | `{ email, password }`. Sets the auth cookie. |
| POST   | `/api/auth/logout`          | –    | Clears the auth cookie. |
| GET    | `/api/auth/me`              | ✔    | Returns the signed-in user `{ id, email }`, or 401. |
| POST   | `/api/briefs`               | ✔    | `{ title (3–120), content (30–20000) }`. Creates a brief. |
| GET    | `/api/briefs`               | ✔    | Lists the current user's briefs, most recently updated first. |
| GET    | `/api/briefs/:id`           | ✔    | Returns one brief with its latest analysis, requirements and answers (`clarifications`). |
| DELETE | `/api/briefs/:id`           | ✔    | Deletes a brief → `204`. |
| POST   | `/api/analyses/briefs/:id`  | ✔    | Runs the AI analysis on a brief and stores it. Limited to 10 requests per hour. |
| GET    | `/api/briefs/:id/analyses`  | ✔    | Lists every analysis of a brief, newest first (summary, date, requirement count). |
| GET    | `/api/analyses/:id`         | ✔    | Returns one analysis in full. |
| PATCH  | `/api/requirements/:id`     | ✔    | Any of `{ description, type, priority, status }`. Edits or accepts/rejects a requirement. |
| DELETE | `/api/requirements/:id`     | ✔    | Deletes a requirement → `204`. |
| POST   | `/api/briefs/:id/clarifications` | ✔ | `{ question, answer }`. Saves an answer (at most 50 per brief). |
| DELETE | `/api/briefs/:id/clarifications/:clarificationId` | ✔ | Removes an answer → `204`. |

Starting an analysis while one is already running returns `409 ANALYSIS_IN_PROGRESS`. A run stuck for over 2 minutes, e.g. after a crash, can be restarted. If the Gemini account is out of credits or quota, the API returns `503 AI_QUOTA_EXCEEDED`.

Successful responses look like `{ "data": ... }`. Error responses from the brief and analysis endpoints look like `{ "error": { "code", "message" } }`. The auth endpoints currently return `{ "message" }` instead (see below).

Every lookup is scoped by `userId`, including requirements, analyses and answers, which are checked through the brief they belong to. One user can't read or change another user's data by guessing an ID.

---

## Getting started

### Prerequisites

- Node.js 22+
- Docker (for PostgreSQL)
- A Google Gemini API key

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

```bash
cp .env.example .env
```

Edit `.env`:

- `JWT_SECRET`: at least 32 random characters. You can generate one with `openssl rand -base64 48`.
- `GEMINI_API_KEY` / `GEMINI_MODEL`: both are required for analysis. Without them the endpoint returns `503 AI_NOT_CONFIGURED`. Use a current model. `gemini-1.5-flash` in the example file is out of date.
- `POSTGRES_PASSWORD` and `DATABASE_URL`: set your own password in both. `docker-compose.yml` reads `POSTGRES_PASSWORD` when it first creates the database (an existing Docker volume keeps its original password). Postgres is published on `localhost:5433`.

The API loads the repo-root `.env` automatically, even though npm workspaces start it from `apps/api`. The web app falls back to `http://localhost:4000/api` when `NEXT_PUBLIC_API_URL` isn't set. To change it, put the variable in `apps/web/.env.local`.

### 3. Start the database and run migrations

```bash
docker compose up -d db
npx prisma migrate dev        # applies prisma/migrations (including new ones after a pull) and generates the client
```

### 4. Run the apps

```bash
npm run dev          # API on :4000 and web on :3001, run together
# or separately:
npm run dev:api
npm run dev:web
```

### Other scripts

| Command          | What it does |
|------------------|--------------|
| `npm run build`  | Builds the API (`tsc`) and then the web app (`next build`) |
| `npm test`       | Runs the API tests, then the web tests (see [Running the tests](#running-the-tests)) |
| `npm run lint --workspace=@briefwise/web` | ESLint for the web app |

### Running the tests

```bash
docker compose up -d db   # the API tests need Postgres
npm test
```

- **API tests** (`apps/api/test/`) run against a separate database called **`briefwise_test`**. By default its URL is your root `.env` `DATABASE_URL` with the database name swapped, or you can set `TEST_DATABASE_URL` yourself. The test run creates the database, applies the migrations, and **truncates its tables between tests**. As a safeguard, the tests refuse to run against any database whose name doesn't end in `_test`. The Gemini SDK is mocked, so no API key is needed and nothing is billed.
- **Web tests** (`apps/web/src/**/*.test.tsx`) render components in jsdom with `fetch` mocked, so they don't need the API running.

| Suite | What it covers |
|-------|----------------|
| `auth.test.ts` | Register (hashing, email normalisation, validation, duplicates), login (same 401 for a wrong password and an unknown email), logout invalidates the session, `/auth/me` |
| `briefs.test.ts` | `requireAuth` (missing, malformed, wrong-secret, expired and subject-less tokens), brief create/list/get/delete, validation, **cross-user access returns 404** |
| `analysis.test.ts` | Analyse happy path (what is sent to Gemini, what is stored), latest analysis on the detail endpoint, ownership, unknown brief |
| `analysis-errors.test.ts` | Empty, non-JSON and schema-invalid AI output returns 502 and stores nothing, provider errors don't leak details, out-of-credit/quota errors return 503 |
| `rate-limit.test.ts` | The 11th analysis within an hour returns 429 |
| `analysis-status.test.ts` | Brief status changes, a second analysis while one is running is blocked, stuck runs can restart, answers are sent to Gemini, analysis history and its ownership |
| `requirements.test.ts` | Accept, reject and edit requirements, validation, other users can't edit or delete them |
| `clarifications.test.ts` | Saving and removing answers, validation, ownership, 50-answer limit, cascade on brief delete |
| `BriefDetail.test.tsx` | The **Analyse button** (request sent, disabled while in flight, status badge, every result section, re-run, errors, previous results kept on failure), plus accept/edit/delete requirements, answering questions and re-analysing, version history, Markdown/CSV download, deleting a brief |
| `BriefForm.test.tsx` | Example briefs, saving and opening the new brief, client-side validation |
| `export.test.ts` | Markdown report content, CSV quoting and **formula-injection protection** |
| `auth-pages.test.tsx` | Login and register call `/api/auth/*` (regression test for the old `/api/api` bug), show server errors, check password confirmation, `RequireAuth` redirects, header and logout |

---

## Project structure

```
briefwise-ai/
├── apps/
│   ├── api/src/
│   │   ├── app.ts / server.ts      # Express app and HTTP server with graceful shutdown
│   │   ├── config/                 # Zod-validated env, Prisma client
│   │   ├── routes/                 # auth, briefs, analyses, requirements
│   │   ├── controllers/            # brief, analysis
│   │   ├── services/               # ai, analysis, brief (auth.service.ts is empty)
│   │   ├── repositories/           # analysis, brief (user.repository.ts is empty)
│   │   ├── schemas/                # Zod schemas for briefs and the AI output
│   │   └── middleware/             # auth, error handler, rate limit
│   └── web/src/
│       ├── app/                    # /, /login, /register, /briefs, /briefs/[id]
│       ├── components/             # AppHeader, BriefForm, BriefCard, BriefDetail, AnalysisResults, RequirementList, ClarificationsPanel, StatusBadge, LoadingState
│       ├── lib/                    # api.ts (fetch wrapper), auth.tsx (session context + RequireAuth), export.ts, example-briefs.ts, validators.ts
│       └── types/
├── prisma/                         # schema.prisma and migrations
├── docker-compose.yml              # PostgreSQL 16
└── .github/workflows/ci.yml
```

---

## What's left to develop

I gathered this list by reading every source file. The API and web app type-check and build, and `npm test` passes.

### ✅ Recently fixed

- The briefs list lives at `/briefs`. `/briefs/:id` shows the brief with an **Analyse** button and the results.
- Login and register use the shared `apiRequest` helper (they previously called `/api/api/...`).
- `.env.example` points at port `5433`, matching `docker-compose.yml`.
- Next.js upgraded from 16.4.0 to 16.4.6, which fixes several critical advisories, including unauthenticated RCE.
- Vitest upgraded from 2 to 5 (fixes critical advisories). The non-breaking `npm audit fix` updates, such as `body-parser` and `qs`, are applied.
- Added API and web test suites. CI runs them against a Postgres service, along with `prisma validate` and lint.
- `npm run dev` no longer crashes, because the API now loads the root `.env`.
- Out-of-credit and quota errors from Gemini show a clear message instead of a generic error.
- The default DB password is now a `change_me` placeholder. `gemini-2.5-flash` replaces the retired 1.5 model. Pages have a real title.
- The prompt no longer sends a conflicting output spec to Gemini.
- Built: login state (`/auth/me`), protected pages, a header with logout, brief status, deleting a brief from the UI, and honest button text on the brief form.

### 🟠 Backend work

- **Move auth into the layered architecture.** `auth.routes.ts` contains all the auth logic inline and creates its **own `PrismaClient`**, which opens a second connection pool. `auth.service.ts` and `user.repository.ts` are empty files. Move the logic into the service and repository, use the shared `config/prisma.ts` client, and validate input with Zod schemas like the other routes.
- **Make error responses consistent.** Auth routes return `{ message }`, while everything else returns `{ error: { code, message } }`. The frontend currently has to handle both shapes.
- **Derive the cookie lifetime from `JWT_EXPIRES_IN`.** The cookie `maxAge` is hard-coded to 24h. If the JWT expiry changes, the two drift apart.
- **Model default:** `GEMINI_MODEL` has no default in `env.ts`, so analysis returns 503 until it is set. Consider `.default("gemini-2.5-flash")`.
- **Store all AI output in tables.** Only requirements are stored as rows. Ambiguities, assumptions, risks, and questions exist only inside `rawResult` JSON. That works, but those items can't be queried or edited individually.
- **Missing endpoints:** update a brief (`PATCH /briefs/:id`), and paginate `GET /briefs`.
- **Analyse in the background:** the request stays open while Gemini works. For longer briefs, move the analysis to a job queue and poll `Brief.status`.
- **Rate limiting:** the AI limiter keeps counts in memory and keys them by IP. Key it by `userId` and back it with a shared store (e.g. Redis) before running more than one instance. Add a limiter to `/auth/login` and `/auth/register` to slow down brute-force and credential-stuffing attempts.
- **Remove unused or duplicate dependencies:** `openai` is installed but unused. The root `package.json` lists `bcryptjs@^3`, `jsonwebtoken`, and `@types/jsonwebtoken`, which duplicate the API's own versions (`bcryptjs@^2`).
- **Add Prisma scripts** (`db:migrate`, `db:generate`, `db:studio`) and a `postinstall: prisma generate`. CI currently runs `npx prisma generate` as an explicit step.

### 🟠 Frontend work

- **App shell styling:** the header works, but there is no shared page layout or footer yet.
- **Consistent styling:** the login and register pages use a dark slate and indigo theme, while the home and brief pages are unstyled light pages.
- **Remove the `apiRequest` unwrapping hack.** The `"data"` unwrapping in `lib/api.ts` has a pile of `hasOwnProperty` heuristics. Once every endpoint returns `{ data }` (see the backend work), it can unwrap without them.
- **`validators.ts` is unused and broken:** it imports `zod`, which is not a web dependency, and requires 12-character passwords where the server requires 8. Either add `zod` and use the file in the forms, or delete it.

### 🟡 Testing gaps

- **End-to-end:** add one browser test (e.g. Playwright) that runs register → create → analyse → view against the real API.
- **AI not configured:** the `503 AI_NOT_CONFIGURED` path isn't tested, because the env is read once at import.
- **The briefs list page** has no direct test, and a real successful Gemini call hasn't been checked since the account ran out of credits.

### 🔵 Feature ideas not built yet

- **User stories with acceptance criteria**: extend the AI output with "As a… I want…" and Given/When/Then checks per requirement. This needs a schema change and re-validation of the AI output.
- **Brief quality score**: check the brief for missing users, goals, scope and constraints before analysing.
- **Upload briefs as PDF or DOCX**: needs size and type limits, server-side parsing, and no storage of raw files.
- **Team workspaces with roles** (owner, editor, viewer) enforced on the server, plus read-only share links.
- **Compare two versions side by side**: history exists, but there's no diff view yet.
- **Push requirements to GitHub Issues or Jira**: CSV export covers this manually today.

### 🟡 Security and production readiness

- **Remaining `npm audit` findings (5 high):** `zod` needs the major upgrade from 3 to 4, which touches every schema. `deepmerge-ts` and `effect` come in through the Prisma CLI (dev tooling). `npm audit fix` couldn't fix them within Prisma 6, so it likely needs a newer Prisma.
- **CSRF:** cookie auth with `sameSite: "lax"` plus JSON-only bodies gives reasonable protection. If the web app and API end up on different sites in production, review the cookie settings and consider a CSRF token.
- **Token revocation:** JWTs can't be revoked before they expire, so logout only clears the cookie. Consider short-lived access tokens with refresh tokens, or a server-side session/denylist.
- **Account features:** password reset, email verification, and stronger password rules.
- **Prompt injection:** brief content goes straight to the model. Output validation with Zod limits the damage, but keep treating AI output as untrusted. (React escapes it when rendering, which is correct.)
- **Operations:** Dockerfiles for the API and web apps, a deployment target, structured logging instead of `console.error`, a request ID, and a `/health` check that also pings the database.

---

## Contributing

The engineering standards for this project are in [`claude.md`](./claude.md). Work on a feature branch, keep commits small, add tests for changed behaviour, and never commit `.env` or credentials.
