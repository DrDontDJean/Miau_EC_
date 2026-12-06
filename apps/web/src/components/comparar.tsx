'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSyncExternalStore } from 'react';
import { alternar, leerIds, MAXIMO_COMPARAR, rutaComparar } from '@/lib/comparar';

const CLAVE = 'comparar';
const VACIA: string[] = [];
const oyentes = new Set<() => void>();
let visto: { crudo: string; ids: string[] } = { crudo: '', ids: VACIA };

// Si el navegador no deja usar localStorage (modo privado estricto), la elección dura lo que la página.
let memoria = '';
function leer(): string[] {
  let crudo = memoria;
  try { crudo = localStorage.getItem(CLAVE) ?? ''; } catch { /* se usa la memoria */ }
  if (crudo !== visto.crudo) visto = { crudo, ids: leerIds(crudo) };
  return visto.ids;
}

export function guardarComparacion(ids: string[]) {
  memoria = ids.join(',');
  try { localStorage.setItem(CLAVE, memoria); } catch { /* se usa la memoria */ }
  oyentes.forEach(f => f());
}

function suscribir(f: () => void) {
  oyentes.add(f);
  window.addEventListener('storage', f); // cambios hechos en otra pestaña
  return () => { oyentes.delete(f); window.removeEventListener('storage', f); };
}

const useElegidos = () => useSyncExternalStore(suscribir, leer, () => VACIA);

export function BotonComparar({ id, titulo }: { id: string; titulo: string }) {
  const ids = useElegidos();
  const elegido = ids.includes(id);
  const lleno = !elegido && ids.length >= MAXIMO_COMPARAR;
  return (
    <button
      type="button" aria-pressed={elegido} disabled={lleno} onClick={() => guardarComparacion(alternar(ids, id))}
      aria-label={`Comparar: ${titulo}`} title={lleno ? `Ya eligió ${MAXIMO_COMPARAR}: quite uno para agregar otro` : undefined}
      className="flex min-h-11 w-full items-center gap-2 rounded-md px-1 text-sm font-semibold text-enlace disabled:cursor-not-allowed disabled:text-suave"
    >
      <span aria-hidden="true" className={`grid size-5 shrink-0 place-items-center rounded border ${elegido ? 'border-accion bg-accion text-en-accion' : 'border-borde-control'}`}>
        {elegido && <svg viewBox="0 0 16 16" className="size-3.5 fill-none stroke-current stroke-2"><path d="M3 8.5l3.2 3L13 4.5" strokeLinecap="round" strokeLinejoin="round" /></svg>}
      </span>
      {elegido ? 'En comparación' : 'Comparar'}
    </button>
  );
}

/** Barra fija con lo elegido. No aparece en la propia página de comparación. */
export function BarraComparar() {
  const ids = useElegidos();
  const ruta = usePathname();
  if (ids.length === 0 || ruta === '/comparar') return null;
  return (
    <>
      <div aria-hidden="true" className="h-20" />
      <aside aria-label="Productos para comparar" className="fixed inset-x-0 bottom-0 z-20 border-t border-borde bg-superficie shadow-[0_-4px_16px_rgb(0_0_0/0.15)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <p role="status" className="text-sm font-semibold">
            {ids.length} de {MAXIMO_COMPARAR} para comparar{ids.length < 2 && <span className="font-normal text-suave"> · elija al menos 2</span>}
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={() => guardarComparacion([])} className="min-h-11 rounded-lg border border-borde-control px-4 font-semibold hover:bg-seccion">Vaciar</button>
            {ids.length >= 2 && (
              <Link href={rutaComparar(ids)} className="flex min-h-11 items-center rounded-lg bg-accion px-5 font-bold text-en-accion hover:bg-accion-fuerte">Comparar</Link>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
