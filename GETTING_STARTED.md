# Getting Started: Run Briefwise AI Locally

This guide takes you from a fresh machine to Briefwise AI running in your browser. Follow the steps in order.

When you're done you'll have:

| Part | Runs on | What it is |
|------|---------|------------|
| Web app | http://localhost:3001 | Next.js frontend |
| API | http://localhost:4000/api | Express backend |
| Database | localhost:5433 | PostgreSQL 16 in Docker |

---

## Step 1: Install the prerequisites

You need three things.

**1. Node.js 22 or newer**

```bash
node -v
```

If it shows a version lower than `v22` or says "command not found", install it with [nvm](https://github.com/nvm-sh/nvm):

```bash
nvm install 22
nvm use 22
```

**2. Docker** (to run PostgreSQL)

```bash
docker --version
docker compose version
```

If Docker isn't installed, follow https://docs.docker.com/engine/install/. On Linux, let your user run Docker without `sudo`, then log out and back in:

```bash
sudo usermod -aG docker $USER
```

**3. A Google Gemini API key**

Create one at https://aistudio.google.com/apikey. You need it for the AI analysis. Everything else works without it.

---

## Step 2: Get the code

```bash
git clone https://github.com/LAVROV6/BRIEFWISE-AI.git briefwise-ai
cd briefwise-ai
```

If you already have the project, update it instead:

```bash
cd briefwise-ai
git checkout main
git pull
```

---

## Step 3: Install dependencies

Run this from the project root. It installs the packages for both the API and the web app.

```bash
npm install
```

---

## Step 4: Create your `.env` file

```bash
cp .env.example .env
```

Open `.env` and change these values:

```env
# Pick your own database password and use it in BOTH lines
POSTGRES_PASSWORD=my_secure_password
DATABASE_URL="postgresql://briefwise:my_secure_password@localhost:5433/briefwise?schema=public"

# A long random secret for login tokens (at least 32 characters)
JWT_SECRET=paste_a_long_random_string_here

# Your Gemini key from Step 1
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash
```

Generate a strong `JWT_SECRET` with:

```bash
openssl rand -base64 48
```

Leave the other values (`API_PORT`, `WEB_ORIGIN`, `NEXT_PUBLIC_API_URL`) as they are.

> ⚠️ Never commit `.env`. It's already listed in `.gitignore`.

---

## Step 5: Start the database

```bash
docker compose up -d db
```

Check that it's running and healthy:

```bash
docker compose ps
```

The `db` service should show `running (healthy)`. Give it a few seconds the first time.

---

## Step 6: Set up the database tables

```bash
npx prisma migrate dev
```

This creates all the tables and generates the Prisma client. Run it again whenever you pull changes that include new migrations.

---

## Step 7: Start the app

```bash
npm run dev
```

This starts the API (blue `API` logs) and the web app (green `WEB` logs) together. Wait until both say they're ready.

You can also run them in two separate terminals:

```bash
npm run dev:api   # terminal 1
npm run dev:web   # terminal 2
```

---

## Step 8: Use it

1. Open **http://localhost:3001**.
2. Click **Register** and create an account (password: 8 characters or more).
3. Write a project brief, or pick one of the **example briefs**, and save it.
4. On the brief page, click **Analyse brief**. The analysis takes a few seconds.
5. Work with the results:
   - accept, reject, edit or delete requirements
   - answer the AI's questions, then click **Re-run analysis**
   - switch between earlier analysis versions
   - download a **Markdown** report or a **CSV** of the requirements

---

## Stopping and restarting

| To… | Run |
|-----|-----|
| Stop the app | `Ctrl + C` in the terminal running `npm run dev` |
| Stop the database (keeps your data) | `docker compose stop db` |
| Start everything again | `docker compose up -d db` then `npm run dev` |
| ⚠️ Delete the database completely | `docker compose down -v` (removes all users and briefs) |

---

## Running the tests

```bash
docker compose up -d db
npm test
```

The API tests create a separate `briefwise_test` database and clear it between tests, so your real data is never touched. Gemini is mocked in the tests, so you don't need an API key and nothing is billed.

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| `password authentication failed for user "briefwise"` | The database volume was created with a different password. Either set the old password in `.env`, or reset the database with `docker compose down -v` (deletes data), then `docker compose up -d db` and `npx prisma migrate dev`. |
| `Can't reach database server at localhost:5433` | The database isn't running. Run `docker compose up -d db` and wait for `healthy`. |
| `port is already allocated` / `EADDRINUSE` | Something else is using port 5433, 4000 or 3001. Stop it, or find it with `sudo lsof -i :4000`. |
| `permission denied ... docker.sock` | Run `sudo usermod -aG docker $USER`, then log out and back in. |
| `@prisma/client did not initialize yet` | Run `npx prisma generate`, or `npx prisma migrate dev`. |
| Analysis returns **503 AI_NOT_CONFIGURED** | `GEMINI_API_KEY` or `GEMINI_MODEL` is missing in `.env`. Add them and restart `npm run dev`. |
| Analysis returns **503 AI_QUOTA_EXCEEDED** | Your Gemini account is out of credits or quota. Check your usage and billing in Google AI Studio. |
| Analysis returns **429** | You hit the limit of 10 analyses per hour. Wait and try again. |
| Login works but you're sent back to the login page | Open the app on `http://localhost:3001` (not `127.0.0.1`) so the login cookie matches `WEB_ORIGIN`. |
| `JWT_SECRET` error on startup | `JWT_SECRET` in `.env` is missing or too short. Use at least 32 characters. |

---

## Quick reference

```bash
npm install                  # install dependencies
cp .env.example .env         # then edit .env
docker compose up -d db      # start PostgreSQL
npx prisma migrate dev       # create tables
npm run dev                  # start API + web
# open http://localhost:3001
```
