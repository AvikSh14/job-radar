-- n8n Postgres node "Log run" (Execute Query).
-- Query Parameters: fetched_count, added_count
insert into runs (finished_at, fetched_count, added_count)
values (now(), $1::int, $2::int)
returning id;
