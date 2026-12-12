// Una corrida (GLOSSARY): lectura completa del catálogo de una tienda, de principio a fin.
import { validar, type Advertencia, type OfertaValida } from '@comparador/dominio';
import type { Almacen, Lote, ResumenCorrida } from './almacen/postgres.ts';
import { esFallaPersistente } from './falla.ts';
import { permitido } from './robots.ts';
import type { Fuente, TiendaIngesta } from './tipos.ts';

export type DependenciasCorrida = {
  fuente: Fuente;
  almacen: Almacen;
  /** Contenido de /robots.txt del host de lectura de la tienda ('' si no existe). */
  leerRobots: () => Promise<string>;
  /** Para pruebas contra tiendas reales: corta tras N páginas y cierra como 'parcial'. */
  limitePaginas?: number;
  /**
   * Hora (ms) en que se acaba el presupuesto de tiempo de esta tienda. Al pasarla, la corrida carga la página que ya
   * leyó, no pide la siguiente y cierra como 'parcial' sin desactivar nada (la próxima corrida sigue por lo más viejo).
   */
  fin?: number;
  /** Reloj; por defecto Date.now. */
  ahora?: () => number;
};

/** Ruta (con su query string) que la fuente pedirá a la tienda; es la que se comprueba contra robots.txt (ADR 0007). */
export function rutaDeLectura(tienda: TiendaIngesta): string | null {
  switch (tienda.plataforma) {
    case 'vtex': return '/api/catalog_system/pub/products/search?fq=C:/1/&_from=0&_to=49';
    case 'woocommerce': return '/wp-json/wc/store/v1/products?page=1&per_page=100';
    case 'shopify': return '/products.json?limit=250&page=1';
    case 'magento': return '/graphql?query=%7Bproducts%7Btotal_count%7D%7D';
    case 'frecuento': return '/products/?limit=500&page=1';
    case 'sitemap': {
      if (!tienda.url_sitemap) return '/sitemap.xml';
      const u = new URL(tienda.url_sitemap);
      return u.pathname + u.search;
    }
    case 'feed': return null; // el feed existe por acuerdo con la tienda
  }
}

/** Host cuyo robots.txt manda sobre la lectura: el de la API si es distinto del de la tienda. */
export function origenDeRobots(tienda: TiendaIngesta): string {
  return tienda.origen_api ?? tienda.origen;
}

export async function ejecutarCorrida(tienda: TiendaIngesta, deps: DependenciasCorrida): Promise<ResumenCorrida> {
  const ahora = deps.ahora ?? Date.now;
  const corrida = await deps.almacen.abrirCorrida(tienda.id);
  try {
    const ruta = rutaDeLectura(tienda);
    if (ruta && !permitido(await deps.leerRobots(), ruta)) {
      return await deps.almacen.cerrar(corrida, 'sin_permiso', `robots.txt prohíbe ${ruta}`);
    }
    const mejorPrecio = new Map<string, number>(); // SKU → precio cargado en esta corrida
    const agotadas = new Set<string>();            // SKUs leídos como agotados en esta corrida
    let paginas = 0;
    for await (const pagina of deps.fuente.leer()) {
      paginas++;
      const lote: Lote = { validas: [], cuarentena: [], advertencias: [], agotadas: [] };
      const enLote = new Map<string, number>(); // SKU → índice en lote.validas
      const urlsAgotadas: string[] = [];
      for (const cruda of pagina) {
        const r = validar(cruda, tienda);
        if (r.tipo === 'cuarentena') {
          lote.cuarentena.push({ sku_tienda: r.sku_tienda, reglas: r.reglas, payload: cruda });
          continue;
        }
        if (r.tipo === 'agotada') {
          if (cruda.url) urlsAgotadas.push(cruda.url);
          // Si el SKU ya llegó con precio en esta corrida, esa lectura manda.
          if (mejorPrecio.has(r.sku_tienda) || agotadas.has(r.sku_tienda)) continue;
          agotadas.add(r.sku_tienda);
          lote.agotadas.push(r.sku_tienda);
          continue;
        }
        const o: OfertaValida = r.oferta;
        // Una lectura con precio manda sobre una agotada del mismo lote.
        const iAgotada = lote.agotadas.indexOf(o.sku_tienda);
        if (iAgotada >= 0) lote.agotadas.splice(iAgotada, 1);
        const previo = mejorPrecio.get(o.sku_tienda);
        if (previo !== undefined) {
          const dup: Advertencia = { regla_id: 'sku_duplicado', sku_tienda: o.sku_tienda, detalle: { precios: [previo, o.precio] } };
          lote.advertencias.push(dup);
          if (o.precio >= previo) continue; // se conserva el más barato
          const i = enLote.get(o.sku_tienda);
          if (i !== undefined) { lote.validas[i] = o; mejorPrecio.set(o.sku_tienda, o.precio); continue; }
        }
        mejorPrecio.set(o.sku_tienda, o.precio);
        enLote.set(o.sku_tienda, lote.validas.push(o) - 1);
        lote.advertencias.push(...r.advertencias);
      }
      await deps.almacen.cargar(corrida, lote);
      // Fuentes sitemap: una página en cuarentena o agotada puede no dejar oferta; se anota para no releerla primero
      // cada día.
      if (tienda.plataforma === 'sitemap') {
        await deps.almacen.anotarSinOferta(tienda.id, [...lote.cuarentena.flatMap(c => c.payload.url ?? []), ...urlsAgotadas]);
      }
      // Cortar aquí, antes de pedir la página siguiente a la tienda.
      if (deps.limitePaginas !== undefined && paginas >= deps.limitePaginas) {
        return await deps.almacen.cerrar(corrida, 'parcial', `limitada a ${deps.limitePaginas} páginas`);
      }
      if (deps.fin !== undefined && ahora() >= deps.fin) {
        return await deps.almacen.cerrar(corrida, 'parcial', `se acabó el tiempo de la corrida tras ${paginas} páginas`);
      }
    }
    // Fuentes sitemap: lo que salió del sitemap o la tienda retiró se desactiva aquí; el resto no se visita a diario.
    const reconciliacion = deps.fuente.reconciliar?.();
    if (reconciliacion) await deps.almacen.reconciliar(corrida, reconciliacion.vigentes, reconciliacion.retiradas);
    // Una fuente que no pudo cubrir todo el catálogo no debe desactivar lo que no leyó.
    const incompleta = deps.fuente.incompleta?.() ?? null;
    if (incompleta) {
      return await deps.almacen.cerrar(corrida, 'parcial', incompleta.slice(0, 500), deps.fuente.formatoCambiado?.() ?? false);
    }
    return await deps.almacen.cerrar(corrida, 'ok');
  } catch (e) {
    const mensaje = e instanceof Error ? e.message : String(e);
    return await deps.almacen.cerrar(corrida, 'fallida', mensaje.slice(0, 500), esFallaPersistente(e));
  }
}
