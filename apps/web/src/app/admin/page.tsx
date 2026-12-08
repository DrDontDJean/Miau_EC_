import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { sesionAdminActual } from '@/lib/admin-sesion';

export const metadata: Metadata = { title: 'Acceso de administradores' };

async function Contenido() {
  if (await sesionAdminActual()) redirect('/admin/resumen');
  return (
    <section className="mx-auto max-w-md rounded-2xl bg-superficie p-6 sm:p-8">
      <h1 className="text-2xl font-extrabold tracking-tight">Acceso de administradores</h1>
      <p className="mt-2 text-suave">
        Para entrar al panel, inicie sesión con su cuenta en{' '}
        <Link href="/cuenta/ingresar?volver=/admin" className="font-semibold text-enlace underline">Ingresar</Link>. Si su cuenta
        tiene el rol de administrador, volverá aquí a ver el panel.
      </p>
    </section>
  );
}

export default function IngresoAdmin() {
  return (
    <Suspense fallback={<div role="status" aria-label="Cargando" className="esqueleto h-40" />}>
      <Contenido />
    </Suspense>
  );
}
