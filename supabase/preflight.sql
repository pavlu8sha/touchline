-- Run after migration on an isolated Touchline instance.
select c.relrowsecurity as rls_enabled,
  not has_table_privilege('anon', c.oid, 'select') as anonymous_denied,
  not has_column_privilege('authenticated',c.oid,'owner','update') as owner_immutable,
  exists (select from pg_policy where polrelid=c.oid and polname='personal') as personal_policy
from pg_class c where c.oid='public.touchline_backups'::regclass;
