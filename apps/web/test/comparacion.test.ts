import { describe, expect, it } from 'vitest';
import { filasDeCaracteristicas } from '../src/lib/comparacion';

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
