'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { rutaInternaSegura } from '@/lib/rutas';
import { clienteServidor } from '@/lib/supabase-servidor';

export type EstadoCuenta = { error?: string; mensaje?: string; correo?: string };

const CLAVE_MINIMA = 10;

/** Para construir el enlace de los correos de Auth: Vercel no tiene una URL fija para cada vista previa. */
async function origen(): Promise<string> {
  const cabeceras = await headers();
  const proto = cabeceras.get('x-forwarded-proto') ?? 'https';
  const host = cabeceras.get('host') ?? 'localhost:3000';
  return `${proto}://${host}`;
}

// Nunca repetir el texto de Supabase: la mayoría son en inglés o nombran su API.
function mensajeRegistro(): string {
  return 'No se pudo crear la cuenta. Compruebe el correo y que la contraseña tenga al menos 10 caracteres.';
}

export async function registrarse(_previo: EstadoCuenta, datos: FormData): Promise<EstadoCuenta> {
  const correo = String(datos.get('correo') ?? '').trim().toLowerCase();
  const clave = String(datos.get('clave') ?? '');
  const aceptaPrivacidad = datos.get('acepta_privacidad') === 'on';

  if (!correo || !clave) return { error: 'Escriba el correo y la contraseña.', correo };
  if (clave.length < CLAVE_MINIMA) return { error: `La contraseña debe tener al menos ${CLAVE_MINIMA} caracteres.`, correo };
  if (!aceptaPrivacidad) return { error: 'Debe aceptar la política de privacidad.', correo };

  const supabase = await clienteServidor();
  const { error } = await supabase.auth.signUp({
    email: correo,
    password: clave,
    options: { emailRedirectTo: `${await origen()}/auth/confirm?next=/cuenta` },
  });
  if (error) return { error: mensajeRegistro(), correo };

  return { mensaje: 'Revise su correo y pulse el enlace para confirmar la cuenta.', correo };
}

export async function iniciarSesion(_previo: EstadoCuenta, datos: FormData): Promise<EstadoCuenta> {
  const correo = String(datos.get('correo') ?? '').trim().toLowerCase();
  const clave = String(datos.get('clave') ?? '');
  if (!correo || !clave) return { error: 'Escriba el correo y la contraseña.', correo };

  const supabase = await clienteServidor();
  const { error } = await supabase.auth.signInWithPassword({ email: correo, password: clave });
  if (error) {
    if (error.code === 'email_not_confirmed') return { error: 'Confirme su correo antes de ingresar: revise el enlace que le enviamos.', correo };
    return { error: 'Correo o contraseña incorrectos.', correo };
  }
  redirect(rutaInternaSegura(String(datos.get('volver') ?? '')));
}

export async function cerrarSesion() {
  const supabase = await clienteServidor();
  await supabase.auth.signOut();
  redirect('/');
}

export async function pedirRecuperacion(_previo: EstadoCuenta, datos: FormData): Promise<EstadoCuenta> {
  const correo = String(datos.get('correo') ?? '').trim().toLowerCase();
  if (!correo) return { error: 'Escriba su correo.', correo };

  const supabase = await clienteServidor();
  await supabase.auth.resetPasswordForEmail(correo, {
    redirectTo: `${await origen()}/auth/confirm?next=/cuenta/nueva-clave`,
  });
  // Siempre el mismo mensaje, exista o no esa cuenta: no revela qué correos están registrados.
  return { mensaje: 'Si ese correo tiene una cuenta, le enviamos un enlace para elegir una contraseña nueva.' };
}

export async function establecerNuevaClave(_previo: EstadoCuenta, datos: FormData): Promise<EstadoCuenta> {
  const clave = String(datos.get('clave') ?? '');
  if (clave.length < CLAVE_MINIMA) return { error: `La contraseña debe tener al menos ${CLAVE_MINIMA} caracteres.` };

  const supabase = await clienteServidor();
  const { error } = await supabase.auth.updateUser({ password: clave });
  if (error) return { error: 'No se pudo cambiar la contraseña. Pida el enlace de nuevo.' };
  redirect('/cuenta');
}

export async function cambiarClave(_previo: EstadoCuenta, datos: FormData): Promise<EstadoCuenta> {
  const clave = String(datos.get('clave') ?? '');
  if (clave.length < CLAVE_MINIMA) return { error: `La contraseña debe tener al menos ${CLAVE_MINIMA} caracteres.` };

  const supabase = await clienteServidor();
  const { error } = await supabase.auth.updateUser({ password: clave });
  if (error) return { error: 'No se pudo cambiar la contraseña.' };
  return { mensaje: 'Contraseña actualizada.' };
}

export async function borrarCuenta(_previo: EstadoCuenta): Promise<EstadoCuenta> {
  const supabase = await clienteServidor();
  const { error } = await supabase.rpc('eliminar_mi_cuenta');
  if (error) return { error: 'No se pudo borrar la cuenta. Si usted es la única administradora, dé el rol a otra cuenta antes.' };
  await supabase.auth.signOut();
  redirect('/');
}
