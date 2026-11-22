import type { Metadata } from 'next';
import { Suspense } from 'react';
import { exigirSesion } from '@/lib/cuenta';
import { PanelCuenta } from './formulario';

export const metadata: Metadata = { title: 'Mi cuenta' };

async function Contenido() {
  const usuario = await exigirSesion();
  return <PanelCuenta correo={usuario.correo} />;
}

export default function Cuenta() {
  return (
    <section className="mx-auto max-w-md rounded-2xl bg-superficie p-6 sm:p-8">
      <h1 className="text-2xl font-extrabold tracking-tight">Mi cuenta</h1>
      <Suspense fallback={<p className="mt-6 text-suave">Cargando…</p>}>
        <Contenido />
      </Suspense>
    </section>
  );
}
