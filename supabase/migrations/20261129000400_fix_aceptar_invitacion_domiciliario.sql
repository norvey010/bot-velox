begin;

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
    on conflict on constraint restaurante_domiciliarios_restaurante_id_usuario_id_key do update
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
