import type { Periodo } from '@/lib/datos';
import type { Oferta } from '@/lib/catalogo';
import { diaCorto } from '@/lib/fechas';
import { diaDe, seriesDeHistorial } from '@/lib/historial';
import { HistorialAmpliable, type CambioDePrecio } from './historial-ampliable';
import { precio } from './ofertas';

/** Historial de precios: resume los datos en el servidor; el dibujo y su vista ampliada van en HistorialAmpliable. */
export function GraficoHistorial({ historial, ofertas, ahora, desde: precioHoy }: { historial: Periodo[]; ofertas: Oferta[]; ahora: number; desde: number | null }) {
  const titulo = <h2 className="text-xl font-bold">Historial de precios</h2>;
  // Sin series (no hay historial, o solo de ofertas que ya no se muestran) no hay nada que dibujar.
  const series = seriesDeHistorial(historial, ofertas, ahora);
  if (!series.length) {
    return (
      <section>
        {titulo}
        <p className="mt-2 max-w-[65ch] text-suave">Aún no hay historial de este producto.</p>
      </section>
    );
  }

  const t = (s: string) => new Date(s).getTime();
  const inicio = Math.min(...historial.map(h => t(h.valido_desde)));
  const tienda = (id: number) => ofertas.find(o => o.id === id)?.tienda ?? 'una tienda';

  const cambios: CambioDePrecio[] = ofertas
    .flatMap(o => {
      const tramos = historial.filter(h => h.oferta_id === o.id);
      return tramos.slice(1).flatMap((h, i) => {
        const previo = tramos[i]!;
        return previo.precio === h.precio ? [] : [{ id: o.id, tienda: o.tienda, de: previo.precio, a: h.precio, cuando: t(h.valido_desde) }];
      });
    })
    .sort((a, b) => b.cuando - a.cuando)
    .map(({ cuando, ...c }) => ({ ...c, fecha: diaCorto(cuando) }));

  const minimo = historial.reduce((a, b) => (b.precio < a.precio ? b : a));
  const resumen = precioHoy !== null && precioHoy <= minimo.precio
    ? `Hoy está en su precio más bajo desde el ${diaCorto(inicio)}.`
    : `El más bajo fue ${precio(minimo.precio)} en ${tienda(minimo.oferta_id)}, el ${diaCorto(minimo.valido_desde)}.${
        precioHoy !== null ? ` Hoy está ${precio(precioHoy - minimo.precio)} por encima.` : ''}`;

  return (
    <section className="historial-precios">
      {titulo}
      <HistorialAmpliable series={series} inicio={diaDe(inicio)} hoy={diaDe(ahora)}
        resumen={resumen} cambios={cambios} />
    </section>
  );
}
