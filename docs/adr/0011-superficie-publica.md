# 0011. La web lee por funciones, no por tablas

## Context

La migración 0400 daba a `anon` y `authenticated` `select` sobre tienda, categoria, producto, oferta y precio_historial. La clave publicable viaja en el sitio, así que cualquiera podía leer por la API REST todas las columnas: la URL directa de cada oferta (sin pasar por `/ir` ni registrar la salida), la huella, el precio pendiente, el método de emparejamiento y la configuración de lectura de cada tienda (plataforma, ritmo, sitemap, patrón). Las cuentas de usuario que vienen heredarían lo mismo.

## Decision

- La web solo llama funciones `security definer` que devuelven lo que muestra. A las que ya existían (búsqueda, sugerencias, "quizás buscaba", `registrar_salida`) se suman `tiendas_publicas`, `productos_destacados` y `ficha_producto` (migración 3000). `apps/web/src/lib/catalogo.ts` es la única puerta.
- La migración 3100 retira el `select` de las tablas. Las políticas de RLS se quedan como segunda barrera.
- Dos pasos: 3000 y la web que la usa primero; 3100 después, cuando la web nueva ya esté en producción.

## Consequences

- Cambiar lo que ve el público exige una migración, y su prueba en `packages/base-prueba/test/esquema/seguridad.test.ts` (las columnas de la ficha se comprueban una a una).
- `ficha_producto` calcula la vigencia de cada oferta, así que `public.vigente` (columna calculada de la 2900) ya no hace falta y no se crea.
- Un cliente externo que leyera tablas con la clave publicable deja de funcionar. No hay ninguno conocido.
