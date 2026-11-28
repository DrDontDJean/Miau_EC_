// Acceso a /admin: la sesión de Supabase y el rol 'admin' (public.es_admin). El acceso anterior por variables de
// entorno (ADMIN_CORREO/ADMIN_CLAVE_HASH/ADMIN_SECRETO) se retiró en la fase 4 de cuentas.
import { redirect } from 'next/navigation';
import { clienteServidor } from './supabase-servidor';
import { crearAdministracion } from './admin-datos';

export type SesionAdmin = { correo: string };

export async function sesionAdminActual(): Promise<SesionAdmin | null> {
  const supabase = await clienteServidor();
  const { data } = await supabase.auth.getUser();
  if (!data.user?.email) return null;
  const { data: esAdmin } = await supabase.rpc('es_admin');
  return esAdmin ? { correo: data.user.email } : null;
}

/** Redirige a /admin si no hay acceso. El panel entero vive dentro de esta comprobación. */
export async function exigirAdmin(): Promise<SesionAdmin> {
  const sesion = await sesionAdminActual();
  if (!sesion) redirect('/admin');
  return sesion;
}

/** El cliente para llamar admin.* (migración 3200): mismo cliente de sesión, en el esquema admin. */
export async function clienteAdministracion() {
  const supabase = await clienteServidor();
  return crearAdministracion(supabase.schema('admin'));
}
