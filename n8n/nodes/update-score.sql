-- n8n Postgres node "Save score" (Operation: Execute Query).
-- Query Parameters: {{ $json.id }}, {{ $json.score }}, {{ $json.reason }},
--   {{ $json.resume_variant }}, {{ JSON.stringify($json.red_flags) }}, {{ $json.skip_reason }}
update jobs set
  fit_score      = $2::int,
  fit_reason     = $3::text,
  resume_variant = $4::text,
  red_flags      = array(select jsonb_array_elements_text($5::jsonb)),
  status         = case when coalesce($6::text, '') = '' then 'new' else 'skipped' end,
  skip_reason    = nullif($6::text, ''),
  updated_at     = now()
where id = $1::text
returning id, company, title, location, url, fit_score, fit_reason, resume_variant, status;
