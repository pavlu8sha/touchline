begin;
create table public.touchline_profiles (
 owner uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check(length(trim(display_name)) between 1 and 80),
 club text not null default '' check(length(club)<=100),
 team text not null default '' check(length(team)<=60)
);
create table public.touchline_trials (
 owner uuid primary key references auth.users(id) on delete cascade,
 expires_at timestamptz not null default (now()+interval '14 days')
);
-- One optional protected recovery point independent of regular sync.
create table public.touchline_checkpoints (
 owner uuid primary key references auth.users(id) on delete cascade,
 payload jsonb not null check(jsonb_typeof(payload)='object' and payload ? 'version' and payload->>'version'='2' and octet_length(payload::text)<=5000000)
);
alter table public.touchline_profiles enable row level security;
alter table public.touchline_trials enable row level security;
alter table public.touchline_checkpoints enable row level security;
revoke all on public.touchline_profiles,public.touchline_trials,public.touchline_checkpoints from public,anon,authenticated;
grant select on public.touchline_profiles,public.touchline_trials,public.touchline_checkpoints to authenticated;
grant insert,update(display_name,club,team) on public.touchline_profiles to authenticated;
grant insert(owner) on public.touchline_trials to authenticated;
grant insert,update(payload) on public.touchline_checkpoints to authenticated;
create policy profile_owner on public.touchline_profiles for all to authenticated
 using ((select auth.uid())=owner) with check ((select auth.uid())=owner);
create policy trial_owner on public.touchline_trials for all to authenticated
 using ((select auth.uid())=owner) with check ((select auth.uid())=owner);
create policy checkpoint_owner on public.touchline_checkpoints for all to authenticated
 using ((select auth.uid())=owner) with check ((select auth.uid())=owner and exists(
 select 1 from public.touchline_trials t where t.owner=(select auth.uid()) and t.expires_at>now()));
commit;
