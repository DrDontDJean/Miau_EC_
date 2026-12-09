import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../src/app/globals.css', import.meta.url), 'utf8');
/** Las declaraciones del bloque que abre ese selector. */
const declaraciones = (selector: string) => {
  const desde = css.indexOf(`${selector} {`);
  expect(desde).toBeGreaterThan(-1);
  return css.slice(desde, css.indexOf('}', desde)).match(/(--[\w-]+|color-scheme):[^;]+;/g);
};

describe('tema oscuro', () => {
  it('el elegido a mano usa los mismos colores que el del aparato', () => {
    expect(declaraciones(':root[data-tema="oscuro"]')).toEqual(declaraciones(':root:not([data-tema="claro"])'));
  });
});
