-- Comparar productos: la categoría y los atributos (pulgadas, capacidad, memoria…) de hasta tres productos visibles.
-- ficha_producto no los trae y la web no lee tablas (ADR 0011).
set local lock_timeout = '5s';

create function public.atributos_productos(p_ids uuid[])
returns table (id uuid, categoria text, atributos jsonb)
language sql stable security definer set search_path = '' as $$
  select p.id, c.slug, coalesce(p.atributos, '{}'::jsonb)
    from public.producto p left join public.categoria c on c.id = p.categoria_id
   where p.id = any (p_ids[1:3]) and p.num_tiendas > 0
$$;

revoke all on function public.atributos_productos(uuid[]) from public;
grant execute on function public.atributos_productos(uuid[]) to anon, authenticated;
