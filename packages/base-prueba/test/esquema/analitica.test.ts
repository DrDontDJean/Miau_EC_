// Analítica (ROLAP): vistas materializadas de competitividad, precio semanal, salidas y resumen de calidad.
import { beforeAll, describe, expect, it } from 'vitest';
import { crearBase, type Base } from '../../src/index.ts';
import { escenarioBase } from './escenario.ts';

describe('analítica', () => {
  let base: Base;
  beforeAll(async () => {
    base = await crearBase();
    await escenarioBase(base);
    const ofertaId = (await base.uno<{ id: string }>(`select id from public.oferta where tienda_id = 'novicompu' and sku_tienda = 'A1'`))!.id;
    await base.como('anon', () => base.q(`select public.registrar_salida($1, 2, 'sesion-hash')`, [ofertaId]));
    await base.db.exec(`select analitica.refrescar()`);
  });

  it('competitividad_tienda: las dos tiendas que comparten productos', async () => {
    const comp = await base.q<{ tienda_id: string; productos_compartidos: number }>(
      `select tienda_id, productos_compartidos, veces_mas_barata, pct_mas_barata from analitica.competitividad_tienda order by 1`);
    expect(comp.map(c => c.tienda_id)).toEqual(['comandato', 'novicompu']);
  });

  it('precio_semanal tiene al menos una semana', async () => {
    expect((await base.q(`select semana, tienda_id, ofertas, precio_mediano from analitica.precio_semanal`)).length).toBeGreaterThanOrEqual(1);
  });

  it('salida_diaria cuenta la salida registrada', async () => {
    const sd = await base.q<{ salidas: number | string }>(`select fecha, tienda_id, salidas from analitica.salida_diaria`);
    expect(sd).toHaveLength(1);
    expect(Number(sd[0]!.salidas)).toBe(1);
  });

  it('calidad.resumen_corrida resume cada corrida con sus incidencias', async () => {
    const r = await base.q<{ estado: string; incidencias: unknown }>(
      `select corrida_id, tienda_id, estado, leidas, validas, en_cuarentena, desactivadas, incidencias from calidad.resumen_corrida order by corrida_id`);
    expect(r).toHaveLength(4);
    expect(r.every(x => x.estado === 'ok')).toBe(true);
  });
});
