-- 仅在空白 PGlite 测试库中捕获 Realtime 投递，整个测试回滚。
begin;
create temp table received(topic text, event text, payload jsonb, private boolean);
create function realtime.send(payload jsonb, event text, topic text, private boolean default true)
returns void language sql as $$ insert into received values ($3,$2,$1,$4) $$;
do $$
declare
  sid uuid := gen_random_uuid();
  actor uuid := gen_random_uuid();
  initial jsonb := jsonb_build_object('spaces', jsonb_build_array(jsonb_build_object('id',sid,'members',jsonb_build_array(jsonb_build_object('accountId',actor)))));
begin
  insert into yuer.spaces(id,snapshot) values(sid,initial);
  insert into auth.users(id) values(actor);
  insert into yuer.profiles(id,account,space_id) values(actor,'{}',sid);
  update yuer.spaces set snapshot=snapshot || '{"memories":[{"visibility":"private","content":"私密"}],"drafts":[{}]}' where id=sid;
  if exists(select from received) then raise exception '私密更新不应广播'; end if;
  update yuer.spaces set snapshot=snapshot || '{"records":[{"content":"留言"}]}' where id=sid;
  update yuer.spaces set snapshot=snapshot || '{"footprintLocations":[{"lat":30}]}' where id=sid;
  update yuer.spaces set snapshot=snapshot || '{"memories":[{"visibility":"shared"}]}' where id=sid;
  if (select count(distinct event) from received where topic='yuer:'||actor::text and private and payload='{}' and event in ('records','presence','content'))<>3 then
    raise exception '仅允许本人私有频道接收空载荷变更提示';
  end if;
end $$;
rollback;
