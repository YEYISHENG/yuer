create schema if not exists yuer;
revoke all on schema yuer from public, anon, authenticated;
create table yuer.spaces (
  id uuid primary key,
  revision bigint not null default 1,
  snapshot jsonb not null check (jsonb_array_length(snapshot->'spaces') = 1)
);
create table yuer.profiles (
  id uuid primary key references auth.users on delete cascade,
  account jsonb not null,
  space_id uuid references yuer.spaces on delete set null
);
create table yuer.invites (
  code text primary key,
  space_id uuid not null references yuer.spaces on delete cascade
);
create index on yuer.invites(space_id);

-- 只有云函数在验证身份后可以读取快照。未配对账号仅在接受邀请时加载目标空间。
create function public.yuer_load(actor uuid, invite text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'revision', coalesce(s.revision,0),
    'snapshot', case
      when p.space_id is not null then s.snapshot
      when p.account is null then null
      else jsonb_set(coalesce(s.snapshot,'{}'),'{accounts}',
        coalesce(s.snapshot->'accounts','[]') || jsonb_build_array(p.account))
    end)
  from (select actor as id) a
  left join yuer.profiles p using (id)
  left join yuer.invites i on i.code = invite and p.space_id is null
  left join yuer.spaces s on s.id = coalesce(p.space_id,i.space_id)
$$;

create function public.yuer_commit(actor uuid, expected bigint, data jsonb) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  target uuid := (data#>>'{spaces,0,id}')::uuid;
  bound uuid;
  account_data jsonb;
begin
  select value into strict account_data from jsonb_array_elements(data->'accounts') where value->>'id' = actor::text;
  insert into yuer.profiles(id,account) values (actor,account_data) on conflict do nothing;
  select space_id into bound from yuer.profiles where id=actor for update;
  if bound is not null and bound is distinct from target then return false; end if;
  if target is null then return true; end if;
  if not exists(select from jsonb_array_elements(data#>'{spaces,0,members}') m where m->>'accountId'=actor::text)
    or jsonb_array_length(data#>'{spaces,0,members}') > 2 then raise exception 'invalid membership'; end if;
  if expected=0 then
    insert into yuer.spaces(id,snapshot) values(target,data) on conflict do nothing;
  else
    update yuer.spaces set snapshot=data,revision=revision+1 where id=target and revision=expected;
  end if;
  if not found then return false; end if;
  if bound is null then update yuer.profiles set space_id=target where id=actor; end if;
  delete from yuer.invites where space_id=target;
  insert into yuer.invites(code,space_id)
    select value->>'code',target from jsonb_array_elements(data->'invitations');
  return true;
end
$$;
revoke all on function public.yuer_load(uuid,text), public.yuer_commit(uuid,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.yuer_load(uuid,text), public.yuer_commit(uuid,bigint,jsonb) to service_role;
