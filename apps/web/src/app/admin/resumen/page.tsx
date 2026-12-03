import type { Metadata } from 'next';
import { Suspense } from 'react';
import { exigirAdmin, clienteAdministracion } from '@/lib/admin-sesion';
import { PanelAdmin } from '../panel-chrome';

export const metadata: Metadata = { title: 'Resumen · Administración' };

const fecha = (v: string) => new Date(v).toLocaleDateString('es-EC', { day: 'numeric', month: 'short' });

async function Contenido() {
  const sesion = await exigirAdmin();
  const r = await (await clienteAdministracion()).resumen();

  const porTienda = new Map(r.por_tienda.map(t => [t.tienda_id, t]));
  const salidasPorTienda = new Map<string, number>();
  for (const s of r.salidas_por_dia) salidasPorTienda.set(s.tienda_id, (salidasPorTienda.get(s.tienda_id) ?? 0) + s.salidas);
  const busquedasTotal = r.busquedas_por_dia.reduce((n, b) => n + b.busquedas, 0);

  return (
    <PanelAdmin activa="/admin/resumen" sesion={sesion}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl bg-superficie p-6"><p className="text-sm text-suave">Usuarios registrados</p><p className="mt-1 text-3xl font-extrabold">{r.usuarios}</p></div>
        <div className="rounded-2xl bg-superficie p-6"><p className="text-sm text-suave">Salidas a tiendas (30 días)</p><p className="mt-1 text-3xl font-extrabold">{[...salidasPorTienda.values()].reduce((a, b) => a + b, 0)}</p></div>
        <div className="rounded-2xl bg-superficie p-6"><p className="text-sm text-suave">Búsquedas (30 días)</p><p className="mt-1 text-3xl font-extrabold">{busquedasTotal}</p></div>
      </div>

      <section className="rounded-2xl bg-superficie p-6 sm:p-8">
        <h2 className="text-xl font-bold">Por tienda</h2>
        <p className="mt-1 text-sm text-suave">Ofertas, productos e incidencias se recalculan cada 6 horas.</p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead><tr className="border-b border-borde text-suave"><th className="py-2 pr-4">Tienda</th><th className="py-2 pr-4">Estado</th><th className="py-2 pr-4">Ofertas</th><th className="py-2 pr-4">Productos</th><th className="py-2">Salidas (30 días)</th></tr></thead>
            <tbody>
              {r.por_tienda.map(t => (
                <tr key={t.tienda_id} className="border-b border-borde last:border-0">
                  <td className="py-2 pr-4 font-semibold">{t.nombre}</td>
                  <td className="py-2 pr-4">{t.estado}</td>
                  <td className="py-2 pr-4">{t.ofertas}</td>
                  <td className="py-2 pr-4">{t.productos}</td>
                  <td className="py-2">{salidasPorTienda.get(t.tienda_id) ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl bg-superficie p-6 sm:p-8">
        <h2 className="text-xl font-bold">Última corrida de cada tienda</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead><tr className="border-b border-borde text-suave"><th className="py-2 pr-4">Tienda</th><th className="py-2 pr-4">Estado</th><th className="py-2 pr-4">Terminada</th><th className="py-2 pr-4">Duración</th><th className="py-2 pr-4">Leídas</th><th className="py-2 pr-4">Válidas</th><th className="py-2 pr-4">Cuarentena</th><th className="py-2">Error</th></tr></thead>
            <tbody>
              {r.ultimas_corridas.map(c => (
                <tr key={c.tienda_id} className="border-b border-borde last:border-0">
                  <td className="py-2 pr-4 font-semibold">{porTienda.get(c.tienda_id)?.nombre ?? c.tienda_id}</td>
                  <td className="py-2 pr-4">{c.estado}</td>
                  <td className="py-2 pr-4">{c.terminada_en ? fecha(c.terminada_en) : '—'}</td>
                  <td className="py-2 pr-4">{c.duracion_s != null ? `${Math.round(c.duracion_s / 60)} min` : '—'}</td>
                  <td className="py-2 pr-4">{c.leidas}</td>
                  <td className="py-2 pr-4">{c.validas}</td>
                  <td className="py-2 pr-4">{c.en_cuarentena}</td>
                  <td className="py-2 text-suave">{c.error ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl bg-superficie p-6 sm:p-8">
        <h2 className="text-xl font-bold">Incidencias de calidad (últimos 7 días)</h2>
        {r.incidencias.length === 0 ? <p className="mt-2 text-suave">Sin incidencias.</p> : (
          <ul className="mt-4 flex flex-col gap-1">
            {r.incidencias.map(i => <li key={i.regla_id}><span className="font-semibold">{i.n}</span> · {i.regla_id}</li>)}
          </ul>
        )}
      </section>
    </PanelAdmin>
  );
}

export default function Resumen() {
  return (
    <Suspense fallback={<div role="status" aria-label="Cargando" className="esqueleto h-40" />}>
      <Contenido />
    </Suspense>
  );
}
