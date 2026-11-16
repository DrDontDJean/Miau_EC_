import { describe, expect, it } from 'vitest';
import type { ResumenCorrida } from '../src/almacen/postgres.ts';
import { correrPlan, duracion, lineaResumen, ordenDeTiendas, type TiendaPlan } from '../src/plan.ts';
import { tienda } from './apoyo.ts';

const t = (id: string, ultima_lectura_ok: string | null): TiendaPlan => ({ ...tienda({ id }), ultima_lectura_ok });
const resumen = (tienda_id: string, extra: Partial<ResumenCorrida> = {}): ResumenCorrida => ({
  corrida_id: 1, tienda_id, estado: 'ok', leidas: 10, validas: 9, en_cuarentena: 1, nuevas: 2, actualizadas: 3,
  sin_cambios: 4, desactivadas: 0, error: null, agotadas: 0, ...extra,
});

describe('orden de las tiendas', () => {
  it('primero las que nunca se leyeron, luego la lectura correcta más vieja; empate por id', () => {
    const orden = ordenDeTiendas([
      t('kywi', '2026-12-11T10:00:00Z'), t('fybeca', '2026-11-13T10:00:00Z'), t('nueva', null),
      t('artefacta', '2026-11-22T10:00:00Z'), t('boyaca', '2026-11-22T10:00:00Z'),
    ]).map(x => x.id);
    expect(orden).toEqual(['nueva', 'fybeca', 'artefacta', 'boyaca', 'kywi']);
  });
});

describe('correrPlan', () => {
  it('todas las tiendas reciben el mismo fin, calculado desde el arranque y el presupuesto', async () => {
    let reloj = 1_000;
    const fines: [string, number | undefined][] = [];
    await correrPlan([t('a', null), t('b', null)], {
      presupuestoMs: 60_000, ahora: () => reloj,
      correr: async (x, fin) => { fines.push([x.id, fin]); reloj += 5; return resumen(x.id); },
    });
    expect(fines).toEqual([['a', 61_000], ['b', 61_000]]);
  });

  it('una tienda que llega a su turno sin tiempo no se abre', async () => {
    let reloj = 0;
    const corridas: string[] = [];
    const r = await correrPlan([t('a', null), t('b', '2026-12-01T00:00:00Z')], {
      presupuestoMs: 100, concurrencia: 1, ahora: () => reloj,
      correr: async (x) => { corridas.push(x.id); reloj += 150; return resumen(x.id); },
    });
    expect(corridas).toEqual(['a']);
    expect(r[1]).toEqual({ tienda: 'b', ms: 0, error: 'no alcanzó a empezar: se acabó el tiempo de la corrida' });
  });

  it('sin presupuesto no hay fin', async () => {
    const r = await correrPlan([t('a', null)], { correr: async (_x, fin) => resumen('a', { error: String(fin) }) });
    expect(r[0]!.resumen?.error).toBe('undefined');
  });

  it('una tienda lenta no retrasa a las demás: corren a la vez y cada una mide su duración', async () => {
    let reloj = 0;
    const esperas: Record<string, () => void> = {};
    const plan = correrPlan([t('lenta', null), t('rapida', null)], {
      ahora: () => reloj,
      correr: (x) => new Promise<ResumenCorrida>(ok => { esperas[x.id] = () => ok(resumen(x.id)); }),
    });
    await Promise.resolve();
    reloj = 2_000; esperas.rapida!(); await new Promise(r => setTimeout(r, 0));
    reloj = 90_000; esperas.lenta!();
    const r = await plan;
    expect(r.map(x => [x.tienda, x.ms])).toEqual([['lenta', 90_000], ['rapida', 2_000]]);
  });

  it('con concurrencia limitada arranca en el orden del plan y nunca pasa del límite', async () => {
    let enCurso = 0, maximo = 0;
    const arranques: string[] = [];
    await correrPlan([t('c', '2026-12-10T00:00:00Z'), t('a', null), t('b', '2026-12-01T00:00:00Z')], {
      concurrencia: 2,
      correr: async (x) => {
        arranques.push(x.id); maximo = Math.max(maximo, ++enCurso);
        await new Promise(r => setTimeout(r, 5));
        enCurso--;
        return resumen(x.id);
      },
    });
    expect(arranques).toEqual(['a', 'b', 'c']);
    expect(maximo).toBe(2);
  });

  it('avisa de cada tienda en cuanto termina, en el orden en que terminan', async () => {
    const vistas: string[] = [];
    await correrPlan([t('lenta', null), t('rapida', null)], {
      correr: async (x) => { await new Promise(r => setTimeout(r, x.id === 'lenta' ? 20 : 1)); return resumen(x.id); },
      alTerminar: r => vistas.push(r.tienda),
    });
    expect(vistas).toEqual(['rapida', 'lenta']);
  });

  it('si una tienda revienta fuera de su corrida, las demás siguen y queda el error', async () => {
    const r = await correrPlan([t('a', null), t('b', null)], {
      correr: async (x) => { if (x.id === 'a') throw new Error('se cayó la conexión'); return resumen(x.id); },
    });
    expect(r.map(x => [x.tienda, x.resumen?.estado ?? null, x.error ?? null]))
      .toEqual([['a', null, 'se cayó la conexión'], ['b', 'ok', null]]);
  });
});

describe('resumen impreso', () => {
  it('la duración se lee en minutos y segundos', () => {
    expect(duracion(4_200)).toBe('4 s');
    expect(duracion(754_000)).toBe('12 min 34 s');
    expect(duracion(3_600_000)).toBe('60 min 0 s');
  });

  it('cada línea dice estado, conteos, duración y el error si lo hubo', () => {
    expect(lineaResumen({ tienda: 'kywi', ms: 754_000, resumen: resumen('kywi') }))
      .toBe('  kywi: ok · 12 min 34 s · 9/10 válidas · 2 nuevas · 3 actualizadas · 0 agotadas · 1 en cuarentena · 0 desactivadas');
    expect(lineaResumen({ tienda: 'artefacta', ms: 2_000, resumen: resumen('artefacta', { estado: 'fallida', error: 'HTTP 403' }) }))
      .toContain('artefacta: fallida · 2 s · ');
    expect(lineaResumen({ tienda: 'a', ms: 1_000, error: 'se cayó la conexión' })).toBe('  a: sin cerrar · 1 s · se cayó la conexión');
  });
});
