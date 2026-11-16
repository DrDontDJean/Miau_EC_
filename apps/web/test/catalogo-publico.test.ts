// La web lee el catálogo solo por funciones públicas (migración 3000): tiendas, destacados y ficha.
import { describe, expect, it } from 'vitest';
import { crearCatalogo, type ClienteSupabase } from '../src/lib/catalogo';

type Llamada = { fn: string; args?: Record<string, unknown> };
function clienteFalso(respuestas: Record<string, { data: unknown; error?: { message: string } }>) {
  const llamadas: Llamada[] = [];
  const cliente: ClienteSupabase = {
    rpc(fn, args) {
      llamadas.push({ fn, args });
      const r = respuestas[fn] ?? { data: null };
      return Promise.resolve({ data: r.data, error: r.error ?? null });
    },
  };
  return { cliente, llamadas };
}

const ID = '0f8c2a52-1d3e-4a5b-9c6d-7e8f9a0b1c2d';

describe('crearCatalogo · lecturas públicas', () => {
  it('tiendas: llama a tiendas_publicas y devuelve las filas tal cual', async () => {
    const fila = { id: 'pycca', nombre: 'Pycca', origen: 'https://www.pycca.com', por_feed: false, ultima_lectura_ok: '2026-12-11T19:50:00Z' };
    const { cliente, llamadas } = clienteFalso({ tiendas_publicas: { data: [fila] } });
    expect(await crearCatalogo(cliente).tiendas()).toEqual([fila]);
    expect(llamadas).toEqual([{ fn: 'tiendas_publicas', args: undefined }]);
  });

  it('destacados: pasa el límite y convierte precio_desde a número', async () => {
    const { cliente, llamadas } = clienteFalso({ productos_destacados: { data: [
      { id: ID, titulo: 'TV 55"', marca: 'Samsung', imagen_url: null, precio_desde: '451.33', num_tiendas: 3 },
      { id: ID, titulo: 'Sin precio', marca: null, imagen_url: null, precio_desde: null, num_tiendas: 2 },
    ] } });
    const r = await crearCatalogo(cliente).destacados(12);
    expect(llamadas[0]).toEqual({ fn: 'productos_destacados', args: { p_limite: 12 } });
    expect(r.map(p => p.precio_desde)).toEqual([451.33, null]);
  });

  it('ficha: id con forma inválida no llega a la base', async () => {
    const { cliente, llamadas } = clienteFalso({});
    expect(await crearCatalogo(cliente).ficha("1' or '1'='1")).toBeNull();
    expect(llamadas).toHaveLength(0);
  });

  it('ficha: null de la base es "no existe"', async () => {
    const { cliente } = clienteFalso({ ficha_producto: { data: null } });
    expect(await crearCatalogo(cliente).ficha(ID)).toBeNull();
  });

  it('ficha: arma el producto, ordena disponibles primero y por precio, y numera las salidas en ese orden', async () => {
    const oferta = (id: number, precio: string, disponible: boolean, vigente = true) => ({
      id, tienda_id: `t${id}`, tienda: `Tienda ${id}`, titulo: `Oferta ${id}`, precio, precio_lista: null,
      disponible, visto_ultima_vez: '2026-12-11T10:00:00Z', vigente,
    });
    const { cliente, llamadas } = clienteFalso({ ficha_producto: { data: {
      producto: { id: ID, titulo: 'TV 55"', marca: 'Samsung', imagen_url: 'https://x/y.jpg', precio_desde: '400.00', num_tiendas: 3 },
      ofertas: [oferta(1, '500.00', true), oferta(2, '300.00', false), oferta(3, '400.00', true, false)],
      historial: [{ oferta_id: 1, valido_desde: '2026-12-01T00:00:00Z', valido_hasta: null, precio: '500.00' }],
    } } });
    const f = await crearCatalogo(cliente).ficha(ID);
    expect(llamadas[0]).toEqual({ fn: 'ficha_producto', args: { p_id: ID } });
    expect(f?.producto.desde).toBe(400);
    expect(f?.producto.ofertas.map(o => [o.id, o.precio, o.ir, o.vigente])).toEqual([
      [3, 400, '/ir/3?pos=1', false], [1, 500, '/ir/1?pos=2', true], [2, 300, '/ir/2?pos=3', true],
    ]);
    expect(f?.historial).toEqual([{ oferta_id: 1, valido_desde: '2026-12-01T00:00:00Z', valido_hasta: null, precio: 500 }]);
  });

  it('un error de la base no muestra el detalle técnico al comprador', async () => {
    const { cliente } = clienteFalso({ ficha_producto: { data: null, error: { message: 'permission denied for table oferta' } } });
    const e = await crearCatalogo(cliente).ficha(ID).catch((x: Error) => x);
    expect((e as Error).message).toBe('No se pudo leer el producto.');
    expect(((e as Error).cause as Error).message).toContain('permission denied');
  });
});
