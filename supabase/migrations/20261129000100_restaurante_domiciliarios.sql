begin;

create table if not exists public.restaurante_domiciliario_invitaciones (
    id uuid primary key default gen_random_uuid(),
    restaurante_id uuid not null references public.restaurantes(id) on delete cascade,
    nombre text not null check (char_length(trim(nombre)) between 2 and 100),
    telefono text not null,
    token_hash text not null unique check (token_hash ~ '^[a-f0-9]{64}$'),
    expira_en timestamptz not null,
    creada_por uuid not null references auth.users(id) on delete cascade,
    aceptada_en timestamptz,
    aceptada_por uuid references auth.users(id) on delete set null,
    revocada_en timestamptz,
    created_at timestamptz not null default now()
);

create table if not exists public.restaurante_domiciliarios (
    id uuid primary key default gen_random_uuid(),
    restaurante_id uuid not null references public.restaurantes(id) on delete cascade,
    usuario_id uuid not null references auth.users(id) on delete cascade,
    nombre text not null check (char_length(trim(nombre)) between 2 and 100),
    telefono text not null,
    estado text not null default 'activo' check (estado in ('activo', 'inactivo')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (restaurante_id, usuario_id)
);

create index if not exists restaurante_domiciliario_invitaciones_restaurante_idx
    on public.restaurante_domiciliario_invitaciones (restaurante_id, created_at desc);
create index if not exists restaurante_domiciliarios_restaurante_estado_idx
    on public.restaurante_domiciliarios (restaurante_id, estado, created_at desc);

alter table public.restaurante_domiciliario_invitaciones enable row level security;
alter table public.restaurante_domiciliarios enable row level security;
revoke all on table public.restaurante_domiciliario_invitaciones from public, anon, authenticated;
revoke all on table public.restaurante_domiciliarios from public, anon, authenticated;
grant select, insert, update on table public.restaurante_domiciliario_invitaciones to service_role;
grant select, insert, update on table public.restaurante_domiciliarios to service_role;
grant select on table public.restaurantes to service_role;

create or replace function public.velox_aceptar_invitacion_domiciliario(p_token_hash text, p_usuario_id uuid)
returns table (domiciliario_id uuid, restaurante_id uuid, nombre_restaurante text)
language plpgsql
security invoker
set search_path = public
as $$
declare
    v_invitacion public.restaurante_domiciliario_invitaciones%rowtype;
    v_domiciliario_id uuid;
    v_nombre_restaurante text;
begin
    update public.restaurante_domiciliario_invitaciones i
       set aceptada_en = now(), aceptada_por = p_usuario_id
     where i.token_hash = p_token_hash
       and i.aceptada_en is null
       and i.revocada_en is null
       and i.expira_en > now()
     returning i.* into v_invitacion;

    if not found then
        return;
    end if;

    insert into public.restaurante_domiciliarios (restaurante_id, usuario_id, nombre, telefono, estado)
    values (v_invitacion.restaurante_id, p_usuario_id, v_invitacion.nombre, v_invitacion.telefono, 'activo')
    on conflict (restaurante_id, usuario_id) do update
       set nombre = excluded.nombre,
           telefono = excluded.telefono,
           estado = 'activo',
           updated_at = now()
    returning id into v_domiciliario_id;

    select r.nombre_restaurante into v_nombre_restaurante
      from public.restaurantes r where r.id = v_invitacion.restaurante_id;

    return query select v_domiciliario_id, v_invitacion.restaurante_id, v_nombre_restaurante;
end;
$$;

revoke all on function public.velox_aceptar_invitacion_domiciliario(text, uuid) from public, anon, authenticated;
grant execute on function public.velox_aceptar_invitacion_domiciliario(text, uuid) to service_role;

commit;
