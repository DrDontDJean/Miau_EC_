import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Pestanas } from '../src/components/buscador';

const ruta = vi.hoisted(() => ({ pathname: '/', segmento: null as string | null }));
vi.mock('next/navigation', () => ({
  usePathname: () => ruta.pathname,
  useSelectedLayoutSegment: () => ruta.segmento,
  useRouter: () => ({}),
  useSearchParams: () => new URLSearchParams(),
}));

function pintar(pathname: string, segmento: string | null) {
  Object.assign(ruta, { pathname, segmento });
  return renderToStaticMarkup(createElement(Pestanas));
}

describe('pestañas de categorías en la cabecera', () => {
  // Al regenerar la portada, Vercel le pasa al servidor la ruta «/index» y el navegador ve «/»: si cada uno pinta
  // algo distinto, React falla al hidratar (error #418).
  it('no salen en la portada, sea cual sea la ruta que vea el servidor', () => {
    expect(pintar('/', null)).toBe('');
    expect(pintar('/index', null)).toBe('');
  });

  it.each([['/buscar', 'buscar'], ['/categoria/laptops', 'categoria'], ['/admin/tiendas', 'admin']])('no salen en %s', (pathname, segmento) => {
    expect(pintar(pathname, segmento)).toBe('');
  });

  it('salen en las demás páginas', () => {
    expect(pintar('/tiendas', 'tiendas')).toContain('href="/categoria/laptops"');
  });
});
