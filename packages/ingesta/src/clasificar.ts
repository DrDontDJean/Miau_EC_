// Clasificación del catálogo: categoría y atributos de cada producto (dominio: categoriaDe y atributosDe).
//
// Se calcula aquí, en TypeScript y con las reglas medidas contra el conjunto dorado, y se guarda con
// ingesta.aplicar_clasificacion (migración 2500). Clasifica los productos con atributos en null: los nuevos de cada
// corrida y, la primera vez, todo el catálogo. Para volver a clasificar con reglas nuevas basta una migración que
// ponga atributos en null.
import { atributosDe, categoriaDe, type SlugCategoria } from '@comparador/dominio';
import type { Ejecutar } from './almacen/postgres.ts';

export type ResumenClasificacion = { revisados: number; conCategoria: number; actualizados: number };

export async function clasificarPendientes(ejecutar: Ejecutar, { lote = 5000, maximo = 500_000 } = {}): Promise<ResumenClasificacion> {
  const r: ResumenClasificacion = { revisados: 0, conCategoria: 0, actualizados: 0 };
  while (r.revisados < maximo) {
    const filas = await ejecutar(
      `select p.id::text as id, p.titulo, case when p.categoria_manual then c.slug end as manual
         from public.producto p left join public.categoria c on c.id = p.categoria_id
        where p.atributos is null order by p.id limit $1`, [lote]) as { id: string; titulo: string; manual: string | null }[];
    if (!filas.length) break;
    // Un título que rompa las reglas deja ese producto sin categoría ({}), sin detener la clasificación del resto.
    let fallidos = 0;
    const cambios = filas.map(f => {
      try {
        // Una categoría corregida a mano en el panel (migración 3200) manda sobre la calculada.
        const categoria = (f.manual as SlugCategoria | null) ?? categoriaDe({ titulo: f.titulo });
        return { id: f.id, categoria, atributos: categoria ? atributosDe(categoria, f.titulo) : {} };
      } catch {
        fallidos++;
        return { id: f.id, categoria: null, atributos: {} };
      }
    });
    if (fallidos) console.error(`Clasificación: ${fallidos} producto(s) no se pudieron clasificar y quedan sin categoría`);
    // Como texto JSON: un arreglo de JavaScript, postgres.js lo enviaría como arreglo de Postgres.
    const [fila] = await ejecutar('select ingesta.aplicar_clasificacion($1::text::jsonb) as n', [JSON.stringify(cambios)]);
    r.revisados += filas.length;
    r.conCategoria += cambios.filter(c => c.categoria).length;
    r.actualizados += Number(fila?.n ?? 0);
    if (filas.length < lote) break;
  }
  return r;
}
