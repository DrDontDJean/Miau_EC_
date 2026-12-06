import { describe, expect, it } from 'vitest';
import { ofertaMasBarata, precioTitular, senalDePrecio } from '../src/lib/ofertas';
import type { Oferta } from '../src/lib/catalogo';

const o = (id: number, precio: number, extra: Partial<Oferta> = {}): Oferta => ({
  id, tiendaId: `t${id}`, tienda: `Tienda ${id}`, titulo: 'x', precio, precioLista: null, disponible: true,
  vistoUltimaVez: '2026-12-11T00:00:00Z', ir: `/ir/${id}`, ...extra,
});

describe('ofertaMasBarata', () => {
  it('una oferta sin actualizar no puede ser el mejor precio, aunque sea la más barata', () => {
    expect(ofertaMasBarata([o(1, 500, { vigente: false }), o(2, 650), o(3, 699)])?.id).toBe(2);
  });

  it('sin el dato de vigencia (búsqueda), todas cuentan', () => {
    expect(ofertaMasBarata([o(1, 500), o(2, 650)])?.id).toBe(1);
  });

  it('la disponible más barata va antes que una agotada más barata', () => {
    expect(ofertaMasBarata([o(1, 400, { disponible: false }), o(2, 650)])?.id).toBe(2);
  });
});

describe('precioTitular', () => {
  // El titular de la ficha sale de las mismas ofertas que la insignia «Mejor precio», no de precio_desde, que se
  // recalcula una vez al día: una oferta puede dejar de estar vigente entre una corrida y la siguiente.
  it('es el de la oferta más barata vigente y con stock', () => {
    expect(precioTitular([o(1, 500, { vigente: false }), o(2, 650)])).toBe(650);
  });

  it('sin ofertas vigentes con stock no hay precio que mostrar', () => {
    expect(precioTitular([o(1, 500, { vigente: false }), o(2, 400, { disponible: false })])).toBeNull();
    expect(precioTitular([])).toBeNull();
  });
});

describe('senalDePrecio', () => {
  const ahora = Date.parse('2026-12-12T12:00:00Z');
  const hace = (dias: number) => new Date(ahora - dias * 86_400_000).toISOString();
  const tramo = (oferta_id: number, precio: number, de: number, a: number | null = null) =>
    ({ oferta_id, precio, valido_desde: hace(de), valido_hasta: a === null ? null : hace(a) });

  it('es el más bajo solo si antes estuvo más caro', () => {
    expect(senalDePrecio([tramo(1, 100, 60, 5), tramo(1, 80, 5)], 80, ahora)).toEqual({ tipo: 'minimo', dias: 30, minimo: 80 });
  });

  it('una tienda más cara no convierte un precio fijo en rebaja', () => {
    expect(senalDePrecio([tramo(1, 80, 60), tramo(2, 120, 60, 10), tramo(2, 110, 10)], 80, ahora)?.tipo).toBe('sin_cambios');
  });

  it('avisa cuando en el plazo estuvo más barato', () => {
    expect(senalDePrecio([tramo(1, 70, 60, 10), tramo(1, 90, 10)], 90, ahora)).toEqual({ tipo: 'por_encima', dias: 30, minimo: 70 });
  });

  it('un precio de antes del plazo no cuenta', () => {
    expect(senalDePrecio([tramo(1, 50, 90, 40), tramo(1, 90, 40, 3), tramo(1, 85, 3)], 85, ahora)?.tipo).toBe('minimo');
  });

  it('con poco historial dice los días que hay, y con menos de 7 no dice nada', () => {
    expect(senalDePrecio([tramo(1, 100, 12, 2), tramo(1, 90, 2)], 90, ahora)?.dias).toBe(12);
    expect(senalDePrecio([tramo(1, 100, 6)], 100, ahora)).toBeNull();
    expect(senalDePrecio([tramo(1, 100, 60)], null, ahora)).toBeNull();
    expect(senalDePrecio([], 100, ahora)).toBeNull();
  });
});
