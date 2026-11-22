import { describe, expect, it, vi } from 'vitest';

const getUser = vi.fn();
vi.mock('../src/lib/supabase-servidor', () => ({
  clienteServidor: async () => ({ auth: { getUser } }),
}));
vi.mock('next/navigation', () => ({
  redirect: (ruta: string) => { throw new Error(`REDIRECT:${ruta}`); },
}));

const { usuarioActual, exigirSesion } = await import('../src/lib/cuenta');

describe('usuarioActual', () => {
  it('devuelve null si no hay sesión', async () => {
    getUser.mockResolvedValueOnce({ data: { user: null } });
    expect(await usuarioActual()).toBeNull();
  });

  it('devuelve id y correo si hay sesión', async () => {
    getUser.mockResolvedValueOnce({ data: { user: { id: 'u1', email: 'ana@ejemplo.ec' } } });
    expect(await usuarioActual()).toEqual({ id: 'u1', correo: 'ana@ejemplo.ec' });
  });
});

describe('exigirSesion', () => {
  it('redirige a /cuenta/ingresar si no hay sesión', async () => {
    getUser.mockResolvedValueOnce({ data: { user: null } });
    await expect(exigirSesion()).rejects.toThrow('REDIRECT:/cuenta/ingresar');
  });

  it('devuelve el usuario si hay sesión', async () => {
    getUser.mockResolvedValueOnce({ data: { user: { id: 'u1', email: 'ana@ejemplo.ec' } } });
    expect(await exigirSesion()).toEqual({ id: 'u1', correo: 'ana@ejemplo.ec' });
  });
});
