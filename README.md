# Briefwise AI

Briefwise AI turns vague software project briefs into structured, actionable requirements.

A user pastes a project brief (the problem, the users, the goals, the expected features). Google Gemini analyses it and returns:

- **Summary**: a short overview of the project
- **Requirements**: each one marked functional or non-functional, with a priority (`LOW` → `CRITICAL`)
- **Ambiguities**: things the brief leaves unclear
- **Assumptions**: things the analysis had to assume
- **Risks**: technical or delivery risks, each with a severity
- **Questions**: what to ask stakeholders before development starts

Briefs and their analyses are saved per user, so each user has a private workspace of past projects.

> **Status:** early development. The core flow (register or log in → create a brief → analyse it → view the results) is implemented end to end and covered by automated tests (47 tests across the API and web app). See [What's left to develop](#whats-left-to-develop).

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
```

| Model         | Purpose |
|---------------|---------|
| `User`        | Email (unique) and bcrypt password hash |
| `Brief`       | Title, content, and `status` (defaults to `PENDING`; nothing updates it yet). Belongs to a user. |
| `Analysis`    | Summary, the full validated AI output (`rawResult` JSON), and the model name |
| `Requirement` | One normalised row per extracted requirement (description, type, priority) |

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
| POST   | `/api/briefs`               | ✔    | `{ title (3–120), content (30–20000) }`. Creates a brief. |
| GET    | `/api/briefs`               | ✔    | Lists the current user's briefs, most recently updated first. |
| GET    | `/api/briefs/:id`           | ✔    | Returns one brief with its latest analysis and requirements. |
| DELETE | `/api/briefs/:id`           | ✔    | Deletes a brief → `204`. |
| POST   | `/api/analyses/briefs/:id`  | ✔    | Runs the AI analysis on a brief and stores it. Limited to 10 requests per hour. |

Successful responses look like `{ "data": ... }`. Error responses from the brief and analysis endpoints look like `{ "error": { "code", "message" } }`. The auth endpoints currently return `{ "message" }` instead (see below).

Every brief lookup is scoped by `userId`, so one user cannot read or delete another user's brief by guessing its ID.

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
- `DATABASE_URL`: points at `localhost:5433`, the host port `docker-compose.yml` publishes Postgres on. Set your own password here and through `POSTGRES_PASSWORD`.

The API reads `.env` from the directory it is started in (`dotenv/config`). The web app needs `NEXT_PUBLIC_API_URL`, so either copy or symlink `.env` into `apps/api` and `apps/web`, or export the variables in your shell.

### 3. Start the database and run migrations

```bash
docker compose up -d db
npx prisma migrate dev        # applies prisma/migrations and generates the client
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
| `auth.test.ts` | Register (hashing, email normalisation, validation, duplicates), login (same 401 for a wrong password and an unknown email), logout invalidates the session |
| `briefs.test.ts` | `requireAuth` (missing, malformed, wrong-secret, expired and subject-less tokens), brief create/list/get/delete, validation, **cross-user access returns 404** |
| `analysis.test.ts` | Analyse happy path (what is sent to Gemini, what is stored), latest analysis on the detail endpoint, ownership, unknown brief |
| `analysis-errors.test.ts` | Empty, non-JSON and schema-invalid AI output returns 502 and stores nothing, provider errors don't leak details, the rate limit returns 429 after 10 requests |
| `BriefDetail.test.tsx` | The **Analyse button**: request sent, button disabled while in flight, all result sections rendered, "Re-run analysis", errors shown and button re-enabled, previous results kept when a re-run fails, load errors |
| `auth-pages.test.tsx` | Login and register call `/api/auth/*` (regression test for the old `/api/api` bug), show server errors, check password confirmation |

---

## Project structure

```
briefwise-ai/
├── apps/
│   ├── api/src/
│   │   ├── app.ts / server.ts      # Express app and HTTP server with graceful shutdown
│   │   ├── config/                 # Zod-validated env, Prisma client
│   │   ├── routes/                 # auth, briefs, analyses
│   │   ├── controllers/            # brief, analysis
│   │   ├── services/               # ai, analysis, brief (auth.service.ts is empty)
│   │   ├── repositories/           # analysis, brief (user.repository.ts is empty)
│   │   ├── schemas/                # Zod schemas for briefs and the AI output
│   │   └── middleware/             # auth, error handler, rate limit
│   └── web/src/
│       ├── app/                    # /, /login, /register, /briefs, /briefs/[id]
│       ├── components/             # BriefForm, BriefCard, BriefDetail, AnalysisResults, RequirementList, LoadingState
│       ├── lib/                    # api.ts (fetch wrapper), validators.ts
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

### 🟠 Backend work

- **Move auth into the layered architecture.** `auth.routes.ts` contains all the auth logic inline and creates its **own `PrismaClient`**, which opens a second connection pool. `auth.service.ts` and `user.repository.ts` are empty files. Move the logic into the service and repository, use the shared `config/prisma.ts` client, and validate input with Zod schemas like the other routes.
- **Make error responses consistent.** Auth routes return `{ message }`, while everything else returns `{ error: { code, message } }`. The frontend currently has to handle both shapes.
- **Add a `GET /api/auth/me` endpoint** so the frontend can check whether the user is logged in and show their email.
- **Derive the cookie lifetime from `JWT_EXPIRES_IN`.** The cookie `maxAge` is hard-coded to 24h. If the JWT expiry changes, the two drift apart.
- **Fix the AI prompt contradiction.** The system prompt asks for `requirements` and `questions`, but the user message sends a `requiredOutput` object with different keys (`functionalRequirements`, `nextSteps`, …). This makes `AI_INVALID_OUTPUT` failures more likely. Remove `requiredOutput`, or better, pass a `responseSchema` to Gemini's structured output mode.
- **Update the model defaults.** `gemini-1.5-flash` is outdated. The fallback in `analysis.service.ts` is also dead code, because `ai.service.ts` already throws when `GEMINI_MODEL` is unset. Remove the fallback, or add a `.default()` in `env.ts`.
- **Use `Brief.status`.** It is always `PENDING`. Set it to `ANALYSING`, then `COMPLETED` or `FAILED`, around the AI call. Consider Prisma enums for `status`, `Requirement.type`, and `priority` instead of free-text strings.
- **Store all AI output in tables.** Only requirements are stored as rows. Ambiguities, assumptions, risks, and questions exist only inside `rawResult` JSON. That works, but those items can't be queried or edited individually.
- **Missing endpoints:** update a brief (`PATCH /briefs/:id`), list a brief's analysis history (the detail endpoint returns only the latest analysis), and paginate `GET /briefs`.
- **Rate limiting:** the AI limiter keeps counts in memory and keys them by IP. Key it by `userId` and back it with a shared store (e.g. Redis) before running more than one instance. Add a limiter to `/auth/login` and `/auth/register` to slow down brute-force and credential-stuffing attempts.
- **Remove unused or duplicate dependencies:** `openai` is installed but unused. The root `package.json` lists `bcryptjs@^3`, `jsonwebtoken`, and `@types/jsonwebtoken`, which duplicate the API's own versions (`bcryptjs@^2`).
- **Add Prisma scripts** (`db:migrate`, `db:generate`, `db:studio`) and a `postinstall: prisma generate`. CI currently runs `npx prisma generate` as an explicit step.
- **Make `.env` loading explicit,** so it works the same whether you start the API from the repo root or from `apps/api`.

### 🟠 Frontend work

- **Route protection:** no page checks authentication. Visiting `/` while logged out shows the form, and submitting it gives a generic 401. Redirect logged-out users to `/login`, either with `proxy`/middleware that checks the cookie or with a `/auth/me` check.
- **Logout:** the API has an endpoint, but there is no button for it.
- **App shell:** add a shared header or nav with the user's email, logout, and a "My briefs" link. `layout.tsx` still has the default `"Create Next App"` title and description.
- **Delete a brief:** the API supports it, but the UI doesn't offer it.
- **Consistent styling:** the login and register pages use a dark slate and indigo theme, while the home and brief pages are unstyled light pages.
- **Remove the `apiRequest` unwrapping hack.** The `"data"` unwrapping in `lib/api.ts` has a pile of `hasOwnProperty` heuristics. Once every endpoint returns `{ data }` (see the backend work), it can unwrap without them.
- **`validators.ts` is unused and broken:** it imports `zod`, which is not a web dependency, and requires 12-character passwords where the server requires 8. Either add `zod` and use the file in the forms, or delete it.
- **`BriefForm` button text:** it says "Analyze my brief", but it only saves the brief and opens the detail page.

### 🟡 Testing gaps

- **End-to-end:** add one browser test (e.g. Playwright) that runs register → create → analyse → view against the real API.
- **Untested UI:** `BriefForm`, the briefs list page, and `AnalysisResults` on its own (it is covered indirectly through `BriefDetail`).
- **AI not configured:** the `503 AI_NOT_CONFIGURED` path isn't tested, because the env is read once at import.
- **Fragile rate-limit test:** the counter lives in memory per test file, so the 429 test depends on how many requests earlier tests in `analysis-errors.test.ts` made. Making the limiter injectable (or keyed per user) would make this robust.

### 🟡 Security and production readiness

- **Remaining `npm audit` findings (5 high):** `zod` needs the major upgrade from 3 to 4, which touches every schema. `deepmerge-ts` and `effect` come in through the Prisma CLI (dev tooling). `npm audit fix` couldn't fix them within Prisma 6, so it likely needs a newer Prisma.
- **No real credentials in examples.** `.env.example` and `docker-compose.yml` contain a real-looking default DB password. Replace it with a placeholder such as `change_me`.
- **CSRF:** cookie auth with `sameSite: "lax"` plus JSON-only bodies gives reasonable protection. If the web app and API end up on different sites in production, review the cookie settings and consider a CSRF token.
- **Token revocation:** JWTs can't be revoked before they expire, so logout only clears the cookie. Consider short-lived access tokens with refresh tokens, or a server-side session/denylist.
- **Account features:** password reset, email verification, and stronger password rules.
- **Prompt injection:** brief content goes straight to the model. Output validation with Zod limits the damage, but keep treating AI output as untrusted. (React escapes it when rendering, which is correct.)
- **Operations:** Dockerfiles for the API and web apps, a deployment target, structured logging instead of `console.error`, a request ID, and a `/health` check that also pings the database.

---

## Contributing

The engineering standards for this project are in [`claude.md`](./claude.md). Work on a feature branch, keep commits small, add tests for changed behaviour, and never commit `.env` or credentials.
