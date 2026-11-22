-- Cuentas de usuario y funciones del panel de administración.
--
-- Qué faltaba: la web no tenía cuentas. El único administrador vivía en variables de entorno, con una cookie propia,
-- y el panel no podía cambiar nada sin SQL.
--
-- Qué cambia:
-- 1) public.perfil: una fila por cuenta de Supabase Auth, con su rol ('usuario' o 'admin'). La crea un disparador al
--    registrarse; las cuentas que ya existían reciben la suya aquí. Cada usuario lee solo su perfil y nadie cambia un
--    rol salvo con admin.cambiar_rol. El sitio nunca se queda sin administradores, ni al cambiar un rol ni al borrar
--    una cuenta (disparador en perfil, que también cubre el editor SQL).
-- 2) public.es_admin(): si quien llama (auth.uid()) es administrador.
-- 3) Esquema admin, solo para authenticated. Cada función empieza por admin._exigir_admin(): la clave publicable no
--    basta, hace falta una sesión con rol admin. Los errores propios llevan SQLSTATE DA403 (sin permiso), DA404 (no
--    existe) o DA422 (dato inválido), con un mensaje en usted: la web muestra solo esos y oculta los de Postgres.
-- 4) admin.registro_cambios: quién cambió qué, cuándo, con el valor anterior y el nuevo. Lo escribe cada función del
--    panel; nadie lo lee directamente (solo admin.registro()).
-- 5) Productos ocultos (producto.oculto, motivo_oculto): ingesta.resumen_ofertas, el único lugar que calcula
--    num_tiendas y precio_desde, los trata como sin ofertas vigentes. Todas las lecturas públicas ya filtran
--    num_tiendas > 0, así que salen de la búsqueda, las categorías, las sugerencias, la ficha y los destacados sin
--    copiar la regla en cada una. registrar_salida tampoco redirige a sus ofertas.
-- 6) producto.categoria_manual: una categoría corregida en el panel. ingesta.aplicar_clasificacion la respeta.
-- 7) Índice de ofertas activas por tienda, para que admin.resumen() cuente sin leer toda la tabla.
--
-- La imagen y el título del producto no necesitan protección: cargar_lote solo los escribe al crear el producto.
-- Para llamar a admin.* desde la web, el esquema admin tiene que estar en "Exposed schemas" de la Data API de Supabase.
set local lock_timeout = '5s';

-- 1) Perfiles ─────────────────────────────────────────────────────────────────────────────────────────────────────────
create table public.perfil (
  id        uuid primary key references auth.users (id) on delete cascade,
  rol       text not null default 'usuario' check (rol in ('usuario', 'admin')),
  creado_en timestamptz not null default now()
);
alter table public.perfil enable row level security;
create policy perfil_propio on public.perfil for select to authenticated using (id = (select auth.uid()));
revoke all on public.perfil from public, anon, authenticated;
grant select on public.perfil to authenticated;

create function public.crear_perfil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.perfil (id) values (new.id) on conflict (id) do nothing;
  return new;
end $$;
revoke all on function public.crear_perfil() from public, anon, authenticated;
create trigger crear_perfil after insert on auth.users for each row execute function public.crear_perfil();

insert into public.perfil (id) select id from auth.users on conflict (id) do nothing;

-- Nunca sin administradores. Bloquea las demás filas de administradores para que dos cambios simultáneos no se quiten
-- el rol uno al otro.
create function public.perfil_conserva_admin() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.rol = 'admin' and (tg_op = 'DELETE' or new.rol <> 'admin') then
    perform 1 from public.perfil where rol = 'admin' and id <> old.id for update;
    if not found then
      raise exception 'El sitio no puede quedarse sin administradores: dé el rol a otra cuenta antes.' using errcode = 'DA422';
    end if;
  end if;
  return coalesce(new, old);
end $$;
revoke all on function public.perfil_conserva_admin() from public, anon, authenticated;
create trigger perfil_conserva_admin before update of rol or delete on public.perfil
  for each row execute function public.perfil_conserva_admin();

-- 2) Rol de quien llama ───────────────────────────────────────────────────────────────────────────────────────────────
create function public.es_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.perfil where id = (select auth.uid()) and rol = 'admin')
$$;
revoke all on function public.es_admin() from public, anon;
grant execute on function public.es_admin() to authenticated;

-- 3) Esquema admin y registro de cambios ───────────────────────────────────────────────────────────────────────────────
create schema admin;
revoke all on schema admin from public;
grant usage on schema admin to authenticated;
-- Cada función de admin tiene su revoke/grant explícito. alter default privileges in schema no quita el EXECUTE
-- que Postgres da por defecto a PUBLIC, así que una función nueva sin su revoke quedaría abierta: cuidado.

create table admin.registro_cambios (
  id        bigint generated always as identity primary key,
  quien     uuid not null,            -- sin FK: el registro sobrevive al borrado de la cuenta
  cuando    timestamptz not null default now(),
  objeto    text not null,            -- tienda | fuente | producto | perfil
  objeto_id text not null,
  antes     jsonb,
  despues   jsonb
);
create index registro_cambios_objeto_idx on admin.registro_cambios (objeto, objeto_id, id);
revoke all on admin.registro_cambios from public, anon, authenticated;
alter table admin.registro_cambios enable row level security;

create function admin._exigir_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.es_admin() then
    raise exception 'Esta acción es solo para administradores.' using errcode = 'DA403';
  end if;
end $$;

create function admin._anotar(p_objeto text, p_id text, p_antes jsonb, p_despues jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into admin.registro_cambios (quien, objeto, objeto_id, antes, despues)
  values ((select auth.uid()), p_objeto, p_id, p_antes, p_despues)
$$;

create function admin._mismo_dominio(p_url text, p_origen text) returns boolean
language sql immutable set search_path = '' as $$
  -- Solo https, sin usuario ni puerto: el host es lo que va entre https:// y la primera barra.
  select h = base or right(h, length(base) + 1) = '.' || base
    from (select substring(lower(p_url) from '^https://([a-z0-9.-]+)(/[^[:space:]]*)?$') as h,
                 regexp_replace(substring(lower(p_origen) from '^https://([a-z0-9.-]+)'), '^www\.', '') as base) x
$$;
revoke all on function admin._exigir_admin(), admin._anotar(text, text, jsonb, jsonb), admin._mismo_dominio(text, text)
  from public, anon, authenticated;

-- 4) Productos: ocultos y categoría manual ───────────────────────────────────────────────────────────────────────────
alter table public.producto
  add column oculto           boolean not null default false,
  add column motivo_oculto    text,
  add column categoria_manual boolean not null default false,
  add constraint producto_oculto_con_motivo check (not oculto or motivo_oculto is not null) not valid;
alter table public.producto validate constraint producto_oculto_con_motivo;

create or replace function ingesta.resumen_ofertas(p_ids uuid[])
returns table (id uuid, desde numeric, tiendas int)
language sql stable set search_path = '' as $$
  select x.id,
         min(o.precio) filter (where o.disponible),
         count(distinct o.tienda_id)::int
    from unnest(p_ids) as x(id)
    left join (public.oferta o join public.tienda t on t.id = o.tienda_id and t.estado = 'activa')
      on o.producto_id = x.id and o.activa
     and ingesta.oferta_vigente(o.visto_ultima_vez, t.plataforma = 'sitemap', t.ultima_lectura_ok, ingesta.limite_vigencia())
     and not exists (select 1 from public.producto p where p.id = x.id and p.oculto)
   group by x.id
$$;

create or replace function ingesta.aplicar_clasificacion(p jsonb) returns int
language sql
set search_path = ''
as $$
  with x as (select * from jsonb_to_recordset(p) as x(id uuid, categoria text, atributos jsonb)),
  cambios as (
    update public.producto pr
       set categoria_id = case when pr.categoria_manual then pr.categoria_id else c.id end,
           atributos = coalesce(x.atributos, '{}'::jsonb)
      from x left join public.categoria c on c.slug = x.categoria
     where pr.id = x.id
       and ((not pr.categoria_manual and pr.categoria_id is distinct from c.id)
            or pr.atributos is distinct from coalesce(x.atributos, '{}'::jsonb))
    returning 1)
  select count(*)::int from cambios;
$$;

-- registrar_salida (migración 0800), más: no redirige a la oferta de un producto oculto.
create or replace function public.registrar_salida(
  p_oferta_id bigint, p_posicion int default null, p_sesion text default null, p_es_prueba boolean default false)
returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  o public.oferta;
  t public.tienda;
  v_url text;
begin
  select * into o from public.oferta where id = p_oferta_id and activa;
  if o.id is null then return null; end if;
  if exists (select 1 from public.producto where id = o.producto_id and oculto) then return null; end if;
  select * into t from public.tienda where id = o.tienda_id and estado = 'activa';
  if t.id is null or not (o.url = t.origen or o.url like t.origen || '/%') then return null; end if;

  insert into public.salida (oferta_id, tienda_id, producto_id, precio_mostrado, posicion, sesion, es_prueba)
  values (o.id, o.tienda_id, o.producto_id, o.precio,
          case when p_posicion between 1 and 100 then p_posicion end, left(p_sesion, 64), p_es_prueba);

  v_url := o.url || case when position('?' in o.url) > 0 then '&' else '?' end
           || 'utm_source=decideaqui&utm_medium=cpc'
           || coalesce('&utm_content=pos-' || p_posicion, '');
  return v_url;
end $$;

create index oferta_tienda_activa_idx on public.oferta (tienda_id) include (producto_id) where activa;

-- 5) Lecturas del panel ──────────────────────────────────────────────────────────────────────────────────────────────
create function admin.resumen() returns jsonb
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
    'competitividad', (select coalesce(jsonb_agg(c order by c.tienda_id), '[]') from analitica.competitividad_tienda c),
    'ultimas_corridas', (select coalesce(jsonb_agg(c order by c.tienda_id), '[]') from (
        select distinct on (tienda_id) tienda_id, id, estado::text as estado, iniciada_en, terminada_en,
               extract(epoch from terminada_en - iniciada_en)::int as duracion_s, leidas, validas, en_cuarentena, error
          from ingesta.corrida order by tienda_id, iniciada_en desc) c),
    'incidencias', (select coalesce(jsonb_agg(i order by i.n desc), '[]') from (
        select regla_id, count(*)::int as n from calidad.incidencia
         where creado_en >= now() - interval '7 days' group by regla_id) i));
end $$;

create function admin.tiendas()
returns table (id text, nombre text, estado text, motivo_estado text, plataforma text, origen text, origen_api text,
               url_sitemap text, patron_producto text, peticiones_por_segundo numeric, paginas_por_corrida int,
               ultima_corrida_ok timestamptz, ultima_lectura_ok timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform admin._exigir_admin();
  return query
    select t.id, t.nombre, t.estado::text, t.motivo_estado, t.plataforma::text, t.origen, t.origen_api, t.url_sitemap,
           t.patron_producto, t.peticiones_por_segundo, t.paginas_por_corrida, t.ultima_corrida_ok, t.ultima_lectura_ok
      from public.tienda t order by t.nombre;
end $$;

create function admin.corridas(p_tienda text, p_limite int default 14)
returns table (id bigint, estado text, iniciada_en timestamptz, terminada_en timestamptz, leidas int, validas int,
               en_cuarentena int, desactivadas int, falla_persistente boolean, error text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform admin._exigir_admin();
  return query
    select c.id, c.estado::text, c.iniciada_en, c.terminada_en, c.leidas, c.validas, c.en_cuarentena, c.desactivadas,
           c.falla_persistente, c.error
      from ingesta.corrida c where c.tienda_id = p_tienda
     order by c.iniciada_en desc limit least(greatest(coalesce(p_limite, 14), 1), 50);
end $$;

-- Por id exacto, o por título (sin acentos, con el índice de trigramas de titulo_norm). Incluye los ocultos.
create function admin.buscar_productos(p_texto text, p_limite int default 20)
returns table (id uuid, titulo text, imagen_url text, categoria text, categoria_manual boolean, num_tiendas int,
               precio_desde numeric, oculto boolean, motivo_oculto text, ofertas jsonb)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_id uuid;
  v_patron text := '%' || replace(replace(replace(public.normalizar_texto(left(coalesce(p_texto, ''), 80)),
                     '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  perform admin._exigir_admin();
  if p_texto ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then v_id := p_texto::uuid; end if;
  if v_id is not null then
    return query
      select p.id, p.titulo, p.imagen_url, c.slug, p.categoria_manual, p.num_tiendas::int, p.precio_desde, p.oculto,
             p.motivo_oculto,
             coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'tienda_id', o.tienda_id, 'titulo', o.titulo,
                         'url', o.url, 'precio', o.precio, 'disponible', o.disponible, 'visto_ultima_vez', o.visto_ultima_vez)
                         order by o.precio)
                         from public.oferta o where o.producto_id = p.id and o.activa), '[]')
        from public.producto p left join public.categoria c on c.id = p.categoria_id
       where p.id = v_id;
    return;
  end if;
  if length(trim(coalesce(p_texto, ''))) < 3 then return; end if;
  return query
    select p.id, p.titulo, p.imagen_url, c.slug, p.categoria_manual, p.num_tiendas::int, p.precio_desde, p.oculto,
           p.motivo_oculto,
           coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'tienda_id', o.tienda_id, 'titulo', o.titulo,
                       'url', o.url, 'precio', o.precio, 'disponible', o.disponible, 'visto_ultima_vez', o.visto_ultima_vez)
                       order by o.precio)
                       from public.oferta o where o.producto_id = p.id and o.activa), '[]')
      from public.producto p left join public.categoria c on c.id = p.categoria_id
     where p.titulo_norm like v_patron
     order by p.num_tiendas desc, p.titulo, p.id
     limit least(greatest(coalesce(p_limite, 20), 1), 50);
end $$;

create function admin.usuarios(p_limite int default 100, p_desde int default 0)
returns table (id uuid, email text, creado_en timestamptz, rol text, ultimo_ingreso timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform admin._exigir_admin();
  return query
    select u.id, u.email::text, u.created_at, p.rol, u.last_sign_in_at
      from public.perfil p join auth.users u on u.id = p.id
     order by u.created_at desc, u.id
     limit least(greatest(coalesce(p_limite, 100), 1), 500) offset greatest(coalesce(p_desde, 0), 0);
end $$;

-- Lo más reciente primero; p_antes pagina por id.
create function admin.registro(p_limite int default 100, p_antes bigint default null)
returns table (id bigint, cuando timestamptz, quien uuid, email text, objeto text, objeto_id text, antes jsonb, despues jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform admin._exigir_admin();
  return query
    select r.id, r.cuando, r.quien, u.email::text, r.objeto, r.objeto_id, r.antes, r.despues
      from admin.registro_cambios r left join auth.users u on u.id = r.quien
     where p_antes is null or r.id < p_antes
     order by r.id desc limit least(greatest(coalesce(p_limite, 100), 1), 500);
end $$;

-- 6) Escrituras del panel ────────────────────────────────────────────────────────────────────────────────────────────
create function admin.actualizar_tienda(p_id text, p_nombre text, p_peticiones_por_segundo numeric, p_paginas_por_corrida int)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_antes jsonb;
  v_nombre text := trim(p_nombre);
begin
  perform admin._exigir_admin();
  select jsonb_build_object('nombre', nombre, 'peticiones_por_segundo', peticiones_por_segundo,
                            'paginas_por_corrida', paginas_por_corrida)
    into v_antes from public.tienda where id = p_id for update;
  if v_antes is null then raise exception 'No existe la tienda %.', p_id using errcode = 'DA404'; end if;
  if v_nombre is null or length(v_nombre) not between 2 and 80 then
    raise exception 'El nombre debe tener entre 2 y 80 caracteres.' using errcode = 'DA422';
  end if;
  p_peticiones_por_segundo := round(p_peticiones_por_segundo, 2);
  if p_peticiones_por_segundo is null or p_peticiones_por_segundo <= 0 or p_peticiones_por_segundo > 1 then
    raise exception 'El ritmo debe ser mayor que 0 y de 1 petición por segundo como máximo.' using errcode = 'DA422';
  end if;
  if p_paginas_por_corrida is null or p_paginas_por_corrida not between 1 and 10000 then
    raise exception 'Las páginas por corrida deben estar entre 1 y 10.000.' using errcode = 'DA422';
  end if;
  update public.tienda
     set nombre = v_nombre, peticiones_por_segundo = p_peticiones_por_segundo, paginas_por_corrida = p_paginas_por_corrida
   where id = p_id;
  perform admin._anotar('tienda', p_id, v_antes, jsonb_build_object('nombre', v_nombre,
    'peticiones_por_segundo', p_peticiones_por_segundo, 'paginas_por_corrida', p_paginas_por_corrida));
end $$;

-- Solo activa o pausada. sin_permiso lo pone y lo quita la ingesta según el robots.txt de la tienda: activarla a mano
-- se saltaría esa revisión. Los productos se recalculan en la próxima corrida (ingesta.caducar_ofertas).
create function admin.cambiar_estado_tienda(p_id text, p_estado text, p_motivo text)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  t public.tienda;
  v_motivo text := trim(p_motivo);
begin
  perform admin._exigir_admin();
  if p_estado is null or p_estado not in ('activa', 'pausada') then
    raise exception 'El estado debe ser activa o pausada.' using errcode = 'DA422';
  end if;
  if v_motivo is null or length(v_motivo) not between 3 and 300 then
    raise exception 'Escriba el motivo del cambio (entre 3 y 300 caracteres).' using errcode = 'DA422';
  end if;
  select * into t from public.tienda where id = p_id for update;
  if t.id is null then raise exception 'No existe la tienda %.', p_id using errcode = 'DA404'; end if;
  if t.estado = 'sin_permiso' and p_estado = 'activa' then
    raise exception 'Esta tienda está sin permiso por su robots.txt: vuelve a activa sola cuando la ingesta compruebe que la permite.'
      using errcode = 'DA422';
  end if;
  update public.tienda
     set estado = p_estado::public.estado_tienda, motivo_estado = case when p_estado = 'pausada' then v_motivo end
   where id = p_id;
  perform admin._anotar('tienda', p_id, jsonb_build_object('estado', t.estado, 'motivo_estado', t.motivo_estado),
    jsonb_build_object('estado', p_estado, 'motivo_estado', case when p_estado = 'pausada' then v_motivo end, 'motivo', v_motivo));
end $$;

-- Cómo lee la ingesta a la tienda. Vacío equivale a null. Las URL, https y del mismo dominio que el origen (o un
-- subdominio). El patrón se comprueba con el motor de Postgres; la web lo comprueba además con el de JavaScript, que es
-- el que usa la ingesta (fuentes/sitemap.ts).
create function admin.actualizar_fuente(p_id text, p_origen_api text, p_url_sitemap text, p_patron_producto text)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  t public.tienda;
  v_api text := nullif(trim(p_origen_api), '');
  v_sitemap text := nullif(trim(p_url_sitemap), '');
  v_patron text := nullif(trim(p_patron_producto), '');
begin
  perform admin._exigir_admin();
  select * into t from public.tienda where id = p_id for update;
  if t.id is null then raise exception 'No existe la tienda %.', p_id using errcode = 'DA404'; end if;
  if v_api is not null and (v_api !~ '^https://[a-z0-9.-]+$' or not coalesce(admin._mismo_dominio(v_api, t.origen), false)) then
    raise exception 'La API debe ser https://, solo el dominio y del mismo dominio que la tienda (%).', t.origen using errcode = 'DA422';
  end if;
  if v_sitemap is not null and not coalesce(admin._mismo_dominio(v_sitemap, t.origen), false) then
    raise exception 'El sitemap debe ser https:// y del mismo dominio que la tienda (%).', t.origen using errcode = 'DA422';
  end if;
  if v_patron is null and t.plataforma = 'sitemap' then
    raise exception 'Una tienda que se lee por sitemap necesita el patrón de sus páginas de producto.' using errcode = 'DA422';
  end if;
  if length(v_patron) > 200 then
    raise exception 'El patrón de producto no puede pasar de 200 caracteres.' using errcode = 'DA422';
  end if;
  if v_patron is not null then
    begin
      perform '' ~ v_patron;
    exception when invalid_regular_expression then
      raise exception 'El patrón de producto no es una expresión regular válida.' using errcode = 'DA422';
    end;
  end if;
  update public.tienda set origen_api = v_api, url_sitemap = v_sitemap, patron_producto = v_patron where id = p_id;
  perform admin._anotar('fuente', p_id,
    jsonb_build_object('origen_api', t.origen_api, 'url_sitemap', t.url_sitemap, 'patron_producto', t.patron_producto),
    jsonb_build_object('origen_api', v_api, 'url_sitemap', v_sitemap, 'patron_producto', v_patron));
end $$;

-- Título obligatorio. Imagen y categoría: null deja la actual. Una categoría elegida aquí queda manual. Cambiar el
-- título o la categoría vacía los atributos, que la ingesta vuelve a calcular en su próxima corrida (clasificar.ts).
-- El precio no se edita: viene de la tienda.
create function admin.corregir_producto(p_id uuid, p_titulo text, p_imagen_url text, p_categoria text)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  p public.producto;
  v_cat_antes text;
  v_cat bigint;
  v_titulo text := trim(p_titulo);
  v_imagen text := nullif(trim(p_imagen_url), '');
begin
  perform admin._exigir_admin();
  select * into p from public.producto where id = p_id for update;
  if p.id is null then raise exception 'No existe el producto.' using errcode = 'DA404'; end if;
  if v_titulo is null or length(v_titulo) not between 3 and 300 then
    raise exception 'El título debe tener entre 3 y 300 caracteres.' using errcode = 'DA422';
  end if;
  if v_imagen is not null and v_imagen !~ '^https://[^[:space:]]+$' then
    raise exception 'La imagen debe ser una dirección https://.' using errcode = 'DA422';
  end if;
  select slug into v_cat_antes from public.categoria where id = p.categoria_id;
  if nullif(trim(p_categoria), '') is not null then
    select id into v_cat from public.categoria where slug = trim(p_categoria);
    if v_cat is null then raise exception 'No existe la categoría %.', p_categoria using errcode = 'DA422'; end if;
  end if;
  update public.producto
     set titulo = v_titulo,
         imagen_url = coalesce(v_imagen, imagen_url),
         categoria_id = coalesce(v_cat, categoria_id),
         categoria_manual = categoria_manual or v_cat is not null,
         atributos = case when v_titulo is distinct from p.titulo or (v_cat is not null and v_cat is distinct from p.categoria_id)
                          then null else atributos end
   where id = p_id;
  perform admin._anotar('producto', p_id::text,
    jsonb_build_object('titulo', p.titulo, 'imagen_url', p.imagen_url, 'categoria', v_cat_antes),
    jsonb_build_object('titulo', v_titulo, 'imagen_url', coalesce(v_imagen, p.imagen_url),
                       'categoria', coalesce(nullif(trim(p_categoria), ''), v_cat_antes)));
end $$;

-- Ocultar exige motivo; mostrarlo de nuevo lo borra. Se recalcula en el acto (es un solo producto).
create function admin.ocultar_producto(p_id uuid, p_oculto boolean, p_motivo text)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  p public.producto;
  v_motivo text := nullif(trim(p_motivo), '');
begin
  perform admin._exigir_admin();
  select * into p from public.producto where id = p_id for update;
  if p.id is null then raise exception 'No existe el producto.' using errcode = 'DA404'; end if;
  if p_oculto is null then raise exception 'Indique si el producto se oculta o se muestra.' using errcode = 'DA422'; end if;
  if p_oculto and (v_motivo is null or length(v_motivo) not between 3 and 300) then
    raise exception 'Escriba el motivo para ocultar el producto (entre 3 y 300 caracteres).' using errcode = 'DA422';
  end if;
  update public.producto set oculto = p_oculto, motivo_oculto = case when p_oculto then v_motivo end where id = p_id;
  perform public.recalcular_productos(array[p_id]);
  perform admin._anotar('producto', p_id::text, jsonb_build_object('oculto', p.oculto, 'motivo_oculto', p.motivo_oculto),
    jsonb_build_object('oculto', p_oculto, 'motivo_oculto', case when p_oculto then v_motivo end));
end $$;

-- Nadie cambia su propio rol (así un administrador no se quita el acceso por error); que siempre quede uno lo asegura
-- el disparador perfil_conserva_admin.
create function admin.cambiar_rol(p_usuario uuid, p_rol text)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_antes text;
begin
  perform admin._exigir_admin();
  if p_rol is null or p_rol not in ('usuario', 'admin') then
    raise exception 'El rol debe ser usuario o admin.' using errcode = 'DA422';
  end if;
  if p_usuario = (select auth.uid()) then
    raise exception 'No puede cambiar su propio rol: pídaselo a otro administrador.' using errcode = 'DA422';
  end if;
  select rol into v_antes from public.perfil where id = p_usuario for update;
  if v_antes is null then raise exception 'No existe esa cuenta.' using errcode = 'DA404'; end if;
  update public.perfil set rol = p_rol where id = p_usuario;
  perform admin._anotar('perfil', p_usuario::text, jsonb_build_object('rol', v_antes), jsonb_build_object('rol', p_rol));
end $$;

-- 7) Permisos: execute solo a authenticated; la comprobación del rol va dentro de cada función ─────────────────────────
revoke all on function admin.resumen(), admin.tiendas(), admin.corridas(text, int), admin.buscar_productos(text, int),
  admin.usuarios(int, int), admin.registro(int, bigint), admin.actualizar_tienda(text, text, numeric, int),
  admin.cambiar_estado_tienda(text, text, text), admin.actualizar_fuente(text, text, text, text),
  admin.corregir_producto(uuid, text, text, text), admin.ocultar_producto(uuid, boolean, text), admin.cambiar_rol(uuid, text)
  from public, anon;
grant execute on function admin.resumen(), admin.tiendas(), admin.corridas(text, int), admin.buscar_productos(text, int),
  admin.usuarios(int, int), admin.registro(int, bigint), admin.actualizar_tienda(text, text, numeric, int),
  admin.cambiar_estado_tienda(text, text, text), admin.actualizar_fuente(text, text, text, text),
  admin.corregir_producto(uuid, text, text, text), admin.ocultar_producto(uuid, boolean, text), admin.cambiar_rol(uuid, text)
  to authenticated;
