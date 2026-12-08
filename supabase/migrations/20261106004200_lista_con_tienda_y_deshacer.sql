-- Lista de deseos: ir a la tienda desde la lista y deshacer un «quitar».
--
-- Qué faltaba: mis_deseos() no decía dónde está el precio más bajo, así que la lista no podía llevar a la tienda; y
-- volver a guardar un producto recién quitado tomaba el precio de hoy, con lo que se perdía el «Bajó $X».
--
-- Qué cambia: mis_deseos() devuelve además la oferta más barata vigente y disponible (la misma regla que la ficha) y
-- su tienda; si la hay, precio_desde es el precio de esa oferta, para que el precio y el botón nunca se contradigan.
-- restaurar_deseo() devuelve a la lista un producto con su precio y su fecha de guardado. Solo actúa sobre la cuenta
-- de quien llama: lo más que alguien puede falsear es el «Bajó $X» de su propia lista.
--
-- La web publicada antes de esta migración ignora las columnas nuevas; la nueva, sin ella, no muestra el botón.
set local lock_timeout = '5s';

-- Cambian las columnas que devuelve: hay que crearla de nuevo. Va en la misma transacción, nadie la ve faltar.
drop function public.mis_deseos();

create function public.mis_deseos()
returns table (producto_id uuid, titulo text, marca text, imagen_url text, precio_desde numeric, num_tiendas int,
               precio_al_guardar numeric, guardado_en timestamptz, oferta_id bigint, tienda text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.titulo, p.marca, p.imagen_url, coalesce(b.precio, p.precio_desde), p.num_tiendas::int,
         d.precio_al_guardar, d.guardado_en, b.id, b.tienda
    from public.deseo d
    join public.producto p on p.id = d.producto_id
    left join lateral (
      select o.id::bigint as id, o.precio, t.nombre as tienda
        from public.oferta o join public.tienda t on t.id = o.tienda_id and t.estado = 'activa'
       where o.producto_id = p.id and o.activa and o.disponible
         and ingesta.oferta_vigente(o.visto_ultima_vez, t.plataforma = 'sitemap', t.ultima_lectura_ok,
                                    (select ingesta.limite_vigencia()))
       order by o.precio, o.id
       limit 1) b on true
   where d.usuario_id = (select auth.uid()) and not p.oculto
   order by d.guardado_en desc, p.id
$$;

create function public.restaurar_deseo(p_producto uuid, p_precio numeric, p_guardado timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_usuario uuid := auth.uid();
begin
  if v_usuario is null then
    raise exception 'Ingrese a su cuenta para usar la lista.' using errcode = 'DA401';
  end if;
  if p_guardado is null or p_precio < 0 then
    raise exception 'No se pudo deshacer.' using errcode = 'DA422';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_usuario::text, 0));
  if not exists (select 1 from public.producto where id = p_producto) then
    raise exception 'Ese producto ya no está disponible.' using errcode = 'DA404';
  end if;
  if (select count(*) from public.deseo where usuario_id = v_usuario and producto_id <> p_producto) >= 200 then
    raise exception 'Su lista está llena (200 productos). Quite alguno para guardar otro.' using errcode = 'DA422';
  end if;
  insert into public.deseo (usuario_id, producto_id, precio_al_guardar, guardado_en)
  values (v_usuario, p_producto, p_precio, least(p_guardado, now()))
  on conflict (usuario_id, producto_id) do nothing;
end $$;

revoke all on function public.mis_deseos(), public.restaurar_deseo(uuid, numeric, timestamptz) from public, anon;
grant execute on function public.mis_deseos(), public.restaurar_deseo(uuid, numeric, timestamptz) to authenticated;
