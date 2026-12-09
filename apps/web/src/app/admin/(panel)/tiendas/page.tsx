import type { Metadata } from 'next';
import { Suspense } from 'react';
import { exigirAdmin, clienteAdministracion } from '@/lib/admin-sesion';
import { resumenPanel, tiendasPanel } from '../../datos-panel';
import { PanelCargando, Seccion } from '../../panel-chrome';
import { TablaTiendas } from './tabla';

export const metadata: Metadata = { title: 'Tiendas · Administración' };

async function Contenido({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await exigirAdmin();
  // «Abrir» desde el Resumen trae la tienda que hay que desplegar.
  const { abrir } = await searchParams;
  const admin = await clienteAdministracion();
  const [tiendas, resumen] = await Promise.all([tiendasPanel(), resumenPanel()]);
  const corridas = await Promise.all(tiendas.map(t => admin.corridas(t.id, 14)));
  const ofertas = new Map(resumen.por_tienda.map(t => [t.tienda_id, t]));
  const datos = tiendas.map((tienda, i) => ({
    tienda, corridas: corridas[i], ofertas: ofertas.get(tienda.id)?.ofertas ?? 0, productos: ofertas.get(tienda.id)?.productos ?? 0,
  }));
  return (
    <Seccion titulo="Tiendas">
      <TablaTiendas datos={datos} ahora={resumen.generado_en} abrir={typeof abrir === 'string' ? abrir : undefined} />
    </Seccion>
  );
}

export default function PanelTiendas(props: PageProps<'/admin/tiendas'>) {
  return (
    <Suspense fallback={<PanelCargando />}>
      <Contenido {...props} />
    </Suspense>
  );
}
