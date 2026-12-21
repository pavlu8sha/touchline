select count(*)=3 and bool_and(relrowsecurity and not has_table_privilege('anon',oid,'select')) as isolated,
 not has_column_privilege('authenticated','public.touchline_trials','expires_at','insert') and
 not has_column_privilege('authenticated','public.touchline_trials','expires_at','update') and
 not has_table_privilege('authenticated','public.touchline_trials','delete') as fixed_trial
from pg_class where relnamespace='public'::regnamespace and relname in ('touchline_profiles','touchline_trials','touchline_checkpoints');
