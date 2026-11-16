import { describe, expect, it } from 'vitest';
import { ofertaMasBarata, precioTitular } from '../src/lib/ofertas';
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
