import type { Oferta, Periodo } from './catalogo';

/** La oferta que da el «precio desde»: la más barata con stock; si ninguna tiene, la más barata. */
export function ofertaMasBarata(ofertas: Oferta[]): Oferta | null {
  const porPrecio = (a: Oferta, b: Oferta) => a.precio - b.precio;
  const vigentes = ofertas.filter(o => o.vigente !== false); // una oferta sin actualizar no puede ser el mejor precio
  return vigentes.filter(o => o.disponible).sort(porPrecio)[0] ?? [...vigentes].sort(porPrecio)[0] ?? null;
}

/** Precio que encabeza la ficha: el de la oferta más barata vigente y con stock (la misma de «Mejor precio»). */
export function precioTitular(ofertas: Oferta[]): number | null {
  const barata = ofertaMasBarata(ofertas);
  return barata?.disponible ? barata.precio : null;
}

const UN_DIA = 86_400_000;

export type SenalPrecio = { tipo: 'minimo' | 'sin_cambios' | 'por_encima'; dias: number; minimo: number };

/**
 * Cómo está el precio de hoy frente a los últimos 30 días del historial (o los que haya, desde 7). Sirve para saber si
 * una oferta es real: 'minimo' solo si el precio más bajo llegó a ser mayor en ese plazo (es decir, bajó de verdad);
 * 'sin_cambios' si fue siempre el mismo; 'por_encima' si en ese plazo estuvo más barato.
 */
export function senalDePrecio(historial: Periodo[], hoy: number | null, ahora: number): SenalPrecio | null {
  if (hoy === null || !historial.length) return null;
  const t = (s: string) => new Date(s).getTime();
  const inicio = Math.min(...historial.map(h => t(h.valido_desde)));
  const dias = Math.min(30, Math.floor((ahora - inicio) / UN_DIA));
  if (dias < 7) return null;
  const desde = ahora - dias * UN_DIA;
  const tramos = historial
    .map(h => ({ precio: h.precio, de: t(h.valido_desde), a: h.valido_hasta ? t(h.valido_hasta) : Infinity }))
    .filter(h => h.a > desde);
  const minimo = Math.min(...tramos.map(h => h.precio));
  if (hoy > minimo) return { tipo: 'por_encima', dias, minimo };
  // El precio más bajo en cada momento en que algo cambió dentro del plazo.
  const bajo = [desde, ...tramos.map(h => h.de).filter(de => de > desde)]
    .map(momento => Math.min(...tramos.filter(h => h.de <= momento && momento < h.a).map(h => h.precio)));
  const bajoAlgunaVez = hoy < minimo || bajo.some(p => p !== Infinity && p > hoy);
  return { tipo: bajoAlgunaVez ? 'minimo' : 'sin_cambios', dias, minimo };
}
