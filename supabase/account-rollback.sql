begin;
drop function public.touchline_delete_self(uuid);
drop trigger touchline_stamp on public.touchline_backups;
drop function public.touchline_stamp();
alter table public.touchline_backups drop column saved_at;
commit;
