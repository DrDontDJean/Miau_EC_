'use server';

import { refresh } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { errorDeClaveNueva, errorDeNombre, limpiarNombre, pareceCorreo } from '@/lib/datos-cuenta';
import { rutaInternaSegura } from '@/lib/rutas';
import { clienteServidor } from '@/lib/supabase-servidor';

export type EstadoCuenta = { error?: string; mensaje?: string; correo?: string };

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
  const nombre = limpiarNombre(String(datos.get('nombre') ?? ''));
  const correo = String(datos.get('correo') ?? '').trim().toLowerCase();
  const clave = String(datos.get('clave') ?? '');
  const confirmacion = String(datos.get('confirmacion') ?? '');
  const aceptaPrivacidad = datos.get('acepta_privacidad') === 'on';

  if (!correo || !clave) return { error: 'Escriba el correo y la contraseña.', correo };
  const error = errorDeNombre(nombre) ?? errorDeClaveNueva(clave, confirmacion);
  if (error) return { error, correo };
  if (!aceptaPrivacidad) return { error: 'Debe aceptar la política de privacidad.', correo };

  const supabase = await clienteServidor();
  const { error: fallo } = await supabase.auth.signUp({
    email: correo,
    password: clave,
    options: { emailRedirectTo: `${await origen()}/auth/confirm?next=/cuenta`, data: { nombre } },
  });
  if (fallo) return { error: mensajeRegistro(), correo };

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
  // Solo este dispositivo: sin `scope`, Supabase cierra la sesión en todos.
  await supabase.auth.signOut({ scope: 'local' });
  redirect('/');
}

export async function cerrarOtrasSesiones(_previo: EstadoCuenta): Promise<EstadoCuenta> {
  const supabase = await clienteServidor();
  const { error } = await supabase.auth.signOut({ scope: 'others' });
  if (error) return { error: 'No se pudo cerrar las otras sesiones. Intente de nuevo.' };
  return { mensaje: 'Cerramos su sesión en los demás dispositivos.' };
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
  const error = errorDeClaveNueva(clave, String(datos.get('confirmacion') ?? ''));
  if (error) return { error };

  const supabase = await clienteServidor();
  const { error: fallo } = await supabase.auth.updateUser({ password: clave });
  if (fallo) return { error: 'No se pudo cambiar la contraseña. Pida el enlace de nuevo.' };
  redirect('/cuenta');
}

export async function cambiarClave(_previo: EstadoCuenta, datos: FormData): Promise<EstadoCuenta> {
  const actual = String(datos.get('actual') ?? '');
  const clave = String(datos.get('clave') ?? '');
  if (!actual) return { error: 'Escriba su contraseña actual.' };
  const error = errorDeClaveNueva(clave, String(datos.get('confirmacion') ?? ''));
  if (error) return { error };

  const supabase = await clienteServidor();
  const { data } = await supabase.auth.getUser();
  if (!data.user?.email) redirect('/cuenta/ingresar');
  // Quien encuentre la sesión abierta no puede quedarse con la cuenta: hace falta la contraseña de ahora.
  const { error: claveMala } = await supabase.auth.signInWithPassword({ email: data.user.email, password: actual });
  if (claveMala) return { error: 'La contraseña actual no es correcta.' };
  const { error: fallo } = await supabase.auth.updateUser({ password: clave });
  if (fallo) return { error: fallo.code === 'same_password' ? 'La contraseña nueva tiene que ser distinta de la actual.' : 'No se pudo cambiar la contraseña.' };
  return { mensaje: 'Contraseña actualizada.' };
}

export async function cambiarNombre(_previo: EstadoCuenta, datos: FormData): Promise<EstadoCuenta> {
  const nombre = limpiarNombre(String(datos.get('nombre') ?? ''));
  const error = errorDeNombre(nombre);
  if (error) return { error };

  const supabase = await clienteServidor();
  const { error: fallo } = await supabase.auth.updateUser({ data: { nombre } });
  if (fallo) return { error: 'No se pudo guardar el nombre. Intente de nuevo.' };
  refresh();
  return { mensaje: 'Nombre guardado.' };
}

export async function cambiarCorreo(_previo: EstadoCuenta, datos: FormData): Promise<EstadoCuenta> {
  const correo = String(datos.get('correo') ?? '').trim().toLowerCase();
  if (!pareceCorreo(correo)) return { error: 'Escriba un correo válido.', correo };

  const supabase = await clienteServidor();
  const { data } = await supabase.auth.getUser();
  if (!data.user?.email) redirect('/cuenta/ingresar');
  if (data.user.email.toLowerCase() === correo) return { error: 'Ese ya es su correo.', correo };

  const { error } = await supabase.auth.updateUser({ email: correo }, { emailRedirectTo: `${await origen()}/auth/confirm?next=/cuenta` });
  // Con un correo que ya tiene cuenta el mensaje es el mismo: no revela quién está registrado.
  if (error && error.code !== 'email_exists') return { error: 'No se pudo cambiar el correo. Intente más tarde.', correo };
  return { mensaje: 'Revise su correo actual y el nuevo: hasta que confirme en ambos, sigue entrando con el de siempre.' };
}

export async function borrarCuenta(_previo: EstadoCuenta): Promise<EstadoCuenta> {
  const supabase = await clienteServidor();
  const { error } = await supabase.rpc('eliminar_mi_cuenta');
  if (error) return { error: 'No se pudo borrar la cuenta. Si usted es la única administradora, dé el rol a otra cuenta antes.' };
  await supabase.auth.signOut();
  redirect('/');
}
