// Lista de deseos: única puerta de la web hacia las funciones de la migración 3700. Siempre con el cliente de sesión
// (cookies) y sin 'use cache': cada cuenta ve solo lo suyo.

export type ClienteDeseos = {
  rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>;
};

export type Deseo = {
  productoId: string; titulo: string; marca: string | null; imagen: string | null;
  desde: number | null; numTiendas: number; precioAlGuardar: number | null; guardadoEn: string;
};

type Fila = {
  producto_id: string; titulo: string; marca: string | null; imagen_url: string | null;
  precio_desde: number | string | null; num_tiendas: number; precio_al_guardar: number | string | null; guardado_en: string;
};

async function llamar(cliente: ClienteDeseos, fn: string, args?: Record<string, unknown>): Promise<unknown> {
  const { data, error } = await cliente.rpc(fn, args);
  if (!error) return data;
  // Los códigos DAxxx llevan un mensaje en español para mostrar tal cual; el resto se oculta.
  if (error.code?.startsWith('DA')) throw new Error(error.message);
  console.error(`Fallo inesperado de ${fn}:`, error.message);
  throw new Error('No se pudo completar la acción. Intente de nuevo.');
}

export async function guardarDeseo(cliente: ClienteDeseos, producto: string): Promise<void> {
  await llamar(cliente, 'guardar_deseo', { p_producto: producto });
}

export async function quitarDeseo(cliente: ClienteDeseos, producto: string): Promise<void> {
  await llamar(cliente, 'quitar_deseo', { p_producto: producto });
}

export async function esDeseo(cliente: ClienteDeseos, producto: string): Promise<boolean> {
  return (await llamar(cliente, 'es_deseo', { p_producto: producto })) === true;
}

const numero = (v: number | string | null) => (v === null ? null : Number(v));

export async function misDeseos(cliente: ClienteDeseos): Promise<Deseo[]> {
  return ((await llamar(cliente, 'mis_deseos')) as Fila[]).map(f => ({
    productoId: f.producto_id, titulo: f.titulo, marca: f.marca, imagen: f.imagen_url,
    desde: numero(f.precio_desde), numTiendas: f.num_tiendas,
    precioAlGuardar: numero(f.precio_al_guardar), guardadoEn: f.guardado_en,
  }));
}

/** Cuánto cambió el precio desde que se guardó (negativo: bajó); null si falta alguno de los dos precios. */
export function cambioDePrecio(d: Pick<Deseo, 'desde' | 'precioAlGuardar'>): number | null {
  if (d.desde === null || d.precioAlGuardar === null) return null;
  return Math.round((d.desde - d.precioAlGuardar) * 100) / 100;
}
