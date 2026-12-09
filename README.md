# Job Radar

An automated job scanner built with n8n, Claude and Postgres. Every morning it
fetches new job postings, skips the ones it has already seen, asks Claude to score
each new posting against my profile, stores the results in Supabase and sends me
the best matches on Telegram.

Running daily on n8n Cloud since 8 December 2026.

![n8n workflow after a successful run](docs/images/workflow-canvas.png)

## What it does

```
Schedule (daily 07:00 Europe/Berlin)
  -> Load profile (Postgres)
  -> Arbeitnow job API
  -> Normalize + filter (role keywords, blocked companies, location track)
  -> Insert if new (INSERT ... ON CONFLICT DO NOTHING RETURNING = dedupe)
  -> Claude Haiku 5.5 scores each new job (structured JSON output)
  -> Save score (Postgres)
  -> Telegram summary + run log
```

The first run fetched 20 new postings, Claude scored all 20, kept 11 and skipped 9
with a reason (for example "Not software").

| Telegram summary | Claude's scores per job |
|---|---|
| ![Telegram message](docs/images/telegram.png) | ![Parse score output](docs/images/claude-scores.png) |

## How it works

- **Dedupe in the database.** Each posting gets a stable id (`arbeitnow:<slug>`).
  `INSERT ... ON CONFLICT (id) DO NOTHING RETURNING` returns only the rows that are
  new, so a job is scored once and the next day's run only pays for new postings.
- **Structured output from Claude.** The Claude call goes through a plain HTTP
  Request node to the Messages API with a JSON schema (`output_config.format`).
  Every reply has the same shape: `score` (0 to 100), `reason`, `resume_variant`,
  `red_flags`, `skip_reason`. The parse step also handles `refusal` and
  `max_tokens` stop reasons: such a job is stored as "Not scored" with the reason.
- **Personal rules in the database.** The profile, scoring rules and blocked
  companies are columns of the `profile` table, loaded at the start of each run.
  The public code holds only generic rules: honest low scores instead of dropping
  jobs, a missing skill is a red flag and not a skip.
- **Rate limiting.** Claude calls run one per second through n8n batching.
- **Code in the repo, not only in the UI.** Every Code node and SQL query lives in
  `n8n/nodes/`. `npm run build:workflow` generates the importable `workflow.json`.

## Tech

n8n (Cloud), Claude API (Haiku 5.5), Supabase Postgres (row level security on),
Telegram Bot API, JavaScript (n8n Code nodes), SQL.

## Layout

| Path | What |
|---|---|
| `n8n/workflow.json` | Importable n8n workflow, generated. No secrets inside. |
| `n8n/nodes/` | Source of every Code node and SQL query. Edit here, then `npm run build:workflow`. |
| `scripts/build-workflow.mjs` | Builds `workflow.json` from `n8n/nodes/`. |
| `supabase/migrations/` | Postgres schema: `jobs`, `runs`, `shortlist`, `profile`. |
| `supabase/seed-profile.example.sql` | Template for the profile row: profile, rules, blocked companies (the real one is gitignored). |
| `docs/images/` | Screenshots for this README. |

## Set up

1. **Supabase:** run the files in `supabase/migrations/` in order, then your copy
   of the profile seed in the SQL Editor.
2. **n8n:** create a workflow, then **⋯ > Import from File** and pick `n8n/workflow.json`.
3. **Credentials** (select them on every node that shows a warning):
   - **Postgres:** the Session pooler host from Supabase (IPv4), port 5432, user
     `postgres.<project-ref>`, SSL Require. Paste the Supabase CA certificate
     (Database > Settings > SSL Configuration) into the CA Certificate field.
   - **Header Auth** on *Claude score*: name `x-api-key`, value your Anthropic API key.
   - **Telegram** on *Send Telegram*: the bot token from @BotFather.
4. Put your chat id on **Send Telegram**, click **Execute**, and once a run is
   green, **Publish** to turn on the schedule.

## Secrets

No keys in this repo. n8n keeps them in its encrypted credential store.
Personal data (profile, scoring rules, blocked companies) lives in the `profile`
table in Postgres, not in the code.
