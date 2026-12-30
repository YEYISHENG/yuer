-- 频道仅向本人开放读取，客户端不授予发送权限。
create policy yuer_receive_own_signals on realtime.messages
for select to authenticated
using (extension = 'broadcast' and (select realtime.topic()) = 'yuer:' || (select auth.uid())::text);

create function yuer.notify_space_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  signal text;
  account text;
  field text;
begin
  -- 同一事务只提示一次。完整同步包含位置和记录，优先于单项刷新。
  if old.snapshot->'spaces' is distinct from new.snapshot->'spaces'
    or old.snapshot->'proposals' is distinct from new.snapshot->'proposals' then
    signal := 'content';
  elsif old.snapshot->'records' is distinct from new.snapshot->'records' then
    signal := 'records';
  elsif old.snapshot->'footprintLocations' is distinct from new.snapshot->'footprintLocations' then
    signal := 'presence';
  end if;
  foreach field in array array['memories','footprintAreas','mediaAssets'] loop
    if old.snapshot->field is distinct from new.snapshot->field and
       jsonb_path_query_array(coalesce(old.snapshot->field,'[]'), '$[*] ? (@.visibility == "shared")')
       is distinct from
       jsonb_path_query_array(coalesce(new.snapshot->field,'[]'), '$[*] ? (@.visibility == "shared")') then
      signal := 'content';
      exit;
    end if;
  end loop;
  if signal is null then return new; end if;
  -- 由数据库中已绑定的身份决定接收者，不采信前端传入的频道名称。
  for account in select id::text from yuer.profiles where space_id=new.id loop
    perform realtime.send('{}'::jsonb, signal, 'yuer:' || account, true);
  end loop;
  return new;
exception when others then
  -- 实时提示不可用时保留原事务，客户端仍有定期校验。
  raise warning '空间变更提示发送失败 (%)', sqlstate;
  return new;
end $$;
revoke all on function yuer.notify_space_change() from public, anon, authenticated;
create trigger yuer_space_changed after update of snapshot on yuer.spaces
for each row execute function yuer.notify_space_change();
