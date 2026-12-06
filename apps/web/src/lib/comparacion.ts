// Las filas de características de la tabla de comparación, con los nombres que usan los filtros de cada categoría.
import type { AtributosProducto } from './catalogo';
import { categoria } from './categorias';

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
