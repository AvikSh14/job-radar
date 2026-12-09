-- n8n Postgres node "Insert if new" (Operation: Execute Query).
-- Query Parameters (one per line, n8n expressions):
--   {{ $json.id }}, {{ $json.company }}, {{ $json.title }}, {{ $json.location }},
--   {{ $json.remote }}, {{ $json.url }}, {{ $json.source }}, {{ $json.posted_at }},
--   {{ $json.description }}, {{ $json.track }}
-- Rows that already exist return nothing, so only NEW jobs flow on to scoring.
insert into jobs (id, company, title, location, remote, url, source, posted_at, description, track)
values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
on conflict (id) do nothing
returning id, company, title, location, remote, track, url, description;
