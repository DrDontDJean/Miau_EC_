-- Registrar búsquedas para el panel (fase 2 de cuentas, decisión del equipo, sección 8.3).
--
-- Igual que public.salida: anónimo (un código de sesión que cambia cada día, nunca la IP), sin políticas de RLS
-- (nadie lo lee ni lo escribe directamente, solo con registrar_busqueda()), y se borra solo a los 90 días.
create table public.busqueda (
  id         bigint generated always as identity primary key,
  texto      text not null,
  resultados int not null,
  sesion     text,
  creado_en  timestamptz not null default now()
);
alter table public.busqueda enable row level security;
revoke all on public.busqueda from public, anon, authenticated;

create function public.registrar_busqueda(p_texto text, p_resultados int, p_sesion text default null)
returns void
language sql volatile security definer set search_path = '' as $$
  insert into public.busqueda (texto, resultados, sesion) values (left(trim(p_texto), 120), greatest(p_resultados, 0), left(p_sesion, 64))
$$;
revoke all on function public.registrar_busqueda(text, int, text) from public;
grant execute on function public.registrar_busqueda(text, int, text) to anon, authenticated;

do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('purgar-busquedas', '31 3 * * *', $sql$delete from public.busqueda where creado_en < now() - interval '90 days'$sql$);
  end if;
end $$;

-- admin.resumen(): se agrega búsquedas por día (mismos 30 días que salidas_por_dia); misma firma, mismos permisos.
create or replace function admin.resumen() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform admin._exigir_admin();
  return jsonb_build_object(
    'generado_en', now(),
    'usuarios', (select count(*) from public.perfil),
    'por_tienda', (select coalesce(jsonb_agg(x order by x.ofertas desc, x.tienda_id), '[]') from (
        select t.id as tienda_id, t.nombre, t.estado::text as estado,
               count(o.tienda_id)::int as ofertas, count(distinct o.producto_id)::int as productos
          from public.tienda t left join public.oferta o on o.tienda_id = t.id and o.activa
         group by t.id) x),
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
    'incidencias', (select coalesce(jsonb_agg(i order by i.n desc), '[]') from (
        select regla_id, count(*)::int as n from calidad.incidencia
         where creado_en >= now() - interval '7 days' group by regla_id) i));
end $$;
