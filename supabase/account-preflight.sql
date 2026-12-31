
select not has_function_privilege('anon','public.touchline_delete_self(uuid)','execute') as no_guest_delete,
       has_function_privilege('authenticated','public.touchline_delete_self(uuid)','execute') as self_delete,
       exists(select from pg_trigger where tgrelid='public.touchline_backups'::regclass and tgname='touchline_stamp' and tgenabled='O') as stamped;
