import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { usuarioActual } from '@/lib/cuenta';
import { FormularioNuevaClave } from './formulario';

export const metadata: Metadata = { title: 'Elegir contraseña' };

// Solo se llega aquí desde el enlace del correo, que ya abrió una sesión de recuperación (ver /auth/confirm).
async function Contenido() {
  if (!(await usuarioActual())) redirect('/cuenta/recuperar');
  return <FormularioNuevaClave />;
}

export default function NuevaClave() {
  return (
    <section className="mx-auto max-w-md rounded-2xl bg-superficie p-6 sm:p-8">
      <h1 className="text-2xl font-extrabold tracking-tight">Elegir contraseña</h1>
      <Suspense>
        <Contenido />
      </Suspense>
    </section>
  );
}
