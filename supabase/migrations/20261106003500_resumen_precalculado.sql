-- admin.resumen() tardaba 12 s en producción y "authenticated" corta a los 8 s: los dos conteos pesados (ofertas por
-- tienda e incidencias de 7 días) pasan a vistas materializadas que refresca analitica.refrescar().

create materialized view analitica.ofertas_tienda as
select tienda_id, count(*)::int as ofertas, count(distinct producto_id)::int as productos
  from public.oferta where activa group by tienda_id;
create unique index ofertas_tienda_uk on analitica.ofertas_tienda (tienda_id);

create materialized view analitica.incidencias_semana as
select regla_id, count(*)::int as n
  from calidad.incidencia where creado_en >= now() - interval '7 days' group by regla_id;
create unique index incidencias_semana_uk on analitica.incidencias_semana (regla_id);

create or replace function analitica.refrescar() returns void
language plpgsql set search_path = '' as $$
begin
  refresh materialized view concurrently analitica.precio_semanal;
  refresh materialized view concurrently analitica.salida_diaria;
  refresh materialized view concurrently analitica.competitividad_tienda;
  refresh materialized view concurrently analitica.ofertas_tienda;
  refresh materialized view concurrently analitica.incidencias_semana;
end $$;

create or replace function admin.resumen() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform admin._exigir_admin();
  return jsonb_build_object(
    'generado_en', now(),
    'usuarios', (select count(*) from public.perfil),
    'por_tienda', (select coalesce(jsonb_agg(x order by x.ofertas desc, x.tienda_id), '[]') from (
        select t.id as tienda_id, t.nombre, t.estado::text as estado,
               coalesce(o.ofertas, 0) as ofertas, coalesce(o.productos, 0) as productos
          from public.tienda t left join analitica.ofertas_tienda o on o.tienda_id = t.id) x),
    'salidas_por_dia', (select coalesce(jsonb_agg(s order by s.fecha desc, s.tienda_id), '[]') from (
        select fecha, tienda_id, sum(salidas)::int as salidas from analitica.salida_diaria
         where fecha >= current_date - 30 group by fecha, tienda_id) s),
    'busquedas_por_dia', (select coalesce(jsonb_agg(b order by b.fecha desc), '[]') from (
        select creado_en::date as fecha, count(*)::int as busquedas from public.busqueda
         where creado_en >= current_date - 30 group by creado_en::date) b),
    'competitividad', (select coalesce(jsonb_agg(c order by c.tienda_id), '[]') from analitica.competitividad_tienda c),
    'ultimas_corridas', (select coalesce(jsonb_agg(c order by c.tienda_id), '[]') from (
        select distinct on (tienda_id) tienda_id, id, estado::text as estado, iniciada_en, terminada_en,
               extract(epoch from terminada_en - iniciada_en)::int as duracion_s, leidas, validas, en_cuarentena, error
          from ingesta.corrida order by tienda_id, iniciada_en desc) c),
    'incidencias', (select coalesce(jsonb_agg(i order by i.n desc), '[]') from analitica.incidencias_semana i));
end $$;
