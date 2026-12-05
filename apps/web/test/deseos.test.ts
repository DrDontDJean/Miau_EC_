import { describe, expect, it, vi } from 'vitest';
import { cambioDePrecio, esDeseo, guardarDeseo, misDeseos, type ClienteDeseos } from '../src/lib/deseos';
import { rutaInternaSegura } from '../src/lib/rutas';

const cliente = (data: unknown, error: { message: string; code?: string } | null = null): ClienteDeseos =>
  ({ rpc: async () => ({ data, error }) });

describe('lista de deseos', () => {
  it('traduce las filas de la base, con los precios como números', async () => {
    const [d] = await misDeseos(cliente([{ producto_id: 'p1', titulo: 'TV', marca: null, imagen_url: null,
      precio_desde: '40.00', num_tiendas: 2, precio_al_guardar: '45.13', guardado_en: '2026-12-12T20:00:00Z' }]));
    expect(d).toMatchObject({ productoId: 'p1', desde: 40, precioAlGuardar: 45.13, numTiendas: 2 });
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

describe('rutaInternaSegura', () => {
  it('acepta rutas del sitio', () => {
    expect(rutaInternaSegura('/p/abc')).toBe('/p/abc');
    expect(rutaInternaSegura('/buscar?q=tv')).toBe('/buscar?q=tv');
  });

  it.each(['https://otro.com', '//otro.com', '/\\otro.com', '/\t/otro.com', '/..//otro.com', '/.//otro.com', '//[', 'otro', '', null])(
    'rechaza %j', valor => { expect(rutaInternaSegura(valor)).toBe('/cuenta'); });
});
