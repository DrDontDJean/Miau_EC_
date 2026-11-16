-- Plan de corrida: tiendas con fallas persistentes se pausan solas y las ofertas que nadie volvió a ver dejan de contar.
--
-- Qué fallaba:
-- 1) Una tienda que responde 403 (Artefacta, desde el 22 nov) o que cambió su formato (Fybeca, desde el 13 nov) seguía
--    corriendo cada día. Nadie la pausaba y sus ofertas seguían a la vista.
-- 2) Las ofertas solo se desactivan tras una corrida 'ok'. Una tienda que nunca termina deja sus ofertas vivas para
--    siempre, con precios de hace semanas en precio_desde.
--
-- Qué cambia:
-- 1) ingesta.parametro: los umbrales de operación viven en los datos, no en el código.
-- 2) ingesta.corrida.falla_persistente: la corrida falló por un bloqueo (401/403) o por un cambio de formato. Lo
--    decide el worker (FallaPersistente en packages/ingesta/src/falla.ts). cerrar_corrida pausa la tienda cuando sus
--    últimas 'corridas_para_pausar' corridas tuvieron falla persistente, con el motivo y una incidencia.
-- 3) public.tienda.ultima_lectura_ok: última corrida que leyó la tienda sin falla persistente ('ok' o 'parcial', por
--    ejemplo cortada por el presupuesto de tiempo). Es la fecha que ve el comprador.
-- 4) Oferta vigente: vista en los últimos 'dias_oferta_vigente' días o, solo en tiendas sitemap, de una tienda con una
--    lectura correcta en ese plazo: esas fuentes no visitan cada oferta todos los días y retiran las ofertas por el
--    sitemap. Una tienda de API que se corta a diario no salva así lo que no volvió a ver. Solo las vigentes cuentan
--    para precio_desde y num_tiendas; la web marca las demás como "sin actualizar".
-- 5) ingesta.caducar_ofertas(): la corrida diaria la llama al terminar y repasa todos los productos por lotes. Solo
--    escribe (y bloquea) los que cambian. cerrar_corrida no recalcula nada de esto: una tienda puede tener miles de
--    productos y una sola consulta no puede pasar del límite de tiempo de Supabase.

-- Si una corrida tiene tomadas tienda o corrida, la migración no espera en cola bloqueando a la web: falla y se reintenta.
set lock_timeout = '5s';

-- ── 1. Parámetros ──────────────────────────────────────────────────────────────────────────────────────────────
create table ingesta.parametro (
  clave       text primary key,
  valor       int not null check (valor > 0),
  descripcion text not null
);
insert into ingesta.parametro (clave, valor, descripcion) values
  ('dias_oferta_vigente', 7,
   'Días sin ver una oferta (y sin lectura correcta de su tienda) antes de dejar de contarla y marcarla sin actualizar'),
  ('corridas_para_pausar', 3,
   'Corridas seguidas con falla persistente (bloqueo 401/403 o cambio de formato) que pausan la tienda');

create function ingesta.valor_parametro(p_clave text) returns int
language sql stable set search_path = '' as $$
  select valor from ingesta.parametro where clave = p_clave
$$;

-- ── 2. Falla persistente y lectura correcta ────────────────────────────────────────────────────────────────────
alter table ingesta.corrida add column falla_persistente boolean not null default false;
alter table public.tienda add column ultima_lectura_ok timestamptz;

-- Historia: las corridas anteriores no traían la marca. Se reconoce por el texto que dejaba el worker de entonces.
update ingesta.corrida set falla_persistente = true
 where (estado = 'fallida' and error ~ '^HTTP 40[13] ')
    or (estado = 'parcial' and error like '%puede haber cambiado su formato%')
    or (estado = 'fallida' and error like 'Forma inesperada%')
    or (estado = 'fallida' and error ~ '^Magento \(.*\) (rechazó la consulta|respondió sin datos)')
    or (estado = 'fallida' and (error like 'Unexpected token%' or error like '%is not valid JSON%'));

update public.tienda t set ultima_lectura_ok = l.terminada_en
  from (select tienda_id, max(terminada_en) as terminada_en
          from ingesta.corrida
         where estado in ('ok', 'parcial') and not falla_persistente
         group by tienda_id) l
 where l.tienda_id = t.id;

insert into calidad.regla (id, dimension, severidad, descripcion) values
  ('tienda_pausada', 'frescura', 'advertencia', 'La tienda se pausó sola tras varias corridas seguidas con falla persistente')
on conflict (id) do nothing;

-- ── 3. Oferta vigente ──────────────────────────────────────────────────────────────────────────────────────────
-- Una sola definición; la usan resumen_ofertas (y con ella recalcular_productos y caducar_ofertas) y la ficha pública.
create function ingesta.oferta_vigente(
  p_visto timestamptz, p_sitemap boolean, p_lectura_ok timestamptz, p_limite timestamptz)
returns boolean language sql immutable set search_path = '' as $$
  select p_visto > p_limite or (p_sitemap and coalesce(p_lectura_ok > p_limite, false))
$$;

-- Sin el parámetro, el límite sería null, ninguna oferta contaría y todo el catálogo quedaría oculto: mejor fallar.
create function ingesta.limite_vigencia() returns timestamptz
language plpgsql stable set search_path = '' as $$
declare v_dias int := ingesta.valor_parametro('dias_oferta_vigente');
begin
  if v_dias is null then raise exception 'Falta el parámetro dias_oferta_vigente en ingesta.parametro'; end if;
  return now() - make_interval(days => v_dias);
end $$;

-- precio_desde y num_tiendas que le corresponden a cada producto: ofertas activas y vigentes de tiendas activas.
-- Solo lee; recalcular_productos escribe y caducar_ofertas compara.
create function ingesta.resumen_ofertas(p_ids uuid[])
returns table (id uuid, desde numeric, tiendas int)
language sql stable set search_path = '' as $$
  select x.id,
         min(o.precio) filter (where o.disponible),
         count(distinct o.tienda_id)::int
    from unnest(p_ids) as x(id)
    left join (public.oferta o join public.tienda t on t.id = o.tienda_id and t.estado = 'activa')
      on o.producto_id = x.id and o.activa
     and ingesta.oferta_vigente(o.visto_ultima_vez, t.plataforma = 'sitemap', t.ultima_lectura_ok, ingesta.limite_vigencia())
   group by x.id
$$;

-- Igual que la migración 2800, contando solo las ofertas vigentes.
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
end $$;

-- Repasa todos los productos por lotes de p_lote, ordenados por id (p_despues: el último id del lote anterior). Cada
-- lote lee sus ofertas por el índice de producto y solo recalcula (bloquea y escribe) los productos cuyo resumen
-- cambió: ofertas que dejaron de contar, tiendas pausadas o que volvieron. El costo no crece con el tiempo que lleve
-- pausada una tienda. La corrida diaria la llama en bucle al terminar (vigencia.ts).
create function ingesta.caducar_ofertas(p_despues uuid default null, p_lote int default 1000)
returns table (revisados int, cambiados int, ultimo uuid)
language plpgsql set search_path = '' as $$
declare
  v_ids      uuid[];
  v_cambian  uuid[];
begin
  select array_agg(p.id order by p.id) into v_ids
    from (select id from public.producto
           where p_despues is null or id > p_despues
           order by id limit p_lote) p;
  if v_ids is null then
    return query select 0, 0, null::uuid;
    return;
  end if;
  select array_agg(s.id order by s.id) into v_cambian
    from ingesta.resumen_ofertas(v_ids) s join public.producto p on p.id = s.id
   where p.precio_desde is distinct from s.desde or p.num_tiendas is distinct from s.tiendas;
  if v_cambian is not null then perform public.recalcular_productos(v_cambian); end if;
  return query select cardinality(v_ids), coalesce(cardinality(v_cambian), 0), v_ids[cardinality(v_ids)];
end $$;

-- El trigger de la migración 1100 recalculaba en la misma sentencia todos los productos de una tienda que cambiaba de
-- estado. Con la pausa automática eso ocurre dentro de cerrar_corrida: miles de productos en una consulta, más allá del
-- límite de tiempo, y la corrida quedaba en curso sin pausar. Ahora lo hace caducar_ofertas por lotes al terminar la
-- corrida. Un cambio manual de estado se refleja en precio_desde con la corrida siguiente; la ficha y la búsqueda ya
-- ocultan las ofertas de tiendas no activas desde el momento del cambio.
drop trigger tienda_estado_recalcular on public.tienda;
drop function public.recalcular_por_tienda();

-- ── 4. cerrar_corrida con falla persistente ────────────────────────────────────────────────────────────────────
-- Cambia de firma: se borra y se recrea. No tenía permisos propios (solo la usa el dueño, el worker).
drop function ingesta.cerrar_corrida(bigint, ingesta.estado_corrida, text);

create function ingesta.cerrar_corrida(
  p_corrida_id bigint, p_estado ingesta.estado_corrida, p_error text default null, p_falla_persistente boolean default false)
returns ingesta.corrida
language plpgsql set search_path = '' as $$
declare
  c         ingesta.corrida;
  anterior  ingesta.corrida;
  v_plat    public.plataforma_tienda;
  v_desact  int := 0;
  v_ids     uuid[];
  v_umbral  int;
  v_malas   int;
  v_caida   boolean := false;
begin
  select * into c from ingesta.corrida where id = p_corrida_id and estado = 'en_curso' for update;
  if c.id is null then raise exception 'La corrida % no está en curso', p_corrida_id; end if;
  select plataforma into v_plat from public.tienda where id = c.tienda_id;
  -- Una corrida sin permiso no falla: la tienda prohíbe leerla y eso ya tiene su propio estado.
  p_falla_persistente := coalesce(p_falla_persistente, false) and p_estado in ('fallida', 'parcial');

  select * into anterior from ingesta.corrida
   where tienda_id = c.tienda_id and estado = 'ok' and id < c.id
   order by id desc limit 1;

  if v_plat = 'sitemap' then
    -- No se visita todo cada día: las ofertas se retiran por el sitemap, no por no verlas.
    v_desact := c.desactivadas;
  else
    if p_estado = 'ok' and anterior.id is not null and c.validas < anterior.validas * 0.5 then
      p_estado := 'parcial';
      v_caida := true;
      insert into calidad.incidencia (corrida_id, regla_id, tienda_id, detalle)
      values (c.id, 'caida_de_volumen', c.tienda_id,
              jsonb_build_object('validas', c.validas, 'anterior', anterior.validas));
    end if;

    if p_estado = 'ok' and anterior.id is not null then
      with d as (
        update public.oferta set activa = false
         where tienda_id = c.tienda_id and activa and visto_ultima_vez < anterior.iniciada_en
        returning producto_id)
      select count(*), array_agg(distinct producto_id) into v_desact, v_ids from d;
      if v_desact > 0 then perform public.recalcular_productos(v_ids); end if;
    end if;
  end if;

  update ingesta.corrida
     set estado = p_estado, terminada_en = now(), error = p_error, desactivadas = v_desact,
         falla_persistente = p_falla_persistente
   where id = c.id
  returning * into c;

  if p_estado = 'ok' then
    update public.tienda set ultima_corrida_ok = now() where id = c.tienda_id;
  elsif p_estado = 'sin_permiso' then
    update public.tienda set estado = 'sin_permiso', motivo_estado = p_error where id = c.tienda_id;
  end if;
  -- Lectura correcta (la fecha que ve el comprador). En tiendas sitemap, además, sus ofertas no visitadas vuelven a
  -- contar en cuanto corra caducar_ofertas. No es una lectura correcta una caída de volumen ni una 'parcial' que no
  -- cargó ninguna oferta (por ejemplo, cortada por tiempo mientras leía los sitemaps).
  if (p_estado = 'ok' or (p_estado = 'parcial' and c.validas > 0)) and not p_falla_persistente and not v_caida then
    update public.tienda set ultima_lectura_ok = now() where id = c.tienda_id;
  end if;
  -- Leyó el catálogo: el robots.txt ya lo permite.
  if p_estado in ('ok', 'parcial') then
    update public.tienda set estado = 'activa', motivo_estado = null
     where id = c.tienda_id and estado = 'sin_permiso';
  end if;

  -- Fallas persistentes seguidas: la tienda se pausa sola. Volver a activarla es decisión humana.
  if p_falla_persistente then
    v_umbral := ingesta.valor_parametro('corridas_para_pausar');
    -- Sin el parámetro, la pausa automática dejaría de funcionar sin avisar.
    if v_umbral is null then raise exception 'Falta el parámetro corridas_para_pausar en ingesta.parametro'; end if;
    select count(*) filter (where falla_persistente) into v_malas
      from (select falla_persistente from ingesta.corrida
             where tienda_id = c.tienda_id and estado not in ('en_curso', 'sin_permiso')
             order by id desc limit v_umbral) u;
    if v_malas >= v_umbral then
      update public.tienda
         set estado = 'pausada',
             motivo_estado = left(format('Pausada sola: %s corridas seguidas con falla persistente. Último error: %s',
                                         v_umbral, coalesce(p_error, 'sin detalle')), 500)
       where id = c.tienda_id and estado = 'activa';
      -- Sus ofertas dejan de contar cuando corra caducar_ofertas, por lotes: aquí podrían ser miles de productos.
      if found then
        insert into calidad.incidencia (corrida_id, regla_id, tienda_id, detalle)
        values (c.id, 'tienda_pausada', c.tienda_id, jsonb_build_object('corridas', v_umbral, 'ultimo_error', p_error));
      end if;
    end if;
  end if;
  return c;
end $$;
