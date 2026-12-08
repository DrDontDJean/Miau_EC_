// Lo que arma la página de comparar: precios por tienda, veredicto y filas de características.
import type { AtributosProducto, Oferta } from './catalogo';
import { categoria } from './categorias';
import { ofertaMasBarata } from './ofertas';

export type FilaCaracteristica = { clave: string; nombre: string; valores: string[] };

/** Una fila por característica que tenga al menos un producto; "—" donde no se conoce. La marca va aparte. */
export function filasDeCaracteristicas(ids: string[], datos: AtributosProducto[]): FilaCaracteristica[] {
  const porId = new Map(datos.map(d => [d.id, d]));
  const filas = new Map<string, FilaCaracteristica>();
  ids.forEach((id, columna) => {
    const d = porId.get(id);
    const cat = d?.categoria ? categoria(d.categoria) : null;
    for (const a of cat?.atributos ?? []) {
      if (a.clave === 'marca') continue;
      const valores = (d!.atributos[a.clave] ?? []).filter(v => v !== 'no-indicado');
      if (!valores.length) continue;
      const fila = filas.get(a.clave) ?? { clave: a.clave, nombre: a.nombre, valores: ids.map(() => '—') };
      fila.valores[columna] = valores.map(v => a.etiqueta(v)).join(', ');
      filas.set(a.clave, fila);
    }
  });
  return [...filas.values()];
}

export type FilaTienda = { id: string; nombre: string; ofertas: (Oferta | null)[] };

/**
 * Una fila por tienda, con la oferta que tiene de cada producto (la mejor, si tiene varias) o null. Primero las tiendas
 * que venden más de los productos comparados.
 */
export function filasPorTienda(productos: Oferta[][]): FilaTienda[] {
  const nombres = new Map(productos.flat().map(o => [o.tiendaId, o.tienda]));
  const filas = [...nombres].map(([id, nombre]) => ({
    id, nombre,
    ofertas: productos.map(ofertas => {
      const suyas = ofertas.filter(o => o.tiendaId === id);
      return ofertaMasBarata(suyas) ?? [...suyas].sort((a, b) => a.precio - b.precio)[0] ?? null;
    }),
  }));
  const cuantos = (f: FilaTienda) => f.ofertas.filter(Boolean).length;
  return filas.sort((a, b) => cuantos(b) - cuantos(a) || a.nombre.localeCompare(b.nombre, 'es'));
}

export type Veredicto = { tipo: 'mas_barato'; columna: number; ahorro: number } | { tipo: 'distintos' } | null;

/**
 * El más barato solo se declara entre productos de la misma categoría: comparar el precio de un cable con el de una
 * refrigeradora no ayuda a decidir. Si de alguno no se sabe la categoría, no se afirma nada.
 */
export function veredicto(precios: (number | null)[], categorias: (string | null)[]): Veredicto {
  if (new Set(categorias.filter(Boolean)).size > 1) return { tipo: 'distintos' };
  if (categorias.some(c => !c)) return null;
  const orden = precios.flatMap((p, columna) => (p === null ? [] : [{ p, columna }])).sort((a, b) => a.p - b.p);
  const [primero, segundo] = orden;
  if (!primero || !segundo || primero.p === segundo.p) return null;
  return { tipo: 'mas_barato', columna: primero.columna, ahorro: Math.round((segundo.p - primero.p) * 100) / 100 };
}
