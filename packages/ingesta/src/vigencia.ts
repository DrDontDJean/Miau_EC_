// Oferta vigente (GLOSSARY): repasa todos los productos por lotes y recalcula los que tienen ofertas que dejaron de
// contar o volvieron a contar (migración 2900, ingesta.caducar_ofertas). Cada llamada es una consulta corta; el bucle
// avanza por id de producto. Devuelve cuántos productos cambiaron.
import type { Ejecutar } from './almacen/postgres.ts';

export async function caducarOfertas(ejecutar: Ejecutar, lote = 1000): Promise<number> {
  let total = 0;
  let despues: string | null = null;
  for (;;) {
    const [f] = await ejecutar('select revisados, cambiados, ultimo::text from ingesta.caducar_ofertas($1::uuid, $2::int)', [despues, lote]);
    const n = Number(f?.revisados ?? 0);
    total += Number(f?.cambiados ?? 0);
    if (n < lote || !f?.ultimo) return total;
    despues = String(f.ultimo);
  }
}
