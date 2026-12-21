-- Disable client access while retaining user backups for recovery.
begin;
revoke all on public.touchline_backups from anon,authenticated;
revoke update(revision,payload) on public.touchline_backups from authenticated;
commit;
