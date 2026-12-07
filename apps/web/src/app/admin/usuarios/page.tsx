import type { Metadata } from 'next';
import { Suspense } from 'react';
import { exigirAdmin, clienteAdministracion } from '@/lib/admin-sesion';
import { PanelAdmin } from '../panel-chrome';
import { FilaUsuario } from './fila-usuario';

export const metadata: Metadata = { title: 'Usuarios · Administración' };

async function Contenido() {
  const sesion = await exigirAdmin();
  const usuarios = await (await clienteAdministracion()).usuarios();
  return (
    <PanelAdmin activa="/admin/usuarios" sesion={sesion}>
      <section className="rounded-2xl bg-superficie p-6 sm:p-8">
        <h2 className="text-xl font-bold">Usuarios</h2>
        <p className="mt-2 max-w-[65ch] text-suave">
          Nadie puede quitarse su propio rol de administrador, ni el sitio puede quedarse sin ninguno.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm max-md:block md:min-w-[640px]">
            <thead className="max-md:sr-only"><tr className="border-b border-borde text-suave"><th className="py-2 pr-4">Correo</th><th className="py-2 pr-4">Alta</th><th className="py-2 pr-4">Rol</th><th className="py-2 pr-4">Último ingreso</th><th className="py-2">Acción</th></tr></thead>
            <tbody className="max-md:block">
              {usuarios.map(u => <FilaUsuario key={u.id} usuario={u} />)}
            </tbody>
          </table>
        </div>
      </section>
    </PanelAdmin>
  );
}

export default function PanelUsuarios() {
  return (
    <Suspense fallback={<div role="status" aria-label="Cargando" className="esqueleto h-40" />}>
      <Contenido />
    </Suspense>
  );
}
