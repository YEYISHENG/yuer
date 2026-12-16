-- 密钥不进入双人空间快照，只有通过认证的云函数能读写对应账号的配置。
create table yuer.model_settings (
  actor uuid primary key references auth.users on delete cascade,
  secret_id uuid not null unique references vault.secrets(id),
  revision integer not null
);

create function yuer.remove_model_secret() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from vault.secrets where id = old.secret_id;
  return old;
end
$$;
create trigger remove_model_secret after delete on yuer.model_settings
  for each row execute function yuer.remove_model_secret();

create function public.yuer_ai_read(actor uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select v.decrypted_secret::jsonb from yuer.model_settings s
  join vault.decrypted_secrets v on v.id = s.secret_id where s.actor = $1
$$;

create function public.yuer_ai_write(actor uuid, data jsonb) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  current_row yuer.model_settings%rowtype;
  next_revision integer := (data->>'revision')::integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(actor::text, 0));
  select * into current_row from yuer.model_settings s where s.actor = $1 for update;
  if next_revision is distinct from coalesce(current_row.revision, 0) + 1 then return false; end if;
  if current_row.secret_id is null then
    insert into yuer.model_settings(actor,secret_id,revision) values ($1,vault.create_secret(data::text),next_revision);
  else
    perform vault.update_secret(current_row.secret_id,data::text);
    update yuer.model_settings s set revision=next_revision where s.actor=$1;
  end if;
  return true;
end
$$;
revoke all on table yuer.model_settings from public, anon, authenticated;
revoke all on function yuer.remove_model_secret(),public.yuer_ai_read(uuid),public.yuer_ai_write(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.yuer_ai_read(uuid),public.yuer_ai_write(uuid,jsonb) to service_role;
