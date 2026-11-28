import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ redirect: (ruta: string) => { throw new Error(`REDIRECT:${ruta}`); } }));

const getUser = vi.fn();
const rpc = vi.fn();
vi.mock('../src/lib/supabase-servidor', () => ({
  clienteServidor: async () => ({ auth: { getUser }, rpc, schema: () => ({ rpc }) }),
}));

const { sesionAdminActual, exigirAdmin } = await import('../src/lib/admin-sesion');

describe('sesionAdminActual', () => {
  it('con sesión de Supabase y es_admin() true, es administrador', async () => {
    getUser.mockResolvedValueOnce({ data: { user: { id: 'u1', email: 'ana@ejemplo.ec' } } });
    rpc.mockResolvedValueOnce({ data: true, error: null });
    expect(await sesionAdminActual()).toEqual({ correo: 'ana@ejemplo.ec' });
  });

  it('con sesión de Supabase pero sin el rol, no es administrador', async () => {
    getUser.mockResolvedValueOnce({ data: { user: { id: 'u1', email: 'ana@ejemplo.ec' } } });
    rpc.mockResolvedValueOnce({ data: false, error: null });
    expect(await sesionAdminActual()).toBeNull();
  });

  it('sin sesión, no es administrador (y no llama a es_admin)', async () => {
    getUser.mockResolvedValueOnce({ data: { user: null } });
    expect(await sesionAdminActual()).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe('exigirAdmin', () => {
  it('redirige a /admin si no hay acceso', async () => {
    getUser.mockResolvedValueOnce({ data: { user: null } });
    await expect(exigirAdmin()).rejects.toThrow('REDIRECT:/admin');
  });

  it('devuelve la sesión si hay acceso', async () => {
    getUser.mockResolvedValueOnce({ data: { user: { id: 'u1', email: 'ana@ejemplo.ec' } } });
    rpc.mockResolvedValueOnce({ data: true, error: null });
    expect(await exigirAdmin()).toEqual({ correo: 'ana@ejemplo.ec' });
  });
});
