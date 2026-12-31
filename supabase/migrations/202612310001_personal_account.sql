begin;
-- Historical snapshots have no trustworthy timestamp.
alter table public.touchline_backups add column saved_at timestamptz;
create function public.touchline_stamp() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (tg_op='INSERT' and new.revision<>1) or
     (tg_op='UPDATE' and new.revision<>old.revision+1) then
    raise exception 'Invalid revision' using errcode='40001';
  end if;
  new.saved_at := clock_timestamp();
  return new;
end $$;
create trigger touchline_stamp before insert or update on public.touchline_backups
for each row execute function public.touchline_stamp();

-- Dedicated Touchline project only. The supplied id is a stale-session guard.
create function public.touchline_delete_self(expected_owner uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or auth.uid() is distinct from expected_owner then
    raise insufficient_privilege;
  end if;
  delete from auth.users where id=auth.uid();
  if not found then raise no_data_found; end if;
end $$;
revoke all on function public.touchline_delete_self(uuid) from public,anon;
grant execute on function public.touchline_delete_self(uuid) to authenticated;
commit;
