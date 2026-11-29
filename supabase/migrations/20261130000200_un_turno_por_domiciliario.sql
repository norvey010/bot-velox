begin;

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
   where d.restaurante_id = v_pedido.restaurante_id and d.estado = 'activo' and d.disponible_para_pedidos
     and not exists (select 1 from public.pedido_domiciliario_ofertas o where o.pedido_id=p_pedido_id and o.domiciliario_id=d.id)
     and not exists (select 1 from public.pedido_domiciliario_ofertas o join public.restaurante_domiciliarios d2 on d2.id=o.domiciliario_id where d2.usuario_id=d.usuario_id and o.estado='pendiente' and o.vence_en>now())
     and not exists (select 1 from public.pedidos p join public.restaurante_domiciliarios d2 on d2.id=p.domiciliario_id where d2.usuario_id=d.usuario_id and p.estado not in ('Entregado','entregado','Cancelado','cancelado','Completado','completado'))
   order by d.ultima_oferta_en nulls first, d.created_at, d.id limit 1 for update skip locked;
  if not found then return null; end if;
  insert into public.pedido_domiciliario_ofertas (pedido_id, domiciliario_id) values (p_pedido_id, v_courier.id) returning id into v_oferta_id;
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
  if v_oferta.estado <> 'pendiente' or v_oferta.vence_en <= now() or v_pedido.domiciliario_id is not null then return jsonb_build_object('error','oferta_vencida'); end if;
  if p_aceptar then
    if exists (select 1 from public.pedidos p join public.restaurante_domiciliarios d2 on d2.id=p.domiciliario_id where d2.usuario_id=v_courier.usuario_id and p.estado not in ('Entregado','entregado','Cancelado','cancelado','Completado','completado')) then
      return jsonb_build_object('error','domiciliario_ocupado');
    end if;
    update public.pedido_domiciliario_ofertas set estado='aceptada',respondida_en=now() where id=p_oferta_id;
    update public.pedidos set domiciliario_id=v_courier.id where id=v_pedido.id;
    update public.restaurante_domiciliarios set disponible_para_pedidos=false where id=v_courier.id;
    update public.pedido_domiciliario_ofertas set estado='vencida',respondida_en=now()
      where domiciliario_id in (select id from public.restaurante_domiciliarios where usuario_id=v_courier.usuario_id) and estado='pendiente' and id<>p_oferta_id;
    return jsonb_build_object('ok',true,'pedido_id',v_pedido.id,'estado','aceptada');
  end if;
  update public.pedido_domiciliario_ofertas set estado='rechazada',respondida_en=now() where id=p_oferta_id;
  return jsonb_build_object('ok',true,'pedido_id',v_pedido.id,'restaurante_id',v_pedido.restaurante_id,'estado','rechazada');
end; $$;

revoke all on function public.velox_ofrecer_siguiente_domicilio(uuid) from public, anon, authenticated;
revoke all on function public.velox_responder_oferta_domicilio(uuid,uuid,boolean) from public, anon, authenticated;
grant execute on function public.velox_ofrecer_siguiente_domicilio(uuid) to service_role;
grant execute on function public.velox_responder_oferta_domicilio(uuid,uuid,boolean) to service_role;
commit;
