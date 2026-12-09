-- Copy to seed-profile.local.sql (gitignored), fill in, run in Supabase SQL Editor.
insert into profile (id, resume_text, rules_text, blocked_companies) values ('default', $$
Candidate: <name>, <city>, <work permit>, <languages>.
<years> years in software. <roles, companies, main stack>.
Targets: <role types>.
Resume variants: android, mobile_rn, backend, fullstack.
$$, $$
- skip_reason: set "<label>" if <condition you never apply for>.
- Track "europe" (outside Germany): <your rule for roles abroad>.
$$, array['<company to skip>'])
on conflict (id) do update set resume_text = excluded.resume_text,
  rules_text = excluded.rules_text, blocked_companies = excluded.blocked_companies,
  synced_at = now();
