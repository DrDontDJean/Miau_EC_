import type { EmailOtpType } from '@supabase/supabase-js';
import { redirect } from 'next/navigation';
import type { NextRequest } from 'next/server';
import { rutaInternaSegura } from '@/lib/rutas';
import { clienteServidor } from '@/lib/supabase-servidor';

/**
 * Adónde llegan los enlaces de los correos de Supabase Auth: confirmar el registro y elegir una contraseña
 * nueva. `next` lo pusimos nosotros al pedir el correo. Lo demás depende de la plantilla del correo:
 * la de fábrica (sin SMTP propio no se puede cambiar) llega con `code`, que solo se canjea en el navegador
 * que pidió el correo; una propia llega con `token_hash` y `type`, y sirve en cualquiera.
 */
const TIPOS_OTP: ReadonlySet<EmailOtpType> = new Set(['signup', 'invite', 'magiclink', 'recovery', 'email_change', 'email']);
function tipoOtpValido(valor: string | null): EmailOtpType | null {
  return valor && TIPOS_OTP.has(valor as EmailOtpType) ? (valor as EmailOtpType) : null;
}

async function faltaElOtroCorreo(): Promise<never> {
  const supabase = await clienteServidor();
  const { data } = await supabase.auth.getUser();
  redirect(data.user ? '/cuenta?aviso=correo-falta-otro' : '/cuenta/ingresar?aviso=correo-falta-otro');
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const tokenHash = searchParams.get('token_hash');
  const tipo = tipoOtpValido(searchParams.get('type'));
  const siguiente = rutaInternaSegura(searchParams.get('next'));
  const codigo = searchParams.get('code');

  if (codigo) {
    const supabase = await clienteServidor();
    const { error } = await supabase.auth.exchangeCodeForSession(codigo);
    if (!error) redirect(siguiente);
    // Si hay `code`, Supabase ya dio el enlace por bueno (el correo quedó confirmado); falta solo la sesión.
    redirect(`/cuenta/ingresar?aviso=${siguiente === '/cuenta/nueva-clave' ? 'mismo-navegador' : 'confirmado'}`);
  }

  if (tokenHash && tipo) {
    const supabase = await clienteServidor();
    const { data, error } = await supabase.auth.verifyOtp({ type: tipo, token_hash: tokenHash });
    // Cambiar de correo pide confirmar en los dos: el primer enlace se acepta, pero todavía no cambia nada.
    if (!error && tipo === 'email_change' && !data.session) return faltaElOtroCorreo();
    if (!error) redirect(siguiente);
  }
  // Lo mismo, con la plantilla de fábrica de Supabase: llega solo un `message`, sin `code` ni `token_hash`.
  if (searchParams.has('message')) return faltaElOtroCorreo();
  redirect('/cuenta/ingresar?error=enlace-invalido');
}
