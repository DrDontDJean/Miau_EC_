import { describe, expect, it } from 'vitest';
import { alternar, leerIds, rutaComparar } from '../src/lib/comparar';

const id = (n: number) => `00000000-0000-0000-0000-00000000000${n}`;

describe('comparar', () => {
  it('lee ids válidos, sin repetir y como mucho tres', () => {
    expect(leerIds(`${id(1)},basura,${id(1)},${id(2)},${id(3)},${id(4)}`)).toEqual([id(1), id(2), id(3)]);
    expect(leerIds([id(1), id(2)])).toEqual([id(1), id(2)]);
    expect(leerIds(null)).toEqual([]);
  });

  it('agrega y quita, sin pasar de tres', () => {
    expect(alternar([], id(1))).toEqual([id(1)]);
    expect(alternar([id(1), id(2)], id(1))).toEqual([id(2)]);
    expect(alternar([id(1), id(2), id(3)], id(4))).toEqual([id(1), id(2), id(3)]);
  });

  it('arma la ruta', () => {
    expect(rutaComparar([id(1), id(2)])).toBe(`/comparar?p=${id(1)},${id(2)}`);
  });
});
