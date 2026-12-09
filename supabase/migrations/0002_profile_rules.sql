-- Personal scoring rules and blocked companies, stored next to the profile text
-- so the public workflow code holds no personal preferences.
alter table profile add column if not exists rules_text text not null default '';
alter table profile add column if not exists blocked_companies text[] not null default '{}';
