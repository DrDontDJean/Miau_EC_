-- "sin_emparejar" se anotaba en cada corrida para cada oferta sin EAN ni modelo: 1,8 millones de filas y unos 230 MB
-- de un dato que ya está en public.oferta/producto. Se deja de registrar y se borran las filas.

create or replace function ingesta.registrar_incidencias(p_corrida_id bigint, p_items jsonb) returns void
language sql set search_path = '' as $$
  insert into calidad.incidencia (corrida_id, regla_id, tienda_id, sku_tienda, detalle)
  select p_corrida_id, i->>'regla_id', c.tienda_id, i->>'sku_tienda', i->'detalle'
    from jsonb_array_elements(p_items) i
    join ingesta.corrida c on c.id = p_corrida_id
   where i->>'regla_id' <> 'sin_emparejar';
$$;

-- Vaciar y volver a llenar con lo que se conserva libera el espacio al momento; un delete exigiría VACUUM FULL.
create temp table incidencia_conservada on commit drop as
  select * from calidad.incidencia where regla_id <> 'sin_emparejar';
truncate calidad.incidencia;
insert into calidad.incidencia overriding system value select * from incidencia_conservada;

refresh materialized view analitica.incidencias_semana;
