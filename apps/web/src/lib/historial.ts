import type { Periodo } from './catalogo';

// Cálculos del gráfico del historial. Se trabaja por días: la ingesta lee cada tienda una vez al día.
const UN_DIA = 86_400_000;
const HORA = 3_600_000;

/** Número de día en hora de Ecuador (GMT-5, sin horario de verano). */
export const diaDe = (ms: number) => Math.floor((ms - 5 * HORA) / UN_DIA);
/** Mediodía en Ecuador de ese día, para escribir su fecha. */
export const msDeDia = (dia: number) => dia * UN_DIA + 17 * HORA;

export type Punto = { dia: number; precio: number };
/** `puntos`: el primer precio visto y cada cambio. `ultimoDia`: hasta cuándo se sabe el precio. */
export type Serie = { id: number; tienda: string; puntos: Punto[]; ultimoDia: number };

export function seriesDeHistorial(historial: Periodo[], ofertas: { id: number; tienda: string }[], ahora: number): Serie[] {
  if (!historial.length) return [];
  const t = (s: string) => new Date(s).getTime();
  const inicio = Math.min(...historial.map(h => diaDe(t(h.valido_desde))));
  // Con un solo día de historial se deja un día de ancho para que la línea se vea.
  const fin = Math.max(diaDe(ahora), inicio + 1);

  return ofertas.flatMap(o => {
    const tramos = historial.filter(h => h.oferta_id === o.id).sort((a, b) => t(a.valido_desde) - t(b.valido_desde));
    const ultimo = tramos.at(-1);
    if (!ultimo) return [];
    const puntos: Punto[] = [];
    for (const h of tramos) {
      const dia = diaDe(t(h.valido_desde));
      if (puntos.at(-1)?.dia === dia) puntos.pop();
      if (puntos.at(-1)?.precio !== h.precio) puntos.push({ dia, precio: h.precio });
    }
    return [{ id: o.id, tienda: o.tienda, puntos, ultimoDia: ultimo.valido_hasta ? diaDe(t(ultimo.valido_hasta)) : fin }];
  });
}

/** Vértices de la línea: un pico o un valle en cada cambio, y el último precio prolongado hasta donde se conoce. */
export function vertices({ puntos, ultimoDia }: Serie): Punto[] {
  const ultimo = puntos.at(-1)!;
  return ultimo.dia < ultimoDia ? [...puntos, { dia: ultimoDia, precio: ultimo.precio }] : puntos;
}

/** El precio vigente ese día (no el que sugiere la diagonal entre dos cambios), o null si no hay dato. */
export function precioEn({ puntos, ultimoDia }: Serie, dia: number): number | null {
  if (dia > ultimoDia) return null;
  return puntos.findLast(p => p.dia <= dia)?.precio ?? null;
}

export type Etiqueta = { x: number; y: number; texto: string };

/**
 * Coloca el precio junto a cada punto sin que dos se pisen: prueba del lado pedido, luego del contrario y, si no cabe,
 * lo omite. El orden de entrada es la prioridad.
 */
export function etiquetasSinChoque(puntos: (Etiqueta & { abajo: boolean })[], ancho: number, base = Infinity): Etiqueta[] {
  const puestas: (Etiqueta & { medio: number })[] = [];
  for (const p of puntos) {
    const medio = p.texto.length * 3.5;
    const x = Math.min(Math.max(p.x, medio), ancho - medio);
    for (const debajo of [p.abajo, !p.abajo]) {
      const y = p.y + (debajo ? 19 : -10);
      // `base` es la línea del eje: por debajo de ella están las fechas.
      if (y > base - 3 || puestas.some(e => Math.abs(e.x - x) < e.medio + medio + 2 && Math.abs(e.y - y) < 14)) continue;
      puestas.push({ x, y, texto: p.texto, medio });
      break;
    }
  }
  return puestas.map(({ x, y, texto }) => ({ x, y, texto }));
}
