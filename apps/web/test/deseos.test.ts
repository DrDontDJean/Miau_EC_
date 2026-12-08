import { describe, expect, it, vi } from 'vitest';
import { cambioDePrecio, esDeseo, gruposDeDeseos, guardarDeseo, misDeseos, type ClienteDeseos, type Deseo } from '../src/lib/deseos';
import { rutaInternaSegura } from '../src/lib/rutas';

const cliente = (data: unknown, error: { message: string; code?: string } | null = null): ClienteDeseos =>
  ({ rpc: async () => ({ data, error }) });

describe('lista de deseos', () => {
  it('traduce las filas de la base, con los precios como números', async () => {
    const [d] = await misDeseos(cliente([{ producto_id: 'p1', titulo: 'TV', marca: null, imagen_url: null,
      precio_desde: '40.00', num_tiendas: 2, precio_al_guardar: '45.13', guardado_en: '2026-12-12T20:00:00Z' }]));
    expect(d).toMatchObject({ productoId: 'p1', desde: 40, precioAlGuardar: 45.13, numTiendas: 2, barata: null });
  });

  it('con oferta disponible, sale a la tienda por /ir', async () => {
    const [d] = await misDeseos(cliente([{ producto_id: 'p1', titulo: 'TV', marca: null, imagen_url: null,
      precio_desde: 40, num_tiendas: 1, precio_al_guardar: null, guardado_en: '2026-12-12T20:00:00Z', oferta_id: 7, tienda: 'Kywi' }]));
    expect(d!.barata).toEqual({ tienda: 'Kywi', ir: '/ir/7' });
  });

  it('muestra los mensajes propios y oculta los de Postgres', async () => {
    await expect(guardarDeseo(cliente(null, { code: 'DA422', message: 'Su lista está llena.' }), 'p1')).rejects.toThrow('Su lista está llena.');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(esDeseo(cliente(null, { code: '42P01', message: 'relation "x" does not exist' }), 'p1')).rejects.toThrow('No se pudo completar la acción.');
  });

  it('calcula cuánto cambió el precio', () => {
    expect(cambioDePrecio({ desde: 40, precioAlGuardar: 45.13 })).toBe(-5.13);
    expect(cambioDePrecio({ desde: 50, precioAlGuardar: 45 })).toBe(5);
    expect(cambioDePrecio({ desde: null, precioAlGuardar: 45 })).toBeNull();
    expect(cambioDePrecio({ desde: 45, precioAlGuardar: null })).toBeNull();
  });
});

describe('gruposDeDeseos', () => {
  const d = (productoId: string, desde: number | null, precioAlGuardar: number | null, numTiendas = 1): Deseo => ({
    productoId, titulo: productoId, marca: null, imagen: null, desde, numTiendas, precioAlGuardar,
    guardadoEn: '2026-12-12T20:00:00Z', barata: null,
  });
  const nombres = (l: Deseo[]) => gruposDeDeseos(l).map(g => [g.nombre, g.deseos.map(x => x.productoId)]);

  it('primero lo que más bajó y al final lo que no se puede comprar', () => {
    expect(nombres([d('igual', 10, 10), d('bajo-poco', 9, 10), d('agotado', null, 10), d('bajo-mucho', 2, 10), d('retirado', 5, 10, 0)]))
      .toEqual([['Bajaron de precio', ['bajo-mucho', 'bajo-poco']], ['Igual o más caros', ['igual']],
        ['No disponibles ahora', ['agotado', 'retirado']]]);
  });

  it('no dice «igual o más caros» de uno que no tenía precio al guardarlo', () => {
    expect(nombres([d('volvio', 10, null)])).toEqual([['Los demás disponibles', ['volvio']]]);
  });
});

describe('rutaInternaSegura', () => {
  it('acepta rutas del sitio', () => {
    expect(rutaInternaSegura('/p/abc')).toBe('/p/abc');
    expect(rutaInternaSegura('/buscar?q=tv')).toBe('/buscar?q=tv');
  });

  it.each(['https://otro.com', '//otro.com', '/\\otro.com', '/\t/otro.com', '/..//otro.com', '/.//otro.com', '//[', 'otro', '', null])(
    'rechaza %j', valor => { expect(rutaInternaSegura(valor)).toBe('/cuenta'); });
});
