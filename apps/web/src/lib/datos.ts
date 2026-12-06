// Lecturas con caché (Cache Components). Los precios cambian como mucho una vez al día (una corrida),
// así que unos minutos de caché no esconden nada y ahorran consultas a Supabase.
import { cacheLife } from 'next/cache';
// Perfil 'catalogo' (next.config.ts): se revalida cada minuto y la entrada dura una semana sin visitas. Con el perfil
// 'minutes' vencía a la hora y, en Vercel, una página sin visitas volvía a mostrar lo del build (fecha congelada).
import { crearCatalogo, type Ficha, type ProductoResumen, type Sugerencia, type AtributosProducto, type Orden, type OpcionesBusqueda, type ResultadoBusqueda, type Tienda } from './catalogo';
import { clienteSupabase } from './supabase';

// Los argumentos son parte de la clave de la caché: cada página y cada combinación de filtros tiene la suya.
// Una sola llamada a la base trae la página, el total y los conteos del lateral (migración 2300).
export async function buscarCacheado(q: string, orden: Orden, opciones: OpcionesBusqueda = {}): Promise<ResultadoBusqueda> {
  'use cache';
  cacheLife('catalogo');
  return crearCatalogo(clienteSupabase()).buscar(q, orden, opciones);
}

export async function sugerenciasCacheadas(q: string): Promise<Sugerencia[]> {
  'use cache';
  cacheLife('catalogo');
  return crearCatalogo(clienteSupabase()).sugerir(q);
}

/** Solo se pide cuando una búsqueda no tiene resultados. */
export async function quizasCacheado(q: string): Promise<string[]> {
  'use cache';
  cacheLife('catalogo');
  return crearCatalogo(clienteSupabase()).quizasBuscaba(q);
}

/** Decisión del equipo (8.3): registra una búsqueda para el panel. Sin 'use cache': debe correr una vez por
 *  búsqueda real, nunca servirse desde una entrada de caché compartida. Se llama con after(), fuera del render,
 *  así nunca retrasa la respuesta ni rompe la página si falla. */
export async function registrarBusqueda(texto: string, resultados: number): Promise<void> {
  const { error } = await clienteSupabase().rpc('registrar_busqueda', { p_texto: texto, p_resultados: resultados });
  if (error) console.error('No se pudo registrar la búsqueda:', error.message);
}

export type { Tienda, ProductoResumen, Periodo } from './catalogo';

export async function tiendasActivas(): Promise<Tienda[]> {
  'use cache';
  cacheLife('catalogo');
  return crearCatalogo(clienteSupabase()).tiendas();
}

/** Productos presentes en más tiendas: portada y rutas que se prerenderizan. */
export async function productosDestacados(limite = 8): Promise<ProductoResumen[]> {
  'use cache';
  cacheLife('catalogo');
  return crearCatalogo(clienteSupabase()).destacados(limite);
}

export async function atributosCacheados(ids: string[]): Promise<AtributosProducto[]> {
  'use cache';
  cacheLife('catalogo');
  return crearCatalogo(clienteSupabase()).atributos(ids);
}

/** generadaEn: hora en que se armó la entrada de la caché; es el "ahora" de los textos "hace N días" de la ficha. */
export type FichaProducto = Ficha & { generadaEn: number };

export async function fichaProducto(id: string): Promise<FichaProducto | null> {
  'use cache';
  cacheLife('catalogo');
  const ficha = await crearCatalogo(clienteSupabase()).ficha(id);
  return ficha && { ...ficha, generadaEn: Date.now() };
}
