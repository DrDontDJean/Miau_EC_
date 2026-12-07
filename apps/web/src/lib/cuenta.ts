import { redirect } from 'next/navigation';
import { cache } from 'react';
import { clienteServidor } from './supabase-servidor';

export type UsuarioSesion = { id: string; correo: string };

/** Usuario con sesión activa, o null si nadie entró. Lee la cookie de Supabase Auth, una vez por petición. */
export const usuarioActual = cache(async (): Promise<UsuarioSesion | null> => {
  const supabase = await clienteServidor();
  const { data } = await supabase.auth.getUser();
  if (!data.user?.email) return null;
  return { id: data.user.id, correo: data.user.email };
});

/** Para páginas de /cuenta que exigen sesión: redirige a ingresar si no hay usuario; `volver` regresa aquí después. */
export async function exigirSesion(volver?: string): Promise<UsuarioSesion> {
  const usuario = await usuarioActual();
  if (!usuario) redirect(volver ? `/cuenta/ingresar?volver=${encodeURIComponent(volver)}` : '/cuenta/ingresar');
  return usuario;
}
