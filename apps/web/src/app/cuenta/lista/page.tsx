import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { precio } from '@/components/ofertas';
import { exigirSesion } from '@/lib/cuenta';
import { cambioDePrecio, misDeseos, type Deseo } from '@/lib/deseos';
import { diaCorto } from '@/lib/fechas';
import { clienteServidor } from '@/lib/supabase-servidor';
import { QuitarDeseo } from './quitar';

export const metadata: Metadata = { title: 'Mi lista de deseos' };

function Cambio({ deseo }: { deseo: Deseo }) {
  const cambio = cambioDePrecio(deseo);
  if (cambio === null) return null;
  if (cambio < 0) {
    return (
      <p className="mt-1 text-sm">
        <span className="mr-2 inline-block rounded-full bg-cian px-2.5 py-0.5 font-semibold text-en-cian">Bajó {precio(-cambio)}</span>
        <span className="text-suave">Lo guardó a {precio(deseo.precioAlGuardar)}</span>
      </p>
    );
  }
  return (
    <p className="mt-1 text-sm text-suave">
      {cambio > 0 ? `Subió ${precio(cambio)}: lo guardó a ${precio(deseo.precioAlGuardar)}` : 'Mismo precio que cuando lo guardó'}
    </p>
  );
}

function Fila({ deseo: d }: { deseo: Deseo }) {
  const hayOfertas = d.numTiendas > 0;
  return (
    <li className="flex gap-4 py-4">
      <div className="size-20 shrink-0 rounded-lg border border-borde bg-white p-1 sm:size-28">
        {d.imagen && <img src={d.imagen} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-full object-contain" />}
      </div>
      <div className="min-w-0 flex-1">
        <h2 className="font-semibold leading-snug wrap-anywhere">
          {hayOfertas ? <Link href={`/p/${d.productoId}`} className="hover:underline">{d.titulo}</Link> : d.titulo}
        </h2>
        {!hayOfertas ? <p className="mt-1 text-sm font-semibold text-suave">Sin ofertas en este momento</p>
          : d.desde === null ? <p className="mt-1 text-sm font-semibold text-suave">Agotado</p>
          : (
            <p className="mt-1 flex flex-wrap items-baseline gap-x-1.5">
              {d.numTiendas > 1 && <span className="text-sm text-suave">desde</span>}
              <strong className="text-xl font-extrabold tabular-nums">{precio(d.desde)}</strong>
              <span className="text-sm text-suave">{d.numTiendas > 1 ? `en ${d.numTiendas} tiendas` : 'en 1 tienda'}</span>
            </p>
          )}
        <Cambio deseo={d} />
        <p className="mt-1 text-xs text-suave">Guardado el {diaCorto(d.guardadoEn)}</p>
        <QuitarDeseo productoId={d.productoId} titulo={d.titulo} />
      </div>
    </li>
  );
}

async function Contenido() {
  await exigirSesion('/cuenta/lista');
  const deseos = await misDeseos(await clienteServidor());
  if (deseos.length === 0) {
    return (
      <p className="mt-4 max-w-[60ch] text-suave">
        Todavía no ha guardado productos. Abra uno y pulse «Guardar en mi lista».{' '}
        <Link href="/" className="font-semibold text-enlace underline">Buscar productos</Link>
      </p>
    );
  }
  const bajaron = deseos.filter(d => (cambioDePrecio(d) ?? 0) < 0).length;
  return (
    <>
      <p className="mt-2 text-suave">
        {deseos.length === 1 ? '1 producto' : `${deseos.length} productos`}
        {bajaron > 0 && ` · ${bajaron === 1 ? '1 bajó' : `${bajaron} bajaron`} de precio desde que ${bajaron === 1 ? 'lo' : 'los'} guardó`}
      </p>
      <ul className="mt-4 divide-y divide-borde">
        {deseos.map(d => <Fila key={d.productoId} deseo={d} />)}
      </ul>
    </>
  );
}

export default function ListaDeDeseos() {
  return (
    <section className="mx-auto max-w-3xl rounded-2xl bg-superficie p-5 sm:p-8">
      <h1 className="text-2xl font-extrabold tracking-tight">Mi lista de deseos</h1>
      <Suspense fallback={<p className="mt-4 text-suave">Cargando…</p>}>
        <Contenido />
      </Suspense>
    </section>
  );
}
