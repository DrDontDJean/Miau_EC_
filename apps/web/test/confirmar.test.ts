import type { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const auth = { verifyOtp: vi.fn(), exchangeCodeForSession: vi.fn(), getUser: vi.fn() };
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
  auth.verifyOtp.mockReset().mockResolvedValue({ data: { session: {} }, error: null });
  auth.getUser.mockReset().mockResolvedValue({ data: { user: null } });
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

describe('cambio de correo: Supabase pide confirmar en el actual y en el nuevo', () => {
  it('tras el primer enlace avisa que falta el otro', async () => {
    auth.verifyOtp.mockResolvedValue({ data: { session: null }, error: null });
    expect(await destino('next=/cuenta&token_hash=h&type=email_change')).toBe('/cuenta/ingresar?aviso=correo-falta-otro');
  });

  it('con la sesión abierta, el aviso sale en la cuenta', async () => {
    auth.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    expect(await destino('next=/cuenta&message=Confirmation+link+accepted')).toBe('/cuenta?aviso=correo-falta-otro');
  });
});
