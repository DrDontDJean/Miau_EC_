-- Superficie pública, paso A: funciones de lectura que devuelven solo lo que la web muestra.
--
-- Qué fallaba: la migración 0400 da `select` de tablas completas a anon y authenticated. Con la clave publicable que
-- trae el sitio se leen por la API REST todas las columnas de tienda, oferta y producto: plataforma, ritmo, sitemap,
-- patrón, la URL directa de cada oferta (se salta /ir y su registro de salidas), huella, precio_pendiente,
-- metodo_emparejamiento. Todo usuario registrado heredaría esos permisos.
--
-- Qué cambia (paso A, sin quitar nada): tres funciones security definer con las columnas que la web usa. La búsqueda,
-- las sugerencias, "quizás buscaba" y registrar_salida ya eran funciones así. La web deja de leer tablas.
-- El paso B (migración 3100) retira el `select` de las tablas; se fusiona después de verificar este en producción.

-- Ficha de un producto: el producto, sus ofertas visibles (activas, de tiendas activas) con su vigencia (migración
-- 2900) y el historial de precios de esas ofertas. null si el producto no existe o no está en ninguna tienda activa
-- (lo mismo que dejaba ver la política producto_lectura).
create function public.ficha_producto(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with p as (
    select id, titulo, marca, imagen_url, precio_desde, num_tiendas
      from public.producto where id = p_id and num_tiendas > 0
  ), o as (
    select o.id, o.tienda_id, t.nombre as tienda, o.titulo, o.precio, o.precio_lista, o.disponible, o.visto_ultima_vez,
           ingesta.oferta_vigente(o.visto_ultima_vez, t.plataforma = 'sitemap', t.ultima_lectura_ok,
                                  ingesta.limite_vigencia()) as vigente
      from public.oferta o join public.tienda t on t.id = o.tienda_id and t.estado = 'activa'
     where o.producto_id = p_id and o.activa and exists (select 1 from p)
  )
  select jsonb_build_object(
    'producto', to_jsonb(p),
    'ofertas', coalesce((select jsonb_agg(to_jsonb(o) order by o.id) from o), '[]'::jsonb),
    'historial', coalesce((
      select jsonb_agg(jsonb_build_object('oferta_id', h.oferta_id, 'valido_desde', h.valido_desde,
                                          'valido_hasta', h.valido_hasta, 'precio', h.precio)
                       order by h.valido_desde, h.oferta_id)
        from public.precio_historial h where h.oferta_id in (select id from o)), '[]'::jsonb))
    from p
$$;

-- Tiendas que se comparan: nombre, sitio, si envían sus precios por feed y la fecha de su última lectura correcta.
create function public.tiendas_publicas()
returns table (id text, nombre text, origen text, por_feed boolean, ultima_lectura_ok timestamptz)
language sql stable security definer set search_path = '' as $$
  select id, nombre, origen, plataforma = 'feed', ultima_lectura_ok
    from public.tienda where estado = 'activa' order by nombre
$$;

-- Productos presentes en más tiendas: portada y fichas que se prerenderizan. Como mucho 48.
create function public.productos_destacados(p_limite int default 8)
returns table (id uuid, titulo text, marca text, imagen_url text, precio_desde numeric, num_tiendas int)
language sql stable security definer set search_path = '' as $$
  select id, titulo, marca, imagen_url, precio_desde, num_tiendas::int
    from public.producto
   where num_tiendas > 1
   order by producto.num_tiendas desc, producto.precio_desde -- las columnas, no el ::int: así usa el índice parcial
   limit least(greatest(coalesce(p_limite, 8), 1), 48)
$$;

revoke all on function public.ficha_producto(uuid) from public;
revoke all on function public.tiendas_publicas() from public;
revoke all on function public.productos_destacados(int) from public;
grant execute on function public.ficha_producto(uuid) to anon, authenticated;
grant execute on function public.tiendas_publicas() to anon, authenticated;
grant execute on function public.productos_destacados(int) to anon, authenticated;
