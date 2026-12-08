-- Las tiendas sitemap leen cada noche primero las páginas "nunca vistas". Solo quedaba constancia de las que
-- acababan en oferta, así que las agotadas sin precio (Fybeca) o las rechazadas (Coral) se releían todos los días
-- y se comían el presupuesto. Aquí se anota cuándo se visitó cada una.
create table ingesta.pagina_sin_oferta (
  tienda_id text not null references public.tienda(id) on delete cascade,
  url       text not null,
  vista_en  timestamptz not null default now(),
  primary key (tienda_id, url)
);
