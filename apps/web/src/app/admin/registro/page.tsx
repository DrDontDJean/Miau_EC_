import type { Metadata } from 'next';
import { Suspense } from 'react';
import { exigirAdmin, clienteAdministracion } from '@/lib/admin-sesion';
import { PanelAdmin } from '../panel-chrome';

export const metadata: Metadata = { title: 'Registro de cambios · Administración' };

const fecha = (v: string) => new Date(v).toLocaleString('es-EC', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

async function Contenido() {
  const sesion = await exigirAdmin();
  const filas = await (await clienteAdministracion()).registro();
  return (
    <PanelAdmin activa="/admin/registro" sesion={sesion}>
      <section className="rounded-2xl bg-superficie p-6 sm:p-8">
        <h2 className="text-xl font-bold">Registro de cambios</h2>
        <p className="mt-2 max-w-[65ch] text-suave">Cada escritura del panel deja aquí quién, cuándo y qué cambió.</p>
        <div className="mt-4 flex flex-col gap-3">
          {filas.length === 0 && <p className="text-suave">Sin cambios registrados.</p>}
          {filas.map(f => (
            <div key={f.id} className="rounded-xl border border-borde p-4 text-sm">
              <p className="font-semibold">{f.objeto} · {f.objeto_id}</p>
              <p className="text-suave">{fecha(f.cuando)} · {f.email ?? 'cuenta borrada'}</p>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div><p className="text-xs text-suave">Antes</p><pre className="overflow-x-auto rounded bg-seccion p-2 text-xs">{JSON.stringify(f.antes, null, 2)}</pre></div>
                <div><p className="text-xs text-suave">Después</p><pre className="overflow-x-auto rounded bg-seccion p-2 text-xs">{JSON.stringify(f.despues, null, 2)}</pre></div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </PanelAdmin>
  );
}

export default function PanelRegistro() {
  return (
    <Suspense fallback={<div role="status" aria-label="Cargando" className="esqueleto h-40" />}>
      <Contenido />
    </Suspense>
  );
}
