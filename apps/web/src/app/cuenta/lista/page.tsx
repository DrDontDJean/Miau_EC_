import type { Metadata } from 'next';
import { Suspense } from 'react';
import { exigirSesion } from '@/lib/cuenta';
import { misDeseos } from '@/lib/deseos';
import { clienteServidor } from '@/lib/supabase-servidor';
import { Lista } from './lista';

export const metadata: Metadata = { title: 'Mi lista de deseos' };

async function Contenido() {
  await exigirSesion('/cuenta/lista');
  return <Lista deseos={await misDeseos(await clienteServidor())} />;
}

/** Tres filas en gris del alto de las de verdad: el pie no salta cuando llega la lista. */
function Esqueleto() {
  return (
    <div role="status" className="mt-4 motion-safe:animate-pulse">
      <span className="sr-only">Cargando su lista…</span>
      {[1, 2, 3].map(n => (
        <div key={n} aria-hidden="true" className="flex gap-3 border-t border-borde py-3">
          <div className="size-16 shrink-0 rounded-lg bg-seccion sm:size-24" />
          <div className="flex-1 space-y-2 py-1">
            <div className="h-4 w-3/4 rounded bg-seccion" />
            <div className="h-6 w-28 rounded bg-seccion" />
            <div className="h-11 w-36 rounded-lg bg-seccion sm:hidden" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function ListaDeDeseos() {
  return (
    <section className="mx-auto max-w-4xl rounded-2xl bg-superficie p-4 sm:p-6">
      <h1 className="text-2xl font-extrabold tracking-tight">Mi lista de deseos</h1>
      <Suspense fallback={<Esqueleto />}>
        <Contenido />
      </Suspense>
    </section>
  );
}
