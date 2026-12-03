import type { Metadata } from 'next';
import { Suspense } from 'react';
import { exigirAdmin, clienteAdministracion } from '@/lib/admin-sesion';
import { PanelAdmin } from '../panel-chrome';
import { FilaTienda } from './fila-tienda';

export const metadata: Metadata = { title: 'Tiendas · Administración' };

async function Contenido() {
  const sesion = await exigirAdmin();
  const admin = await clienteAdministracion();
  const [tiendas, resumen] = await Promise.all([admin.tiendas(), admin.resumen()]);
  const cifras = new Map(resumen.por_tienda.map(t => [t.tienda_id, t]));
  const corridas = new Map(resumen.ultimas_corridas.map(c => [c.tienda_id, c]));
  return (
    <PanelAdmin activa="/admin/tiendas" sesion={sesion}>
      <section className="rounded-2xl bg-superficie p-6 sm:p-8">
        <h2 className="text-xl font-bold">Tiendas</h2>
        <p className="mt-2 max-w-[65ch] text-suave">
          Activar o pausar exige un motivo. Una tienda «sin permiso» la reactiva sola la ingesta, al comprobar su robots.txt.
        </p>
        <div className="mt-4 flex flex-col gap-3">
          {tiendas.map(t => <FilaTienda key={t.id} tienda={t} cifras={cifras.get(t.id)} corrida={corridas.get(t.id)} />)}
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
