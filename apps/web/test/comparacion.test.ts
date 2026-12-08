import { describe, expect, it } from 'vitest';
import type { Oferta } from '../src/lib/catalogo';
import { filasDeCaracteristicas, filasPorTienda, veredicto } from '../src/lib/comparacion';

describe('filasDeCaracteristicas', () => {
  it('pone los nombres de la categoría y un guion donde no hay dato', () => {
    const filas = filasDeCaracteristicas(['a', 'b'], [
      { id: 'a', categoria: 'televisores', atributos: { pulgadas: ['50-a-55'], resolucion: ['4k'], marca: ['lg'] } },
      { id: 'b', categoria: 'televisores', atributos: { pulgadas: ['70-o-mas'], resolucion: ['no-indicado'] } },
    ]);
    expect(filas).toEqual([
      { clave: 'pulgadas', nombre: 'Pulgadas', valores: ['50" a 55"', '70" o más'] },
      { clave: 'resolucion', nombre: 'Resolución', valores: ['4K', '—'] },
    ]);
  });

  it('un producto sin categoría no aporta filas', () => {
    expect(filasDeCaracteristicas(['a'], [{ id: 'a', categoria: null, atributos: {} }])).toEqual([]);
  });
});

describe('filasPorTienda', () => {
  const o = (id: number, tienda: string, precio: number, extra: Partial<Oferta> = {}): Oferta => ({
    id, tiendaId: tienda.toLowerCase(), tienda, titulo: 'x', precio, precioLista: null, disponible: true,
    vistoUltimaVez: '2026-12-12T12:00:00Z', ir: `/ir/${id}`, ...extra,
  });

  it('una fila por tienda, primero las que venden más de los comparados', () => {
    const filas = filasPorTienda([[o(1, 'Kywi', 10), o(2, 'Artefacta', 12)], [o(3, 'Kywi', 20)]]);
    expect(filas.map(f => [f.nombre, f.ofertas.map(x => x?.id ?? null)])).toEqual([['Kywi', [1, 3]], ['Artefacta', [2, null]]]);
  });

  it('si una tienda tiene varias, gana la vigente y disponible más barata; si solo hay viejas, se muestra la vieja', () => {
    const [f] = filasPorTienda([
      [o(1, 'Kywi', 5, { vigente: false }), o(2, 'Kywi', 8, { disponible: false }), o(3, 'Kywi', 9)],
      [o(4, 'Kywi', 7, { vigente: false })],
    ]);
    expect(f!.ofertas.map(x => x?.id)).toEqual([3, 4]);
  });
});

describe('veredicto', () => {
  it('declara el más barato y cuánto ahorra frente al siguiente', () => {
    expect(veredicto([379.9, 45.13, null], ['televisores', 'televisores', 'televisores']))
      .toEqual({ tipo: 'mas_barato', columna: 1, ahorro: 334.77 });
  });

  it('no compara precios de productos de distinto tipo, ni afirma nada si no sabe el tipo', () => {
    expect(veredicto([12, 2000], ['televisores', 'laptops'])).toEqual({ tipo: 'distintos' });
    expect(veredicto([12, 2000], ['televisores', null])).toBeNull();
    expect(veredicto([12, 2000], [null, null])).toBeNull();
  });

  it('sin dos precios distintos no hay ganador', () => {
    expect(veredicto([10, 10], ['laptops', 'laptops'])).toBeNull();
    expect(veredicto([10, null], ['laptops', 'laptops'])).toBeNull();
  });
});
