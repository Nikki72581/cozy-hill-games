-- Cozy Hill Games: the database behind optional player accounts.
--
-- Run it in Supabase: SQL Editor, New query, paste all of it, Run.
-- It's safe to run again: it never deletes anyone's progress.
--
-- Supabase keeps the players themselves (an id and an email address) in
-- auth.users. This adds one row per player per game with their progress.

-- ---------- Saved progress ----------
create table if not exists public.saves (
  user_id uuid not null references auth.users (id) on delete cascade,
  game text not null check (game in ('sandfall', 'untangle', 'pour', 'kindred', 'spheresweeper')),
  data jsonb not null check (octet_length(data::text) <= 400000),
  -- Goes up by one each time. A device only saves over the version it has seen,
  -- so two devices can't quietly undo each other.
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  primary key (user_id, game)
);

-- Earlier copies, in case a sync ever goes wrong. Players can't read these.
create table if not exists public.save_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  game text not null,
  version integer not null,
  data jsonb not null,
  saved_at timestamptz not null default now()
);
create index if not exists save_history_player on public.save_history (user_id, game, saved_at desc);

-- ---------- Who can see what: only ever your own row ----------
alter table public.saves enable row level security;
alter table public.save_history enable row level security; -- and no policies, so nobody gets in

revoke all on public.saves, public.save_history from anon, authenticated;
grant select, insert, update on public.saves to authenticated;

drop policy if exists "Players read their own saves" on public.saves;
create policy "Players read their own saves" on public.saves
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Players add their own saves" on public.saves;
create policy "Players add their own saves" on public.saves
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "Players update their own saves" on public.saves;
create policy "Players update their own saves" on public.saves
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- ---------- Keep earlier copies ----------
-- At most one an hour, and the last ten.
create or replace function public.keep_save_history() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at := now();
  if not exists (
    select 1 from public.save_history h
    where h.user_id = old.user_id and h.game = old.game and h.saved_at > now() - interval '1 hour'
  ) then
    insert into public.save_history (user_id, game, version, data) values (old.user_id, old.game, old.version, old.data);
    delete from public.save_history h
    where h.user_id = old.user_id and h.game = old.game and h.id not in (
      select k.id from public.save_history k where k.user_id = old.user_id and k.game = old.game order by k.id desc limit 10
    );
  end if;
  return new;
end $$;
revoke all on function public.keep_save_history() from public, anon, authenticated;

drop trigger if exists keep_save_history on public.saves;
create trigger keep_save_history before update on public.saves
  for each row execute function public.keep_save_history();

-- ---------- Deleting an account ----------
-- A signed-in player can delete their own account and nobody else's. Their
-- progress and its earlier copies go with it.
create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
