import type { Metadata } from 'next';
import { Suspense } from 'react';
import { exigirAdmin, clienteAdministracion } from '@/lib/admin-sesion';
import { PanelAdmin, PanelCargando } from '../panel-chrome';
import { TablaTiendas } from './tabla';

export const metadata: Metadata = { title: 'Tiendas · Administración' };

async function Contenido() {
  const sesion = await exigirAdmin();
  const admin = await clienteAdministracion();
  const [tiendas, resumen] = await Promise.all([admin.tiendas(), admin.resumen()]);
  const corridas = await Promise.all(tiendas.map(t => admin.corridas(t.id, 14)));
  const ofertas = new Map(resumen.por_tienda.map(t => [t.tienda_id, t]));
  const datos = tiendas.map((tienda, i) => ({
    tienda, corridas: corridas[i], ofertas: ofertas.get(tienda.id)?.ofertas ?? 0, productos: ofertas.get(tienda.id)?.productos ?? 0,
  }));
  return (
    <PanelAdmin activa="/admin/tiendas" sesion={sesion}>
      <TablaTiendas datos={datos} ahora={resumen.generado_en} />
    </PanelAdmin>
  );
}

export default function PanelTiendas() {
  return (
    <Suspense fallback={<PanelCargando />}>
      <Contenido />
    </Suspense>
  );
}
