import type { Metadata } from 'next';
import { Suspense } from 'react';
import { exigirAdmin, clienteAdministracion } from '@/lib/admin-sesion';
import { PanelAdmin, PanelCargando } from '../panel-chrome';
import { TablaUsuarios } from './tabla';

export const metadata: Metadata = { title: 'Usuarios · Administración' };

async function Contenido() {
  const sesion = await exigirAdmin();
  const usuarios = await (await clienteAdministracion()).usuarios();
  return (
    <PanelAdmin activa="/admin/usuarios" sesion={sesion}>
      <TablaUsuarios usuarios={usuarios} />
    </PanelAdmin>
  );
}

export default function PanelUsuarios() {
  return (
    <Suspense fallback={<PanelCargando />}>
      <Contenido />
    </Suspense>
  );
}
