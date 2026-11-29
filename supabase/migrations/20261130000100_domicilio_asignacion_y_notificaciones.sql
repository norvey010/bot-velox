begin;

alter table public.restaurante_domiciliarios
  add column if not exists disponible_para_pedidos boolean not null default false,
  add column if not exists ultima_oferta_en timestamptz;

alter table public.pedidos
  add column if not exists domiciliario_id uuid references public.restaurante_domiciliarios(id) on delete set null;

create table if not exists public.pedido_domiciliario_ofertas (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references public.pedidos(id) on delete cascade,
  domiciliario_id uuid not null references public.restaurante_domiciliarios(id) on delete cascade,
  estado text not null default 'pendiente' check (estado in ('pendiente','aceptada','rechazada','vencida','entregada')),
  creada_en timestamptz not null default now(),
  vence_en timestamptz not null default (now() + interval '45 seconds'),
  respondida_en timestamptz,
  unique (pedido_id, domiciliario_id)
);

create index if not exists pedido_domiciliario_ofertas_pendientes_idx
  on public.pedido_domiciliario_ofertas (vence_en) where estado = 'pendiente';
create index if not exists pedido_domiciliario_ofertas_pedido_idx
  on public.pedido_domiciliario_ofertas (pedido_id, creada_en desc);

create table if not exists public.domiciliario_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  domiciliario_id uuid not null references public.restaurante_domiciliarios(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index if not exists domiciliario_push_membership_idx
  on public.domiciliario_push_subscriptions (domiciliario_id);

alter table public.pedido_domiciliario_ofertas enable row level security;
alter table public.domiciliario_push_subscriptions enable row level security;
revoke all on public.pedido_domiciliario_ofertas, public.domiciliario_push_subscriptions from public, anon, authenticated;
grant select, insert, update, delete on public.pedido_domiciliario_ofertas, public.domiciliario_push_subscriptions to service_role;
grant select, update on public.restaurante_domiciliarios to service_role;
grant update on public.pedidos to service_role;

create or replace function public.velox_ofrecer_siguiente_domicilio(p_pedido_id uuid)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare
  v_pedido public.pedidos%rowtype;
  v_courier public.restaurante_domiciliarios%rowtype;
  v_oferta_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_pedido_id::text, 0));
  select * into v_pedido from public.pedidos where id = p_pedido_id for update;
  if not found or v_pedido.domiciliario_id is not null then return null; end if;
  if exists (select 1 from public.pedido_domiciliario_ofertas where pedido_id=p_pedido_id and estado='pendiente' and vence_en>now()) then return null; end if;

  select d.* into v_courier
    from public.restaurante_domiciliarios d
   where d.restaurante_id = v_pedido.restaurante_id
     and d.estado = 'activo' and d.disponible_para_pedidos
     and not exists (select 1 from public.pedido_domiciliario_ofertas o where o.pedido_id=p_pedido_id and o.domiciliario_id=d.id)
     and not exists (select 1 from public.pedido_domiciliario_ofertas o where o.domiciliario_id=d.id and o.estado='pendiente' and o.vence_en>now())
     and not exists (select 1 from public.pedidos p where p.domiciliario_id=d.id and p.estado not in ('Entregado','entregado','Cancelado','cancelado','Completado','completado'))
   order by d.ultima_oferta_en nulls first, d.created_at, d.id
   limit 1 for update skip locked;
  if not found then return null; end if;

  insert into public.pedido_domiciliario_ofertas (pedido_id, domiciliario_id)
  values (p_pedido_id, v_courier.id) returning id into v_oferta_id;
  update public.restaurante_domiciliarios set ultima_oferta_en=now() where id=v_courier.id;
  return jsonb_build_object('oferta_id',v_oferta_id,'domiciliario_id',v_courier.id,'usuario_id',v_courier.usuario_id,
    'nombre',v_courier.nombre,'restaurante_id',v_pedido.restaurante_id,'direccion',v_pedido.direccion,
    'detalle',coalesce(v_pedido.detalle,v_pedido.items),'total',v_pedido.total,'metodo_pago',v_pedido.metodo_pago,
    'pedido_id',v_pedido.id,'vence_en',now()+interval '45 seconds');
end; $$;

create or replace function public.velox_responder_oferta_domicilio(p_oferta_id uuid, p_usuario_id uuid, p_aceptar boolean)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare
  v_oferta public.pedido_domiciliario_ofertas%rowtype;
  v_pedido public.pedidos%rowtype;
  v_courier public.restaurante_domiciliarios%rowtype;
begin
  select o.* into v_oferta from public.pedido_domiciliario_ofertas o where o.id=p_oferta_id for update;
  if not found then return jsonb_build_object('error','oferta_no_encontrada'); end if;
  select d.* into v_courier from public.restaurante_domiciliarios d where d.id=v_oferta.domiciliario_id for update;
  if v_courier.usuario_id <> p_usuario_id or v_courier.estado <> 'activo' then return jsonb_build_object('error','sin_permiso'); end if;
  select p.* into v_pedido from public.pedidos p where p.id=v_oferta.pedido_id for update;
  if v_oferta.estado <> 'pendiente' or v_oferta.vence_en <= now() or v_pedido.domiciliario_id is not null then
    return jsonb_build_object('error','oferta_vencida');
  end if;
  if p_aceptar then
    if exists (select 1 from public.pedidos p where p.domiciliario_id=v_courier.id and p.estado not in ('Entregado','entregado','Cancelado','cancelado','Completado','completado')) then
      return jsonb_build_object('error','domiciliario_ocupado');
    end if;
    update public.pedido_domiciliario_ofertas set estado='aceptada',respondida_en=now() where id=p_oferta_id;
    update public.pedidos set domiciliario_id=v_courier.id where id=v_pedido.id;
    update public.restaurante_domiciliarios set disponible_para_pedidos=false where id=v_courier.id;
    update public.pedido_domiciliario_ofertas set estado='vencida',respondida_en=now()
      where domiciliario_id=v_courier.id and estado='pendiente' and id<>p_oferta_id;
    return jsonb_build_object('ok',true,'pedido_id',v_pedido.id,'estado','aceptada');
  end if;
  update public.pedido_domiciliario_ofertas set estado='rechazada',respondida_en=now() where id=p_oferta_id;
  return jsonb_build_object('ok',true,'pedido_id',v_pedido.id,'restaurante_id',v_pedido.restaurante_id,'estado','rechazada');
end; $$;

create or replace function public.velox_marcar_entrega_domicilio(p_domiciliario_id uuid, p_usuario_id uuid, p_pedido_id uuid)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare v_pedido public.pedidos%rowtype;
begin
  if not exists(select 1 from public.restaurante_domiciliarios where id=p_domiciliario_id and usuario_id=p_usuario_id and estado='activo') then
    return jsonb_build_object('error','sin_permiso');
  end if;
  update public.pedidos set estado='Entregado' where id=p_pedido_id and domiciliario_id=p_domiciliario_id returning * into v_pedido;
  if not found then return jsonb_build_object('error','pedido_no_encontrado'); end if;
  update public.pedido_domiciliario_ofertas set estado='entregada',respondida_en=now() where pedido_id=p_pedido_id and domiciliario_id=p_domiciliario_id and estado='aceptada';
  update public.restaurante_domiciliarios set disponible_para_pedidos=true where id=p_domiciliario_id and estado='activo';
  return jsonb_build_object('ok',true,'restaurante_id',v_pedido.restaurante_id);
end; $$;

revoke all on function public.velox_ofrecer_siguiente_domicilio(uuid) from public, anon, authenticated;
revoke all on function public.velox_responder_oferta_domicilio(uuid,uuid,boolean) from public, anon, authenticated;
revoke all on function public.velox_marcar_entrega_domicilio(uuid,uuid,uuid) from public, anon, authenticated;
grant execute on function public.velox_ofrecer_siguiente_domicilio(uuid) to service_role;
grant execute on function public.velox_responder_oferta_domicilio(uuid,uuid,boolean) to service_role;
grant execute on function public.velox_marcar_entrega_domicilio(uuid,uuid,uuid) to service_role;

commit;
