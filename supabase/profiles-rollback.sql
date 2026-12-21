begin;
revoke all on public.touchline_profiles,public.touchline_trials,public.touchline_checkpoints from anon,authenticated;
revoke insert(owner) on public.touchline_trials from authenticated;
revoke update(display_name,club,team) on public.touchline_profiles from authenticated;
revoke update(payload) on public.touchline_checkpoints from authenticated;
commit;
