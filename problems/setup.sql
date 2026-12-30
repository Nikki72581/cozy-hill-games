-- Cozy Hill Games: problem reports from the app (errors, freezes and sudden closes).
--
-- Run it in Supabase: SQL Editor, New query, paste all of it, Run.
-- It's safe to run again: it never deletes any reports newer than 90 days.
--
-- A report says what went wrong, where in the code, in which game and on what type
-- of device. Nothing says who, or ties two reports together.

-- ---------- The reports ----------
create table if not exists public.problem_reports (
  id bigint generated always as identity primary key,
  day date not null,                -- in UTC
  kind text not null,               -- error, freeze, or closed (a best guess)
  game text not null,               -- '' on the home screen
  message text not null,
  place text not null default '',   -- where in the code, nearest first
  mode text not null default '',
  tier text not null default '',    -- practice only
  level integer not null default 0, -- challenge, journey and zen only
  theme text not null default '',
  version text not null,            -- of the app
  build text not null default '',   -- of the game, or of the home screen
  device text not null default '',  -- iPhone, iPad, Mac, Android phone or Android tablet
  os text not null default '',
  times integer not null default 1  -- how often it happened on that device that day
);
create index if not exists problem_reports_day on public.problem_reports (day);

-- Nobody can read or change it from outside. The app can only call the function below.
alter table public.problem_reports enable row level security;
revoke all on public.problem_reports from anon, authenticated;

-- ---------- Adding to them ----------
-- The app's key is public, so this checks everything, quietly skips what doesn't
-- belong, cuts what's too long, and stops at 5,000 reports for any one day.
create or replace function public.add_problem_reports(reports jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if jsonb_typeof(reports) is distinct from 'array' or jsonb_array_length(reports) > 40 or length(reports::text) > 60000 then
    raise exception 'Not a list of reports';
  end if;
  insert into public.problem_reports (day, kind, game, message, place, mode, tier, level, theme, version, build, device, os, times)
  select r.day, r.kind, r.game, left(r.message, 200), left(coalesce(r.place, ''), 300), r.mode, r.tier, r.level, r.theme, r.version, r.build, r.device, r.os, r.n
  from jsonb_to_recordset(reports) as r (day date, kind text, game text, message text, place text, mode text, tier text, level integer, theme text, version text, build text, device text, os text, n integer)
  where r.day between current_date - 60 and current_date + 1
    and r.kind in ('error', 'freeze', 'closed')
    and r.game in ('', 'untangle', 'spheresweeper', 'sandfall', 'pour', 'kindred')
    and r.message <> ''
    and r.mode in ('', 'challenge', 'journey', 'zen', 'daily', 'practice')
    and r.tier in ('', 'easy', 'medium', 'hard', 'expert', 'extreme')
    and r.level between 0 and 9999
    and r.theme ~ '^[a-z0-9 -]{0,40}$'
    and r.version ~ '^[0-9]{1,3}(\.[0-9]{1,3}){1,2}$'
    and r.build ~ '^[0-9a-f]{0,12}$'
    and r.device in ('iPhone', 'iPad', 'Mac', 'Android phone', 'Android tablet')
    and r.os ~ '^(iOS|Android) ([0-9]{1,3}(\.[0-9]{1,3})?|\?)$'
    and r.n between 1 and 500
    and (select count(*) from public.problem_reports p where p.day = r.day) < 5000;
end $$;
revoke all on function public.add_problem_reports(jsonb) from public, authenticated;
grant execute on function public.add_problem_reports(jsonb) to anon;

-- ---------- Deleting them after 90 days ----------
-- Every day at 4:17 in the morning, UTC. We promise this on the privacy page.
create extension if not exists pg_cron;
select cron.schedule('delete-old-problem-reports', '17 4 * * *', $$delete from public.problem_reports where day < current_date - 90$$);

-- ---------- Looking at them ----------
-- In Supabase, open Table Editor and pick one of these. Only you can see them.
-- "reports" is roughly how many devices had it on a day. "times" counts repeats too.

-- Start here: the most common problems of the last 30 days
create or replace view public.problems_common with (security_invoker = true) as
  select kind, game, message, place, count(*) as reports, sum(times) as times,
    string_agg(distinct version, ', ') as versions, string_agg(distinct build, ', ') as builds,
    string_agg(distinct device, ', ') as devices, max(day) as last_seen
  from public.problem_reports where day > current_date - 30
  group by kind, game, message, place order by reports desc, times desc;

create or replace view public.problems_by_version with (security_invoker = true) as
  select version,
    count(*) filter (where kind = 'error') as errors,
    count(*) filter (where kind = 'freeze') as freezes,
    count(*) filter (where kind = 'closed') as possible_closes,
    min(day) as first_seen, max(day) as last_seen
  from public.problem_reports group by version order by max(day) desc, version desc;

create or replace view public.problems_by_game with (security_invoker = true) as
  select case when game = '' then 'home screen' else game end as game,
    count(*) filter (where kind = 'error') as errors,
    count(*) filter (where kind = 'freeze') as freezes,
    count(*) filter (where kind = 'closed') as possible_closes
  from public.problem_reports where day > current_date - 30 group by game order by count(*) desc;

revoke all on public.problems_common, public.problems_by_version, public.problems_by_game from anon, authenticated;
