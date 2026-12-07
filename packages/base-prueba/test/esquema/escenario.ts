// Datos de las suites de esquema: ofertas de prueba y corridas armadas con las funciones de la ingesta.
import type { Base } from '../../src/index.ts';

export type Extra = { dominio?: string; precio_lista?: number; disponible?: boolean; ean?: string; modelo?: string; marca?: string };

export const oferta = (sku: string, titulo: string, precio: number, extra: Extra = {}) => ({
  sku_tienda: sku, titulo, url: `https://www.${extra.dominio ?? 'comandato.com'}/${sku}/p`, imagen_url: null as string | null,
  precio, precio_lista: extra.precio_lista ?? null, disponible: extra.disponible ?? true,
  ean: extra.ean ?? null, modelo: extra.modelo ?? null, marca: extra.marca ?? null, huella: `h-${sku}-${precio}`,
});
export type Oferta = ReturnType<typeof oferta>;

export const abrir = async (base: Base, tienda: string) =>
  (await base.uno<{ id: number }>(`select ingesta.abrir_corrida($1) id`, [tienda]))!.id;
export const cargar = (base: Base, corrida: number, ofertas: Oferta[]) =>
  base.q(`select ingesta.cargar_lote($1, $2)`, [corrida, JSON.stringify(ofertas)]);
export const cerrar = async (base: Base, corrida: number, estado = 'ok') =>
  (await base.uno<{ estado: string; desactivadas: number }>(`select * from ingesta.cerrar_corrida($1, $2)`, [corrida, estado]))!;

/** Abre, carga y cierra una corrida. */
export async function corrida(base: Base, tienda: string, ofertas: Oferta[], estado = 'ok') {
  const id = await abrir(base, tienda);
  await cargar(base, id, ofertas);
  return { id, ...(await cerrar(base, id, estado)) };
}

export const TV = 'UN55U8000FPCZE';
export const corrida1Comandato = [
  oferta('100', 'Televisor 55" 4K UHD Tizen UN55U8000FPCZE Samsung', 451.33, { modelo: TV, marca: 'Samsung', precio_lista: 988.25 }),
  oferta('101', 'Lámpara LED de escritorio', 12.5),
  oferta('102', 'iPhone 15 128GB azul', 700, { ean: '0195949034572', modelo: 'MTP43QLA', marca: 'Apple' }),
];
export const corrida1Novicompu = [
  oferta('A1', 'Televisor Samsung UN55U8000FPCZE 55" HD Smart', 591.82, { modelo: TV, marca: 'Samsung', dominio: 'novicompu.com' }),
  oferta('A2', 'Apple iPhone 15 (128 GB) Azul', 689, { modelo: 'MTP43QLA', dominio: 'novicompu.com' }),
];
/** Segunda y tercera corrida de Comandato: el televisor baja a 45.13 (salto confirmado) y la lámpara falta dos veces. */
export const corridaSiguienteComandato = [
  oferta('100', 'Televisor 55" 4K UHD Tizen UN55U8000FPCZE Samsung', 45.13, { modelo: TV }),
  oferta('102', 'iPhone 15 128GB azul', 650, { ean: '0195949034572', modelo: 'MTP43QLA' }),
];

/**
 * El escenario de partida de búsqueda, seguridad y analítica: el mismo televisor en Comandato (45.13) y Novicompu
 * (591.82), el iPhone en las dos y la lámpara ya desactivada. La suite de ingesta recorre estos pasos uno a uno.
 */
export async function escenarioBase(base: Base) {
  const c1 = await abrir(base, 'comandato');
  await cargar(base, c1, corrida1Comandato);
  const n1 = await abrir(base, 'novicompu');
  await cargar(base, n1, corrida1Novicompu);
  await cerrar(base, c1);
  await cerrar(base, n1);
  await corrida(base, 'comandato', corridaSiguienteComandato);
  await corrida(base, 'comandato', corridaSiguienteComandato);
  return (await base.uno<{ id: string }>(`select id::text from public.producto where modelo = $1`, [TV]))!.id;
}
