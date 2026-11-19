-- Superficie pública, paso B: anon y authenticated dejan de leer tablas.
--
-- Requisito: el paso A (migración 3000) y la web que lo usa ya están en producción. Desde entonces la web solo llama
-- funciones: buscar_catalogo, sugerir_busqueda, quizas_buscaba, registrar_salida, tiendas_publicas,
-- productos_destacados y ficha_producto. Todas son security definer y devuelven solo lo que la web muestra.
--
-- Qué cambia: se retira el `select` que la migración 0400 daba sobre las tablas. Con la clave publicable ya no se
-- pueden leer por REST la URL directa de las ofertas, la huella, el precio pendiente, el método de emparejamiento ni
-- la configuración de lectura de las tiendas. Las políticas de RLS se quedan: si alguien vuelve a dar el permiso por
-- error, siguen limitando lo visible.
set lock_timeout = '5s';

revoke select on public.tienda, public.categoria, public.producto, public.oferta, public.precio_historial
  from anon, authenticated;

-- Funciones que solo servían para leer tablas: sin el permiso de la tabla ya no sirven por la API.
revoke execute on function public.candidatos_busqueda(text) from anon, authenticated;
revoke execute on function public.pide_accesorio(text) from anon, authenticated;
revoke execute on function public.categorias_sugeridas(text) from anon, authenticated;
-- buscar_productos y facetas_busqueda (versiones anteriores de la búsqueda, security definer) siguen concedidas: no
-- exponen columnas internas y las pruebas de búsqueda de validar-esquema las usan.
