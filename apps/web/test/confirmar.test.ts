import type { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const auth = { verifyOtp: vi.fn(), exchangeCodeForSession: vi.fn() };
vi.mock('@/lib/supabase-servidor', () => ({ clienteServidor: async () => ({ auth }) }));
vi.mock('next/navigation', () => ({
  redirect: (destino: string) => {
    throw new Error(destino);
  },
}));

const { GET } = await import('../src/app/auth/confirm/route');

/** Adónde redirige el enlace de un correo con esos parámetros. */
function destino(parametros: string) {
  return GET({ url: `https://sitio.test/auth/confirm?${parametros}` } as NextRequest).then(
    () => '',
    (e: Error) => e.message,
  );
}

beforeEach(() => {
  auth.verifyOtp.mockReset().mockResolvedValue({ error: null });
  auth.exchangeCodeForSession.mockReset().mockResolvedValue({ error: null });
});

describe('enlaces de los correos de la cuenta', () => {
  it('abre la sesión con el enlace de la plantilla por defecto de Supabase (code)', async () => {
    expect(await destino('next=/cuenta/nueva-clave&code=abc')).toBe('/cuenta/nueva-clave');
    expect(auth.exchangeCodeForSession).toHaveBeenCalledWith('abc');
  });

  it('en otro navegador, al confirmar la cuenta avisa que ya puede ingresar', async () => {
    auth.exchangeCodeForSession.mockResolvedValue({ error: new Error('sin verificador') });
    expect(await destino('next=/cuenta&code=abc')).toBe('/cuenta/ingresar?aviso=confirmado');
  });

  it('en otro navegador, al cambiar la contraseña pide usar el mismo', async () => {
    auth.exchangeCodeForSession.mockResolvedValue({ error: new Error('sin verificador') });
    expect(await destino('next=/cuenta/nueva-clave&code=abc')).toBe('/cuenta/ingresar?aviso=mismo-navegador');
  });

  it('sigue aceptando el enlace con token_hash', async () => {
    expect(await destino('next=/cuenta&token_hash=h&type=signup')).toBe('/cuenta');
  });

  it('un enlace vencido llega sin code ni token y se avisa', async () => {
    expect(await destino('next=/cuenta&error=access_denied&error_code=otp_expired')).toBe(
      '/cuenta/ingresar?error=enlace-invalido',
    );
  });

  it('no redirige fuera del sitio', async () => {
    expect(await destino('next=//malo.test&code=abc')).toBe('/cuenta');
  });
});
