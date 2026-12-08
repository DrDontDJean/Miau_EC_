'use server';

import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import { usuarioActual } from '@/lib/cuenta';
import { guardarDeseo, quitarDeseo, restaurarDeseo } from '@/lib/deseos';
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

/** «Deshacer» de la lista: el producto vuelve con el precio y la fecha que tenía al quitarlo. */
export async function deshacerQuitar(producto: string, precio: number | null, guardadoEn: string): Promise<EstadoDeseo> {
  if (!UUID.test(producto) || (precio !== null && !Number.isFinite(precio)) || Number.isNaN(Date.parse(guardadoEn))) {
    return { error: 'No se pudo deshacer.' };
  }
  if (!(await usuarioActual())) redirect('/cuenta/ingresar?volver=%2Fcuenta%2Flista');
  try {
    await restaurarDeseo(await clienteServidor(), producto, precio, guardadoEn);
  } catch (e) {
    return { error: (e as Error).message };
  }
  refresh();
  return {};
}
