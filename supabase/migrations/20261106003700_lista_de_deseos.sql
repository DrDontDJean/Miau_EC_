-- Lista de deseos: cada cuenta guarda productos y ve si su precio cambió desde que los guardó.
--
-- La web no toca la tabla (ADR 0011): la lee y la escribe por cuatro funciones que solo actúan sobre la cuenta de
-- quien llama (auth.uid()). Errores propios con SQLSTATE DA401, DA404 y DA422, como en el panel (migración 3200).
-- Al borrar la cuenta, la lista se borra con ella (on delete cascade).
set local lock_timeout = '5s';

create table public.deseo (
  usuario_id        uuid not null references auth.users (id) on delete cascade,
  producto_id       uuid not null references public.producto (id) on delete cascade,
  precio_al_guardar numeric(12,2),   -- precio más bajo disponible en ese momento; null si estaba agotado
  guardado_en       timestamptz not null default now(),
  primary key (usuario_id, producto_id)
);
create index deseo_producto_idx on public.deseo (producto_id);
alter table public.deseo enable row level security;
revoke all on public.deseo from public, anon, authenticated;

-- Guardar dos veces no cambia nada (el precio de partida es el de la primera vez). Tope de 200 por cuenta.
create function public.guardar_deseo(p_producto uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_usuario uuid := auth.uid();
  v_precio  numeric(12,2);
begin
  if v_usuario is null then
    raise exception 'Ingrese a su cuenta para usar la lista.' using errcode = 'DA401';
  end if;
  -- Dos pestañas a la vez no pueden pasarse del tope.
  perform pg_advisory_xact_lock(hashtextextended(v_usuario::text, 0));
  if exists (select 1 from public.deseo where usuario_id = v_usuario and producto_id = p_producto) then
    return;
  end if;
  select precio_desde into v_precio from public.producto where id = p_producto and num_tiendas > 0;
  if not found then
    raise exception 'Ese producto ya no está disponible.' using errcode = 'DA404';
  end if;
  if (select count(*) from public.deseo where usuario_id = v_usuario) >= 200 then
    raise exception 'Su lista está llena (200 productos). Quite alguno para guardar otro.' using errcode = 'DA422';
  end if;
  insert into public.deseo (usuario_id, producto_id, precio_al_guardar) values (v_usuario, p_producto, v_precio);
end $$;

create function public.quitar_deseo(p_producto uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.deseo where usuario_id = (select auth.uid()) and producto_id = p_producto
$$;

create function public.es_deseo(p_producto uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.deseo where usuario_id = (select auth.uid()) and producto_id = p_producto)
$$;

-- Los productos ocultos en el panel no se muestran. Uno sin ofertas sigue en la lista, con num_tiendas = 0.
create function public.mis_deseos()
returns table (producto_id uuid, titulo text, marca text, imagen_url text, precio_desde numeric, num_tiendas int,
               precio_al_guardar numeric, guardado_en timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.id, p.titulo, p.marca, p.imagen_url, p.precio_desde, p.num_tiendas::int, d.precio_al_guardar, d.guardado_en
    from public.deseo d join public.producto p on p.id = d.producto_id
   where d.usuario_id = (select auth.uid()) and not p.oculto
   order by d.guardado_en desc, p.id
$$;

revoke all on function public.guardar_deseo(uuid), public.quitar_deseo(uuid), public.es_deseo(uuid), public.mis_deseos()
  from public, anon;
grant execute on function public.guardar_deseo(uuid), public.quitar_deseo(uuid), public.es_deseo(uuid), public.mis_deseos()
  to authenticated;
