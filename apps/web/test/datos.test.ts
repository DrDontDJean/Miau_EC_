import { describe, expect, it, vi } from 'vitest';

const rpc = vi.fn();
vi.mock('../src/lib/supabase', () => ({
  clienteSupabase: () => ({ rpc }),
}));

const { registrarBusqueda } = await import('../src/lib/datos');

describe('registrarBusqueda (decisión 8.3)', () => {
  it('llama a registrar_busqueda con el texto y el total de resultados', async () => {
    rpc.mockResolvedValueOnce({ error: null });
    await registrarBusqueda('televisor samsung', 7);
    expect(rpc).toHaveBeenCalledWith('registrar_busqueda', { p_texto: 'televisor samsung', p_resultados: 7 });
  });

  it('un error de la base no rompe la llamada (es un registro, no algo que el visitante deba ver)', async () => {
    rpc.mockResolvedValueOnce({ error: { message: 'permission denied' } });
    await expect(registrarBusqueda('x', 0)).resolves.toBeUndefined();
  });
});
