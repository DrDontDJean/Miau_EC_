-- Tres índices que ocupan unos 20 MB sin aportar (medido en producción el 13 dic 2026; la base pasó el cupo de 500 MB).
-- No se borra ningún dato; cualquiera se puede volver a crear.
--   oferta_producto_idx        repetido: oferta_producto_vigencia_idx cubre la misma columna con el mismo filtro (14,8 MB).
--   precio_historial_rango_idx 0 usos (4,7 MB).
--   producto_atributos_idx     0 usos: los filtros recorren los candidatos, no consultan el índice (0,8 MB).
set lock_timeout = '5s';

drop index if exists public.oferta_producto_idx;
drop index if exists public.precio_historial_rango_idx;
drop index if exists public.producto_atributos_idx;
