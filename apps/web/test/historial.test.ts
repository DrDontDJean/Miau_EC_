import { describe, expect, it } from 'vitest';
import { diaDe, etiquetasSinChoque, msDeDia, precioEn, seriesDeHistorial, vertices } from '../src/lib/historial';

const t = (s: string) => new Date(s).getTime();
const tramo = (oferta_id: number, desde: string, hasta: string | null, precio: number) => ({ oferta_id, valido_desde: desde, valido_hasta: hasta, precio });
const ahora = t('2026-12-13T20:00:00Z');
const ofertas = [{ id: 1, tienda: 'Pycca' }, { id: 2, tienda: 'Orve' }];

describe('días en hora de Ecuador', () => {
  it('la medianoche UTC todavía es el día anterior en Ecuador', () => {
    expect(diaDe(t('2026-12-02T03:00:00Z'))).toBe(diaDe(t('2026-12-01T12:00:00Z')));
    expect(diaDe(msDeDia(20_000))).toBe(20_000);
  });
});

describe('seriesDeHistorial', () => {
  it('deja un punto por cada cambio de precio, no por cada tramo', () => {
    const [s] = seriesDeHistorial([
      tramo(1, '2026-12-01T15:00:00Z', '2026-12-03T15:00:00Z', 30),
      tramo(1, '2026-12-03T15:00:00Z', '2026-12-05T15:00:00Z', 30),
      tramo(1, '2026-12-05T15:00:00Z', null, 32),
    ], ofertas, ahora);
    expect(s!.puntos.map(p => p.precio)).toEqual([30, 32]);
    expect(s!.ultimoDia).toBe(diaDe(ahora));
  });

  it('si cambia dos veces el mismo día queda el último, y si vuelve al anterior no cuenta', () => {
    const [s] = seriesDeHistorial([
      tramo(1, '2026-12-01T15:00:00Z', '2026-12-04T14:00:00Z', 30),
      tramo(1, '2026-12-04T14:00:00Z', '2026-12-04T22:00:00Z', 35),
      tramo(1, '2026-12-04T22:00:00Z', null, 30),
    ], ofertas, ahora);
    expect(s!.puntos.map(p => p.precio)).toEqual([30]);
  });

  it('conserva el orden de las ofertas y omite las que no tienen historial', () => {
    const series = seriesDeHistorial([tramo(2, '2026-12-01T15:00:00Z', null, 5)], ofertas, ahora);
    expect(series.map(s => s.tienda)).toEqual(['Orve']);
  });

  it('con un solo día de historial la línea igual tiene ancho', () => {
    const [s] = seriesDeHistorial([tramo(1, '2026-12-13T15:00:00Z', null, 30)], ofertas, ahora);
    expect(vertices(s!).map(p => p.dia)).toEqual([diaDe(ahora), diaDe(ahora) + 1]);
  });
});

describe('precioEn', () => {
  const [s] = seriesDeHistorial([
    tramo(1, '2026-12-01T15:00:00Z', '2026-12-05T15:00:00Z', 30),
    tramo(1, '2026-12-05T15:00:00Z', '2026-12-10T15:00:00Z', 32),
  ], ofertas, ahora);
  const dia = (d: string) => diaDe(t(`2026-12-${d}T15:00:00Z`));

  it('da el precio que de verdad había ese día, no el de la diagonal', () => {
    expect(precioEn(s!, dia('04'))).toBe(30);
    expect(precioEn(s!, dia('05'))).toBe(32);
  });

  it('no inventa precios antes de la primera lectura ni después de la última', () => {
    expect(precioEn(s!, dia('01') - 1)).toBeNull();
    expect(precioEn(s!, dia('11'))).toBeNull();
  });
});

describe('etiquetasSinChoque', () => {
  it('omite la que pisaría a otra ya puesta, y conserva la primera de la lista', () => {
    const r = etiquetasSinChoque([
      { x: 100, y: 50, texto: '$29,99', abajo: false },
      { x: 104, y: 50, texto: '$26,08', abajo: false },
      { x: 101, y: 50, texto: '$26,09', abajo: false },
      { x: 300, y: 50, texto: '$23,48', abajo: false },
    ], 400);
    // La segunda cabe por debajo del punto; la tercera ya no tiene sitio.
    expect(r.map(e => e.texto)).toEqual(['$29,99', '$26,08', '$23,48']);
  });

  it('cerca del eje pone el precio arriba aunque hubiera bajado', () => {
    const [e] = etiquetasSinChoque([{ x: 100, y: 190, texto: '$23,48', abajo: true }], 400, 200);
    expect(e!.y).toBeLessThan(190);
  });

  it('no deja que una etiqueta se salga del dibujo', () => {
    const [e] = etiquetasSinChoque([{ x: 398, y: 50, texto: '$29,99', abajo: false }], 400);
    expect(e!.x + 21).toBeLessThanOrEqual(400);
  });
});
