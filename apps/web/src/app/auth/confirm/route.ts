import type { EmailOtpType } from '@supabase/supabase-js';
import { redirect } from 'next/navigation';
import type { NextRequest } from 'next/server';
import { clienteServidor } from '@/lib/supabase-servidor';

/**
 * Adónde llegan los enlaces de los correos de Supabase Auth: confirmar el registro y elegir una contraseña
 * nueva. `token_hash` y `type` los pone Supabase; `next` lo pusimos nosotros al pedir el correo.
 */
// Solo rutas internas: sin esto, "next" (que no firmamos) sería una redirección abierta a cualquier sitio.
function rutaInternaSegura(valor: string | null): string {
  if (valor && valor.startsWith('/') && !valor.startsWith('//') && !valor.startsWith('/\\')) return valor;
  return '/cuenta';
}

const TIPOS_OTP: ReadonlySet<EmailOtpType> = new Set(['signup', 'invite', 'magiclink', 'recovery', 'email_change', 'email']);
function tipoOtpValido(valor: string | null): EmailOtpType | null {
  return valor && TIPOS_OTP.has(valor as EmailOtpType) ? (valor as EmailOtpType) : null;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const tokenHash = searchParams.get('token_hash');
  const tipo = tipoOtpValido(searchParams.get('type'));
  const siguiente = rutaInternaSegura(searchParams.get('next'));

  if (tokenHash && tipo) {
    const supabase = await clienteServidor();
    const { error } = await supabase.auth.verifyOtp({ type: tipo, token_hash: tokenHash });
    if (!error) redirect(siguiente);
  }
  redirect('/cuenta/ingresar?error=enlace-invalido');
}
