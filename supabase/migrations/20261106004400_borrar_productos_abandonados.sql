-- Borra, una sola vez, los productos que la web ya no muestra y que ninguna tienda que esté funcionando ha vuelto a
-- mostrar en 14 días, con sus ofertas y su historial. NO SE PUEDE DESHACER. Si una tienda vuelve a publicarlos, la
-- ingesta los crea de nuevo, sin el historial anterior.
--
-- Se conserva todo lo de una tienda pausada o que lleva días sin leerse (estar oculto ahí no significa que ya no
-- exista), lo guardado en listas, lo que tiene clics y lo que alguien tocó desde el panel.
set lock_timeout = '5s';

-- Al borrar un producto, Postgres busca sus ofertas para respetar la clave foránea. El índice que queda solo cubre las
-- activas: sin este, recorrería toda la tabla por cada producto borrado.
create index oferta_producto_borrado_tmp on public.oferta (producto_id);

create temp table producto_a_borrar on commit drop as
with con_clics as (
  select distinct oferta_id from public.salida
), por_producto as (
  select o.producto_id,
         bool_and((not o.activa or o.visto_ultima_vez < now() - interval '14 days')
                  and o.metodo_emparejamiento <> 'manual'
                  and t.estado = 'activa'
                  and coalesce(t.ultima_lectura_ok > ingesta.limite_vigencia(), false)
                  and c.oferta_id is null) as abandonado
    from public.oferta o
    join public.tienda t on t.id = o.tienda_id
    left join con_clics c on c.oferta_id = o.id
   group by o.producto_id
)
select p.id
  from public.producto p
  left join por_producto x on x.producto_id = p.id
 where p.num_tiendas = 0
   and coalesce(x.abandonado, true)          -- sin ninguna oferta también cuenta
   and not p.oculto and not p.categoria_manual
   and not exists (select 1 from public.deseo d where d.producto_id = p.id)
   and not exists (select 1 from public.salida s where s.producto_id = p.id)
   and not exists (select 1 from admin.registro_cambios r where r.objeto = 'producto' and r.objeto_id = p.id::text);

-- El historial de cada oferta se borra en cascada.
delete from public.oferta o using producto_a_borrar b where o.producto_id = b.id;
delete from public.producto p using producto_a_borrar b where p.id = b.id;

drop index public.oferta_producto_borrado_tmp;
