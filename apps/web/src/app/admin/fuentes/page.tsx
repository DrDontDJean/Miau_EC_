import type { Metadata } from 'next';
import { Suspense } from 'react';
import { exigirAdmin, clienteAdministracion } from '@/lib/admin-sesion';
import { PanelAdmin } from '../panel-chrome';
import { FilaFuente } from './fila-fuente';

export const metadata: Metadata = { title: 'Fuentes · Administración' };

const fecha = (v: string) => new Date(v).toLocaleDateString('es-EC', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

async function Contenido() {
  const sesion = await exigirAdmin();
  const admin = await clienteAdministracion();
  const tiendas = await admin.tiendas();
  const corridas = await Promise.all(tiendas.map(t => admin.corridas(t.id, 14)));

  return (
    <PanelAdmin activa="/admin/fuentes" sesion={sesion}>
      <section className="rounded-2xl bg-superficie p-6 sm:p-8">
        <h2 className="text-xl font-bold">Fuentes</h2>
        <p className="mt-2 max-w-[65ch] text-suave">Cómo lee la ingesta a cada tienda. La API y el sitemap deben ser https:// y del mismo dominio que la tienda.</p>
        <div className="mt-4 flex flex-col gap-4">
          {tiendas.map((t, i) => (
            <div key={t.id} className="rounded-xl border border-borde p-4">
              <p className="font-semibold">{t.nombre}</p>
              <div className="mt-3"><FilaFuente tienda={t} /></div>
              <details className="mt-3">
                <summary className="cursor-pointer text-sm font-semibold text-enlace">Últimas 14 corridas</summary>
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full min-w-[520px] text-left text-sm">
                    <thead><tr className="border-b border-borde text-suave"><th className="py-2 pr-4">Iniciada</th><th className="py-2 pr-4">Estado</th><th className="py-2 pr-4">Leídas</th><th className="py-2 pr-4">Válidas</th><th className="py-2">Error</th></tr></thead>
                    <tbody>
                      {corridas[i].map(c => (
                        <tr key={c.id} className="border-b border-borde last:border-0">
                          <td className="py-2 pr-4">{fecha(c.iniciada_en)}</td>
                          <td className="py-2 pr-4">{c.estado}</td>
                          <td className="py-2 pr-4">{c.leidas}</td>
                          <td className="py-2 pr-4">{c.validas}</td>
                          <td className="py-2 text-suave">{c.error ?? '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </div>
          ))}
        </div>
      </section>
    </PanelAdmin>
  );
}

export default function PanelFuentes() {
  return (
    <Suspense fallback={<div role="status" aria-label="Cargando" className="esqueleto h-40" />}>
      <Contenido />
    </Suspense>
  );
}
