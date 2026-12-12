-- El precio de relleno cuenta como agotado (validar() en packages/dominio).
--
-- Qué fallaba: marcar_agotadas reactiva la oferta y conserva su último precio. Las ofertas que se guardaron con el
-- relleno (99999) antes de que hubiera regla, ya desactivadas, volverían a la web como "Agotado" a $99.999.
--
-- Qué cambia: marcar_agotadas (migración 1200) no toca las ofertas guardadas a 99999 o más.

create or replace function ingesta.marcar_agotadas(p_corrida_id bigint, p_skus jsonb) returns int
language plpgsql set search_path = '' as $$
declare
  v_tienda    text;
  v_marcadas  int;
  v_productos uuid[];
  v_leidas    int := jsonb_array_length(p_skus);
begin
  select tienda_id into v_tienda from ingesta.corrida where id = p_corrida_id and estado = 'en_curso';
  if v_tienda is null then raise exception 'La corrida % no existe o no está en curso', p_corrida_id; end if;

  -- La huella cambia para que la siguiente lectura con precio cuente como actualizada.
  with m as (
    update public.oferta
       set disponible = false, activa = true, precio_pendiente = null, visto_ultima_vez = now(),
           huella = 'agotada'
     where tienda_id = v_tienda
       and sku_tienda in (select jsonb_array_elements_text(p_skus))
       and precio < 99999
    returning producto_id)
  select count(*), array_agg(distinct producto_id) into v_marcadas, v_productos from m;

  if v_marcadas > 0 then perform public.recalcular_productos(v_productos); end if;

  update ingesta.corrida
     set agotadas = agotadas + v_leidas, leidas = leidas + v_leidas, validas = validas + v_leidas
   where id = p_corrida_id;
  return v_marcadas;
end $$;
