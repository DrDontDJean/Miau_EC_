import type { Metadata } from 'next';
import { Suspense } from 'react';
import { exigirAdmin, clienteAdministracion } from '@/lib/admin-sesion';
import { PanelAdmin, PanelCargando } from '../panel-chrome';
import { ListaCambios } from './lista';

export const metadata: Metadata = { title: 'Cambios · Administración' };

async function Contenido() {
  const sesion = await exigirAdmin();
  const admin = await clienteAdministracion();
  const [filas, tiendas, usuarios] = await Promise.all([admin.registro(), admin.tiendas(), admin.usuarios(500)]);
  // Ocultar o mostrar no guarda el título: se pide por id (buscar_productos lo admite) para no decir «un producto».
  const sinTitulo = [...new Set(filas.filter(f => f.objeto === 'producto' && !(f.despues as { titulo?: string } | null)?.titulo).map(f => f.objeto_id))];
  const productos = (await Promise.all(sinTitulo.slice(0, 30).map(id => admin.buscarProductos(id, 1)))).flat();
  const nombres = Object.fromEntries([
    ...tiendas.map(t => [t.id, t.nombre]), ...usuarios.map(u => [u.id, u.email]), ...productos.map(p => [p.id, p.titulo]),
  ]);
  return (
    <PanelAdmin activa="/admin/registro" sesion={sesion}>
      <ListaCambios filas={filas} nombres={nombres} />
    </PanelAdmin>
  );
}

export default function PanelRegistro() {
  return (
    <Suspense fallback={<PanelCargando />}>
      <Contenido />
    </Suspense>
  );
}
