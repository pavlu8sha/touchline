set role authenticated;
set test.uid = '00000000-0000-4000-8000-000000000001';
insert into touchline_backups(owner,revision,payload) values(auth.uid(),1,'{"version":2,"own":["A"]}');
insert into touchline_profiles(owner,display_name) values(auth.uid(),'A');
insert into touchline_trials(owner) values(auth.uid());
insert into touchline_checkpoints(owner,payload) values(auth.uid(),'{"version":2}');
set test.uid = '00000000-0000-4000-8000-000000000002';
do $$
begin
 if exists(select from touchline_backups) then raise exception 'read leak'; end if;
 update touchline_backups set revision=2;
 if found then raise exception 'write leak'; end if;
 begin
  perform touchline_delete_self('00000000-0000-4000-8000-000000000001');
  raise exception 'delete leak';
 exception when insufficient_privilege then null; end;
end $$;
insert into touchline_backups(owner,revision,payload) values(auth.uid(),1,'{"version":2}');
set test.uid = '00000000-0000-4000-8000-000000000001';
do $$
begin
 if not exists(select from touchline_backups where saved_at is not null and payload->'own'->>0='A') then raise exception 'restore'; end if;
 update touchline_backups set revision=2 where revision=1;
 update touchline_backups set revision=2 where revision=1;
 if found then raise exception 'stale write'; end if;
 begin
  update touchline_backups set revision=3,payload=jsonb_build_object('version',2,'x',repeat('x',5000000));
  raise exception 'limit ignored';
 exception when check_violation then null; end;
end $$;
select touchline_delete_self(auth.uid());
reset role;
do $$
begin
 if exists(select from touchline_profiles) or exists(select from touchline_trials) or exists(select from touchline_checkpoints)
 or (select count(*) from touchline_backups)<>1 or not exists(select from touchline_backups where owner='00000000-0000-4000-8000-000000000002') then raise exception 'cascade'; end if;
end $$;
