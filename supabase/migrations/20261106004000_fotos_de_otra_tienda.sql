-- La foto de un producto puede venir de otra tienda cuando la actual no sirve.
--
-- Qué fallaba: public.producto.imagen_url se fija al crear el producto y ninguna corrida la vuelve a calcular. Si la
-- primera tienda fue La Ganga, que responde 403 a sus fotos (desafío de Cloudflare, comprobado el 12 de diciembre de
-- 2026), un producto que también venden otras tiendas quedaba sin foto, incluso después de pausarla.
--
-- Qué cambia:
-- 1) public.tienda.fotos_bloqueadas: la tienda se lee y sus precios valen, pero sus fotos no cargan fuera de su web.
--    Un 403 no se evade (ADR 0009): no se descargan ni se retransmiten, se usa la foto de otra tienda.
-- 2) ingesta.reemplazar_fotos(): si la foto de un producto es de una tienda que no está activa o que bloquea sus
--    fotos, toma la de una oferta activa de otra tienda. Sin otra foto, se deja la que hay.
-- 3) recalcular_productos la llama: cada lote de la ingesta y el repaso de caducar_ofertas la aplican.
-- 4) Al final se corrigen los productos que ya estaban así.
--
-- Una foto corregida a mano no se toca: admin.corregir_producto deja en admin.registro_cambios la imagen anterior y
-- la nueva, y basta un registro del producto en que difieran. Cambiar solo el título no cuenta (el panel reenvía la
-- misma dirección).

-- Si una corrida tiene tomada la tabla tienda, la migración no espera en cola bloqueando a la web: falla y se reintenta.
set lock_timeout = '5s';

alter table public.tienda add column fotos_bloqueadas boolean not null default false;
update public.tienda set fotos_bloqueadas = true where id = 'laganga';

-- La foto actual es de una de esas tiendas si es la de una de sus ofertas del producto o está en su dominio (la
-- dirección de la oferta puede haber cambiado desde que se creó el producto). Si una tienda cuyas fotos sirven usa la
-- misma dirección, se queda. Devuelve cuántos productos cambió.
create function ingesta.reemplazar_fotos(p_ids uuid[])
returns int
language sql set search_path = '' as $$
  with malas as materialized (
    select id, origen from public.tienda where estado <> 'activa' or fotos_bloqueadas
  ),
  afectados as (
    select p.id, p.imagen_url
      from public.producto p
     where p.id = any(p_ids)
       and exists (select 1 from malas m
                    where admin._mismo_dominio(p.imagen_url, m.origen)
                       or exists (select 1 from public.oferta o
                                   where o.producto_id = p.id and o.activa and o.tienda_id = m.id
                                     and o.imagen_url = p.imagen_url))
       and not exists (select 1 from admin.registro_cambios r
                        where r.objeto = 'producto' and r.objeto_id = p.id::text
                          and r.antes ->> 'imagen_url' is distinct from r.despues ->> 'imagen_url')
  ),
  nuevas as (
    select a.id, f.imagen_url
      from afectados a
     cross join lateral (
       select o.imagen_url
         from public.oferta o
         join public.tienda t on t.id = o.tienda_id and t.estado = 'activa' and not t.fotos_bloqueadas
        where o.producto_id = a.id and o.activa and o.imagen_url ~ '^https://'
          and not exists (select 1 from malas m where admin._mismo_dominio(o.imagen_url, m.origen))
        -- La actual primero: si una tienda que sirve ya la usa, no hay nada que cambiar.
        order by (o.imagen_url = a.imagen_url) desc, o.disponible desc, o.visto_ultima_vez desc, o.id
        limit 1) f
     where f.imagen_url is distinct from a.imagen_url
  ),
  cambiados as (
    update public.producto p set imagen_url = n.imagen_url
      from nuevas n
     where p.id = n.id
    returning 1
  )
  select count(*)::int from cambiados
$$;

-- Igual que la migración 2900, más la foto. Los productos ya quedan bloqueados en orden antes de escribir.
create or replace function public.recalcular_productos(p_ids uuid[])
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform 1 from public.producto where id = any(p_ids) order by id for update;

  update public.producto p
     set precio_desde   = s.desde,
         num_tiendas    = s.tiendas,
         actualizado_en = now()
    from ingesta.resumen_ofertas(p_ids) s
   where p.id = s.id
     and (p.precio_desde is distinct from s.desde or p.num_tiendas is distinct from s.tiendas);

  perform ingesta.reemplazar_fotos(p_ids);
end $$;

-- Productos que ya quedaron con la foto de una de esas tiendas.
select ingesta.reemplazar_fotos(array(
  select distinct o.producto_id
    from public.oferta o join public.tienda t on t.id = o.tienda_id
   where t.estado <> 'activa' or t.fotos_bloqueadas));
