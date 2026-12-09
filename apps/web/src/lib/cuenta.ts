import { redirect } from 'next/navigation';
import { cache } from 'react';
import { NOMBRE_MAXIMO } from './datos-cuenta';
import { clienteServidor } from './supabase-servidor';

export type UsuarioSesion = { id: string; correo: string; nombre?: string; creada?: string; ultimoIngreso?: string };

/** Usuario con sesión activa, o null si nadie entró. Lee la cookie de Supabase Auth, una vez por petición. */
export const usuarioActual = cache(async (): Promise<UsuarioSesion | null> => {
  const supabase = await clienteServidor();
  const { data } = await supabase.auth.getUser();
  if (!data.user?.email) return null;
  // El nombre lo escribe la propia persona (user_metadata): sirve para saludar, nunca para decidir permisos.
  const nombre: unknown = data.user.user_metadata?.nombre;
  return {
    id: data.user.id, correo: data.user.email,
    nombre: typeof nombre === 'string' && nombre.trim() ? nombre.trim().slice(0, NOMBRE_MAXIMO) : undefined,
    creada: data.user.created_at, ultimoIngreso: data.user.last_sign_in_at,
  };
});

/** Para páginas de /cuenta que exigen sesión: redirige a ingresar si no hay usuario; `volver` regresa aquí después. */
export async function exigirSesion(volver?: string): Promise<UsuarioSesion> {
  const usuario = await usuarioActual();
  if (!usuario) redirect(volver ? `/cuenta/ingresar?volver=${encodeURIComponent(volver)}` : '/cuenta/ingresar');
  return usuario;
}
