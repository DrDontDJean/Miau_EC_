// Cada migración se aplica sobre la anterior, en orden, y la semilla se puede recargar.
import { beforeAll, describe, expect, it } from 'vitest';
import { aplicarMigracion, cargarSemilla, crearBase, listaMigraciones, type Base } from '../../src/index.ts';

describe('migraciones y semilla', () => {
  let base: Base;
  beforeAll(async () => { base = await crearBase({ migraciones: false }); });

  it.each(listaMigraciones())('migración %s', async archivo => {
    await aplicarMigracion(base, archivo);
  });

  it('seed.sql', async () => {
    await cargarSemilla(base);
  });

  it('el seed se recarga sin duplicar: 24 activas, 1 sin permiso (Smart Home EC) y 3 pausadas (403)', async () => {
    await cargarSemilla(base);
    const filas = await base.q<{ e: string; n: number }>(`select estado::text e, count(*)::int n from public.tienda group by 1`);
    expect(Object.fromEntries(filas.map(f => [f.e, f.n]))).toEqual({ activa: 24, sin_permiso: 1, pausada: 3 });
  });

  it('las 12 tiendas sitemap tienen un patrón de producto que es una expresión regular válida', async () => {
    const patrones = await base.q<{ id: string; patron_producto: string }>(`select id, patron_producto from public.tienda where plataforma = 'sitemap'`);
    expect(patrones).toHaveLength(12);
    expect(patrones.filter(p => { try { new RegExp(p.patron_producto); return false; } catch { return true; } })).toEqual([]);
  });
});
