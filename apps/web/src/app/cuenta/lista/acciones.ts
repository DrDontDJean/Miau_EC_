'use server';

import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import { usuarioActual } from '@/lib/cuenta';
import { guardarDeseo, quitarDeseo } from '@/lib/deseos';
import { clienteServidor } from '@/lib/supabase-servidor';

export type EstadoDeseo = { error?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Guarda el producto, o lo quita si el formulario trae "quitar". */
export async function cambiarDeseo(_previo: EstadoDeseo, datos: FormData): Promise<EstadoDeseo> {
  const producto = String(datos.get('producto') ?? '');
  if (!UUID.test(producto)) return { error: 'Ese producto no existe.' };
  if (!(await usuarioActual())) redirect(`/cuenta/ingresar?volver=${encodeURIComponent(`/p/${producto}`)}`);
  try {
    await (datos.has('quitar') ? quitarDeseo : guardarDeseo)(await clienteServidor(), producto);
  } catch (e) {
    return { error: (e as Error).message };
  }
  refresh(); // el botón y la lista salen de la base, no de un estado guardado en el navegador
  return {};
}
