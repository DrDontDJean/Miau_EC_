'use client';

import Link from 'next/link';
import { startTransition, useRef, useState, useTransition } from 'react';
import { useFocoConfirmacion } from '@/components/foco-confirmacion';
import { FotoProducto } from '@/components/foto-producto';
import { precio } from '@/components/ofertas';
import { cambioDePrecio, gruposDeDeseos, type Deseo } from '@/lib/deseos';
import { cambiarDeseo, deshacerQuitar } from './acciones';

function Cambio({ deseo }: { deseo: Deseo }) {
  const cambio = cambioDePrecio(deseo);
  if (cambio === null) return null;
  if (cambio < 0) {
    return (
      <span className="flex flex-wrap items-center gap-x-2">
        <span className="inline-block rounded-full bg-cian px-2.5 py-0.5 text-sm font-semibold text-en-cian tabular-nums">Bajó {precio(-cambio)}</span>
        <span className="text-sm text-suave">antes {precio(deseo.precioAlGuardar)}</span>
      </span>
    );
  }
  return <span className="text-sm text-suave">{cambio > 0 ? `Subió ${precio(cambio)}` : 'Sin cambios'}</span>;
}

/** Quitar deja «Deshacer» en el mismo lugar: se recupera sin volver a buscar el producto. */
function Fila({ deseo: d, quitado, alQuitar, alVolver }: {
  deseo: Deseo; quitado: boolean; alQuitar: (d: Deseo) => void; alVolver: (id: string) => void;
}) {
  const [error, setError] = useState<string>();
  const [enviando, iniciar] = useTransition();
  const [alto, setAlto] = useState<number>();
  const fila = useRef<HTMLLIElement>(null);
  const { disparador, panel } = useFocoConfirmacion<HTMLDivElement>(quitado);
  const hayOfertas = d.numTiendas > 0;

  const quitar = () => {
    setError(undefined);
    setAlto(fila.current?.offsetHeight);
    alQuitar(d);
    iniciar(async () => {
      const datos = new FormData();
      datos.set('producto', d.productoId);
      datos.set('quitar', '1');
      const respuesta = await cambiarDeseo({}, datos);
      if (respuesta?.error) startTransition(() => { setError(respuesta.error); alVolver(d.productoId); });
    });
  };
  const deshacer = () => {
    if (enviando) return;
    setError(undefined);
    iniciar(async () => {
      const respuesta = await deshacerQuitar(d.productoId, d.precioAlGuardar, d.guardadoEn);
      startTransition(() => (respuesta?.error ? setError(respuesta.error) : alVolver(d.productoId)));
    });
  };

  return (
    <li ref={fila} className={`relative border-t border-borde ${quitado ? 'flex flex-col' : ''}`} style={quitado ? { minHeight: alto } : undefined}>
      {quitado ? (
        <div ref={panel} className="my-2 grid min-h-20 flex-1 place-items-center rounded-lg bg-seccion p-3 text-center text-sm">
          <div>
            <p role="status">Quitado de su lista.</p>
            <button type="button" aria-disabled={enviando} onClick={deshacer} className="min-h-11 px-2 font-bold text-enlace underline aria-disabled:opacity-60">
              {enviando ? 'Un momento…' : 'Deshacer'}<span className="sr-only">: {d.titulo}</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex gap-3 py-3">
            <div className="size-16 shrink-0 rounded-lg border border-borde bg-white p-1 sm:size-24">
              <FotoProducto src={d.imagen} alt="" loading="lazy" />
            </div>
            <div className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-4">
              <div className="min-w-0 flex-1">
                <h3 className="line-clamp-2 pr-10 font-semibold leading-snug wrap-anywhere">
                  {hayOfertas ? <Link href={`/p/${d.productoId}`} className="hover:underline">{d.titulo}</Link> : d.titulo}
                </h3>
                {!hayOfertas ? <p className="mt-1 text-sm font-semibold text-suave">Sin ofertas en este momento</p>
                  : d.desde === null ? <p className="mt-1 text-sm font-semibold text-suave">Agotado</p>
                  : (
                    <p className="mt-1 flex flex-wrap items-center gap-x-2">
                      <strong className="text-xl font-extrabold tabular-nums">{precio(d.desde)}</strong>
                      <Cambio deseo={d} />
                    </p>
                  )}
              </div>
              {d.barata && d.desde !== null && (
                <a href={d.barata.ir} target="_blank" rel="noopener nofollow"
                  className="mt-2 inline-flex min-h-11 items-center justify-center rounded-lg bg-accion px-3 text-center text-sm font-bold text-en-accion transition-[scale,background-color] duration-150 ease-out hover:bg-accion-fuerte active:scale-[0.97] sm:mt-0 sm:mr-12 sm:w-48">
                  Ir a {d.barata.tienda}<span className="sr-only"> (se abre en otra pestaña)</span>
                </a>
              )}
            </div>
          </div>
          {error && <p role="alert" className="pb-2 text-sm font-semibold text-error">{error}</p>}
          <button ref={disparador} type="button" aria-label={`Quitar de mi lista: ${d.titulo}`} onClick={quitar}
            className="absolute right-0 top-2 grid size-11 place-items-center rounded-full text-suave transition-[scale,background-color] duration-150 ease-out hover:bg-seccion active:scale-95">
            <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4 stroke-current stroke-2"><path d="M4 4l8 8M12 4l-8 8" strokeLinecap="round" /></svg>
          </button>
        </>
      )}
    </li>
  );
}

export function Lista({ deseos }: { deseos: Deseo[] }) {
  const [quitados, setQuitados] = useState<ReadonlyMap<string, Deseo>>(new Map());
  const alQuitar = (d: Deseo) => setQuitados(previos => new Map(previos).set(d.productoId, d));
  const alVolver = (id: string) => setQuitados(previos => {
    const quedan = new Map(previos);
    quedan.delete(id);
    return quedan;
  });

  // Lo quitado sigue en su sitio hasta salir de la página. Si la base lo trae con otra fecha, es que se guardó otra vez.
  const guardados = new Map(deseos.map(d => [d.productoId, d]));
  const fuera = new Map([...quitados].filter(([id, q]) => !guardados.has(id) || guardados.get(id)!.guardadoEn === q.guardadoEn));
  const todos = [...deseos.filter(d => !fuera.has(d.productoId)), ...fuera.values()]
    .sort((a, b) => b.guardadoEn.localeCompare(a.guardadoEn) || a.productoId.localeCompare(b.productoId));
  const cuantos = todos.length - fuera.size;

  if (todos.length === 0) {
    return (
      <p className="mt-4 max-w-[60ch] text-suave">
        Todavía no ha guardado productos. Abra uno y pulse «Guardar en mi lista».{' '}
        <Link href="/" className="font-semibold text-enlace underline">Buscar productos</Link>
      </p>
    );
  }
  return (
    <>
      <p className="mt-1 text-suave">{cuantos === 1 ? '1 producto' : `${cuantos} productos`}</p>
      {gruposDeDeseos(todos).map(g => {
        const enGrupo = g.deseos.filter(d => !fuera.has(d.productoId)).length;
        return (
          <section key={g.nombre} className="mt-5">
            <h2 className="mb-2 text-lg font-bold">{g.nombre} <span className="font-semibold text-suave">({enGrupo})</span></h2>
            <ul>
              {g.deseos.map(d => (
                <Fila key={d.productoId} deseo={d} quitado={fuera.has(d.productoId)} alQuitar={alQuitar} alVolver={alVolver} />
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
