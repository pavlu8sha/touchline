begin;
create table public.touchline_backups(
 owner uuid primary key references auth.users(id) on delete cascade,
 revision integer not null check(revision>0),
 payload jsonb not null check(jsonb_typeof(payload)='object' and payload ? 'version' and payload->>'version'='2' and octet_length(payload::text)<=5000000)
);
alter table public.touchline_backups enable row level security;
revoke all on public.touchline_backups from public,anon,authenticated;
grant select,insert,update(revision,payload) on public.touchline_backups to authenticated;
create policy personal on public.touchline_backups for all to authenticated
 using ((select auth.uid())=owner) with check ((select auth.uid())=owner);
commit;
