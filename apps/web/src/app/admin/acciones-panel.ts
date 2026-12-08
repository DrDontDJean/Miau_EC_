'use server';

import { revalidatePath } from 'next/cache';
import { exigirAdmin, clienteAdministracion } from '@/lib/admin-sesion';

export type EstadoAdmin = { error?: string; mensaje?: string };

const num = (datos: FormData, campo: string) => Number(String(datos.get(campo) ?? '').replace(',', '.'));
const texto = (datos: FormData, campo: string) => String(datos.get(campo) ?? '').trim();

export async function actualizarTienda(_previo: EstadoAdmin, datos: FormData): Promise<EstadoAdmin> {
  await exigirAdmin();
  const id = texto(datos, 'id');
  try {
    await (await clienteAdministracion()).actualizarTienda(id, texto(datos, 'nombre'), num(datos, 'peticiones_por_segundo'), num(datos, 'paginas_por_corrida'));
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath('/admin/tiendas');
  return { mensaje: 'Tienda actualizada.' };
}

export async function cambiarEstadoTienda(_previo: EstadoAdmin, datos: FormData): Promise<EstadoAdmin> {
  await exigirAdmin();
  const id = texto(datos, 'id');
  const estado = texto(datos, 'estado');
  if (estado !== 'activa' && estado !== 'pausada') return { error: 'El estado debe ser activa o pausada.' };
  try {
    await (await clienteAdministracion()).cambiarEstadoTienda(id, estado, texto(datos, 'motivo'));
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath('/admin/tiendas');
  return { mensaje: estado === 'pausada' ? 'Tienda pausada.' : 'Tienda activada.' };
}

export async function actualizarFuente(_previo: EstadoAdmin, datos: FormData): Promise<EstadoAdmin> {
  await exigirAdmin();
  const id = texto(datos, 'id');
  try {
    await (await clienteAdministracion()).actualizarFuente(id, texto(datos, 'origen_api'), texto(datos, 'url_sitemap'), texto(datos, 'patron_producto'));
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath('/admin/tiendas');
  return { mensaje: 'Fuente actualizada.' };
}

export async function corregirProducto(_previo: EstadoAdmin, datos: FormData): Promise<EstadoAdmin> {
  await exigirAdmin();
  const id = texto(datos, 'id');
  try {
    await (await clienteAdministracion()).corregirProducto(id, texto(datos, 'titulo'), texto(datos, 'imagen_url'), texto(datos, 'categoria'));
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath('/admin/productos');
  return { mensaje: 'Producto corregido.' };
}

export async function ocultarProducto(_previo: EstadoAdmin, datos: FormData): Promise<EstadoAdmin> {
  await exigirAdmin();
  const id = texto(datos, 'id');
  const oculto = texto(datos, 'oculto') === '1';
  try {
    await (await clienteAdministracion()).ocultarProducto(id, oculto, texto(datos, 'motivo'));
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath('/admin/productos');
  return { mensaje: oculto ? 'Producto ocultado.' : 'Producto vuelto a mostrar.' };
}

export async function cambiarRol(_previo: EstadoAdmin, datos: FormData): Promise<EstadoAdmin> {
  await exigirAdmin();
  const usuario = texto(datos, 'usuario');
  const rol = texto(datos, 'rol');
  if (rol !== 'usuario' && rol !== 'admin') return { error: 'El rol debe ser usuario o admin.' };
  try {
    await (await clienteAdministracion()).cambiarRol(usuario, rol);
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath('/admin/usuarios');
  return { mensaje: rol === 'admin' ? 'Ahora es administrador.' : 'Ya no es administrador.' };
}
