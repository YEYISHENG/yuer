-- 每个账号单独持有高德 Web 服务凭据，删除账号时一并删除密文。
create table yuer.amap_settings (
  actor uuid primary key references auth.users on delete cascade,
  enabled boolean not null default true,
  secret_id uuid not null unique references vault.secrets(id)
);
revoke all on table yuer.amap_settings from public, anon, authenticated;

create trigger remove_amap_secret after delete on yuer.amap_settings
  for each row execute function yuer.remove_model_secret();

create function public.yuer_amap_read(actor uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('key',v.decrypted_secret,'enabled',s.enabled) from yuer.amap_settings s
  join vault.decrypted_secrets v on v.id = s.secret_id where s.actor = $1
$$;

create function public.yuer_amap_write(actor uuid, data jsonb) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  existing uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(actor::text, 1));
  if data->>'action'='delete' then
    delete from yuer.amap_settings s where s.actor=$1;
    return true;
  end if;
  if data->>'action'='toggle' then
    update yuer.amap_settings s set enabled=(data->>'enabled')::boolean where s.actor=$1;
    return found;
  end if;
  if data->>'action' is distinct from 'save' or nullif(data->>'key','') is null then return false; end if;
  select secret_id into existing from yuer.amap_settings s where s.actor=$1 for update;
  if existing is null then
    insert into yuer.amap_settings(actor, secret_id) values ($1, vault.create_secret(data->>'key'));
  else
    perform vault.update_secret(existing, data->>'key');
    update yuer.amap_settings s set enabled=true where s.actor=$1;
  end if;
  return true;
end
$$;
revoke all on function public.yuer_amap_read(uuid),public.yuer_amap_write(uuid,jsonb) from public, anon, authenticated;
grant execute on function public.yuer_amap_read(uuid),public.yuer_amap_write(uuid,jsonb) to service_role;
