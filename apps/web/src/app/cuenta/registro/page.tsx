import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { usuarioActual } from '@/lib/cuenta';
import { FormularioRegistro } from './formulario';

export const metadata: Metadata = { title: 'Crear cuenta' };

async function SiYaEntro() {
  if (await usuarioActual()) redirect('/cuenta');
  return null;
}

export default function RegistroCuenta() {
  return (
    <section className="mx-auto max-w-md rounded-2xl bg-superficie p-6 sm:p-8">
      <Suspense><SiYaEntro /></Suspense>
      <h1 className="text-2xl font-extrabold tracking-tight">Crear cuenta</h1>
      <p className="mt-2 text-suave">Para guardar sus datos de acceso. Buscar y comparar sigue siendo libre, sin registro.</p>
      <FormularioRegistro />
    </section>
  );
}
