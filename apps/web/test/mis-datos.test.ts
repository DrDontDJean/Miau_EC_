import { describe, expect, it, vi } from 'vitest';

const getUser = vi.fn();
const rpc = vi.fn(async () => ({
  data: [{ producto_id: 'p1', titulo: 'Televisor', marca: 'LG', imagen_url: null, precio_desde: 10, num_tiendas: 1, precio_al_guardar: '12.5', guardado_en: '2026-12-01T00:00:00Z' }],
  error: null,
}));
vi.mock('@/lib/supabase-servidor', () => ({ clienteServidor: async () => ({ auth: { getUser }, rpc }) }));
vi.mock('next/navigation', () => ({
  redirect: (destino: string) => {
    throw new Error(`REDIRECT:${destino}`);
  },
}));

const { GET } = await import('../src/app/cuenta/mis-datos/route');

describe('descargar mis datos', () => {
  it('sin sesión no entrega nada', async () => {
    getUser.mockResolvedValueOnce({ data: { user: null } });
    await expect(GET()).rejects.toThrow('REDIRECT:/cuenta/ingresar');
  });

  it('entrega un archivo privado con lo que la cuenta guarda, sin identificadores internos', async () => {
    getUser.mockResolvedValueOnce({ data: { user: { id: 'u1', email: 'ana@ejemplo.ec', user_metadata: { nombre: 'Ana' }, created_at: '2026-12-12T00:00:00Z' } } });
    const respuesta = await GET();
    expect(respuesta.headers.get('cache-control')).toBe('private, no-store');
    expect(respuesta.headers.get('content-disposition')).toContain('attachment');
    const texto = await respuesta.text();
    expect(JSON.parse(texto)).toMatchObject({ correo: 'ana@ejemplo.ec', nombre: 'Ana', listaDeDeseos: [{ producto: 'Televisor', precioAlGuardar: 12.5 }] });
    expect(texto).not.toContain('u1');
  });
});
