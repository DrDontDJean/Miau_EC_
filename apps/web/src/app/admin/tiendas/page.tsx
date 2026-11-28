import type { Metadata } from 'next';
import { Suspense } from 'react';
import { exigirAdmin, clienteAdministracion } from '@/lib/admin-sesion';
import { PanelAdmin } from '../panel-chrome';
import { FilaTienda } from './fila-tienda';

export const metadata: Metadata = { title: 'Tiendas · Administración' };

async function Contenido() {
  const sesion = await exigirAdmin();
  const tiendas = await (await clienteAdministracion()).tiendas();
  return (
    <PanelAdmin activa="/admin/tiendas" sesion={sesion}>
      <section className="rounded-2xl bg-superficie p-6 sm:p-8">
        <h2 className="text-xl font-bold">Tiendas</h2>
        <p className="mt-2 max-w-[65ch] text-suave">
          Activar o pausar exige un motivo. Una tienda «sin permiso» la reactiva sola la ingesta, al comprobar su robots.txt.
        </p>
        <div className="mt-4 flex flex-col gap-3">
          {tiendas.map(t => <FilaTienda key={t.id} tienda={t} />)}
        </div>
      </section>
    </PanelAdmin>
  );
}

export default function PanelTiendas() {
  return (
    <Suspense fallback={<div role="status" aria-label="Cargando" className="esqueleto h-40" />}>
      <Contenido />
    </Suspense>
  );
}
