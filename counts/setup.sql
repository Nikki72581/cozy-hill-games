-- Cozy Hill Games: play counts from the app.
--
-- Run it in Supabase: SQL Editor, New query, paste all of it, Run.
-- It's safe to run again: it never deletes any counts.
--
-- This keeps totals only, such as "Dec 24, Untangle, Daily finished: 31". There
-- is no row per player, per device or per visit, so nobody can be picked out.

-- ---------- The totals ----------
create table if not exists public.play_counts (
  day date not null,                -- in UTC
  version text not null,            -- of the app
  game text not null,               -- '' when the unlock screen was opened from the home screen
  what text not null,               -- open: game opened, play: mode started, done: level finished, unlock: unlock screen seen
  mode text not null default '',
  tier text not null default '',    -- practice only
  level integer not null default 0, -- challenge, journey and zen only
  total bigint not null default 0,
  primary key (day, game, what, mode, tier, level, version)
);

-- Nobody can read or change it from outside. The app can only call the function below.
alter table public.play_counts enable row level security;
revoke all on public.play_counts from anon, authenticated;

-- ---------- Adding to them ----------
-- The app's key is public, so this checks everything and quietly skips what doesn't belong.
create or replace function public.add_play_counts(counts jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if jsonb_typeof(counts) is distinct from 'array' or jsonb_array_length(counts) > 200 then
    raise exception 'Not a list of counts';
  end if;
  insert into public.play_counts as p (day, version, game, what, mode, tier, level, total)
  select c.day, c.version, c.game, c.what, c.mode, c.tier, c.level, sum(c.n)
  from jsonb_to_recordset(counts) as c (day date, version text, game text, what text, mode text, tier text, level integer, n integer)
  where c.day between current_date - 60 and current_date + 1
    and c.version ~ '^[0-9]{1,3}(\.[0-9]{1,3}){1,2}$'
    and c.what in ('open', 'play', 'done', 'unlock')
    and (c.game in ('untangle', 'spheresweeper', 'sandfall', 'pour', 'kindred') or (c.game = '' and c.what = 'unlock'))
    and c.mode in ('', 'challenge', 'journey', 'zen', 'daily', 'practice')
    and c.tier in ('', 'easy', 'medium', 'hard', 'expert', 'extreme')
    and c.level between 0 and 9999
    and c.n between 1 and 500
  group by c.day, c.version, c.game, c.what, c.mode, c.tier, c.level
  order by c.day, c.game, c.what, c.mode, c.tier, c.level, c.version
  on conflict (day, game, what, mode, tier, level, version) do update set total = p.total + excluded.total;
end $$;
revoke all on function public.add_play_counts(jsonb) from public, authenticated;
grant execute on function public.add_play_counts(jsonb) to anon;

-- ---------- Looking at them ----------
-- In Supabase, open Table Editor and pick one of these. Only you can see them.
create or replace view public.plays_by_day with (security_invoker = true) as
  select day, game,
    coalesce(sum(total) filter (where what = 'open'), 0) as opened,
    coalesce(sum(total) filter (where what = 'done'), 0) as levels_finished
  from public.play_counts where game <> '' group by day, game order by day desc, opened desc;

create or replace view public.plays_by_game with (security_invoker = true) as
  select game,
    coalesce(sum(total) filter (where what = 'open'), 0) as opened,
    coalesce(sum(total) filter (where what = 'done'), 0) as levels_finished,
    coalesce(sum(total) filter (where what = 'unlock'), 0) as unlock_screen_seen
  from public.play_counts where day > current_date - 30 group by game order by opened desc;

create or replace view public.plays_by_mode with (security_invoker = true) as
  select game, mode, tier,
    coalesce(sum(total) filter (where what = 'play'), 0) as started,
    coalesce(sum(total) filter (where what = 'done'), 0) as levels_finished
  from public.play_counts where day > current_date - 30 and what in ('play', 'done')
  group by game, mode, tier order by started desc;

create or replace view public.plays_by_level with (security_invoker = true) as
  select game, mode, level, sum(total) as finished
  from public.play_counts where what = 'done' and level > 0 group by game, mode, level order by game, mode, level;

revoke all on public.plays_by_day, public.plays_by_game, public.plays_by_mode, public.plays_by_level from anon, authenticated;
