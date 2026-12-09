-- n8n Postgres node "Load profile" (Execute Query). Runs once at the start.
select resume_text, rules_text, blocked_companies from profile where id = 'default';
