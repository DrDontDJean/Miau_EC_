import type { Oferta } from './catalogo';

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
