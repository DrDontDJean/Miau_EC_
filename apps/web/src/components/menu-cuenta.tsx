'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { cerrarSesion } from '@/app/cuenta/acciones';
import { Avatar } from './cuenta-piezas';

export type PersonaMenu = { nombre?: string; correo: string };

const ENTRADA = 'flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left font-semibold hover:bg-seccion [--foco:var(--texto)]';

function Icono({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 shrink-0 fill-none stroke-current" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

/** El círculo de la cuenta en la cabecera de la computadora, con su menú corto. */
export function MenuCuenta({ persona, actual }: { persona: PersonaMenu; actual: boolean }) {
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const disparador = useRef<HTMLButtonElement>(null);
  const id = useId();
  // Estando ya en la cuenta, un enlace normal avisa del cambio de ancla (`hashchange`); el de Next no.
  const Seguridad = actual ? 'a' : Link;

  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: PointerEvent) => { if (!caja.current?.contains(e.target as Node)) setAbierto(false); };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setAbierto(false);
      disparador.current?.focus();
    };
    document.addEventListener('pointerdown', fuera);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', fuera); document.removeEventListener('keydown', escape); };
  }, [abierto]);

  return (
    <div ref={caja} className="relative flex min-h-12 min-w-19 items-center justify-center"
      onBlur={e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setAbierto(false); }}>
      <button ref={disparador} type="button" onClick={() => setAbierto(v => !v)} aria-expanded={abierto} aria-controls={id}
        aria-label={`Su cuenta: ${persona.nombre ?? persona.correo}`}
        className="grid size-11 place-items-center rounded-full transition-[background-color,scale] duration-150 ease-out hover:bg-cabecera-fuerte active:scale-[0.97]">
        <Avatar nombre={persona.nombre} correo={persona.correo} className={`size-9 ring-2 ${actual || abierto ? 'ring-white' : 'ring-white/50'}`} />
      </button>
      {abierto && (
        <div id={id} onClick={e => { if ((e.target as HTMLElement).closest('a')) setAbierto(false); }}
          className="absolute top-full right-0 z-40 mt-2 w-72 origin-top-right rounded-2xl border border-borde bg-superficie p-2 text-base text-texto shadow-xl transition-[opacity,scale] duration-150 ease-out motion-reduce:transition-none starting:scale-96 starting:opacity-0">
          <div className="flex items-center gap-3 px-2 pt-1 pb-3">
            <Avatar nombre={persona.nombre} correo={persona.correo} />
            <p className="min-w-0 wrap-anywhere">
              {persona.nombre && <span className="block font-bold">{persona.nombre}</span>}
              <span className="block text-sm text-suave">{persona.correo}</span>
            </p>
          </div>
          <ul className="border-t border-borde pt-2">
            <li><Link href="/cuenta" className={ENTRADA}><Icono d="M12 12a4 4 0 1 0 0-8a4 4 0 0 0 0 8M4 21a8 8 0 0 1 16 0" />Mi cuenta</Link></li>
            <li><Link href="/cuenta/lista" className={ENTRADA}><Icono d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />Mi lista de deseos</Link></li>
            <li><Seguridad href="/cuenta#seguridad" className={ENTRADA}><Icono d="M6 11h12v10H6zM8 11V8a4 4 0 0 1 8 0v3" />Seguridad</Seguridad></li>
          </ul>
          <form action={cerrarSesion} className="mt-2 border-t border-borde pt-2">
            <button type="submit" className={ENTRADA}><Icono d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9" />Cerrar sesión</button>
          </form>
        </div>
      )}
    </div>
  );
}
