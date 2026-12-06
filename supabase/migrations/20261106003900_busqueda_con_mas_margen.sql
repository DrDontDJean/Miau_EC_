-- Más tiempo para buscar_catalogo cuando la base está "fría".
--
-- Qué fallaba (12 de diciembre de 2026, producción): la primera visita a una categoría o búsqueda que la base no tenía
-- en memoria lee del disco del plan gratuito más de lo que entra en los 3 s del rol anon. La visita terminaba en
-- "La búsqueda no respondió" y solo cargaba al recargar una o dos veces.
--
-- Qué cambia: esta función, y ninguna otra, puede tardar hasta 15 s. PostgREST aplica el statement_timeout de la función
-- por encima del del rol ("hoisted function settings"). No acelera la consulta: la deja terminar.
-- Cuidado: un "create or replace function public.buscar_catalogo" posterior borra este ajuste; hay que repetirlo.
set local lock_timeout = '5s';

alter function public.buscar_catalogo(text, text, int, int, boolean, boolean, text, text, jsonb, numeric, numeric)
  set statement_timeout = '15s';

notify pgrst, 'reload schema';
