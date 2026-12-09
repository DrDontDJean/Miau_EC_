import type { Metadata } from 'next';
import { Suspense } from 'react';
import { exigirAdmin, clienteAdministracion } from '@/lib/admin-sesion';
import { PanelCargando, Seccion } from '../../panel-chrome';
import { TablaUsuarios } from './tabla';

export const metadata: Metadata = { title: 'Usuarios · Administración' };

async function Contenido() {
  await exigirAdmin();
  const usuarios = await (await clienteAdministracion()).usuarios();
  return (
    <Seccion titulo="Usuarios">
      <TablaUsuarios usuarios={usuarios} />
    </Seccion>
  );
}

export default function PanelUsuarios() {
  return (
    <Suspense fallback={<PanelCargando />}>
      <Contenido />
    </Suspense>
  );
}
