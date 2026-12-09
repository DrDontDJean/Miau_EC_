// Las filas de «Mi cuenta». Sin estado: sirven en el servidor y en los componentes de cliente.
import Link from 'next/link';

export const ICONOS = {
  persona: 'M12 12a4 4 0 1 0 0-8a4 4 0 0 0 0 8M4 21a8 8 0 0 1 16 0',
  correo: 'M3 6h18v12H3zM3 7l9 6 9-6',
  corazon: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  calendario: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4',
  sol: 'M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8M12 3v2M12 19v2M3 12h2M19 12h2M6 6l1 1M17 17l1 1M18 6l-1 1M7 17l-1 1',
  bajar: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  escudo: 'M12 3l7 3v5c0 5-3.5 8-7 10-3.5-2-7-5-7-10V6z',
  salir: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9',
} as const;

export const FILA = 'flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors sm:px-6';
const PULSABLE = `${FILA} cursor-pointer hover:bg-seccion focus-visible:-outline-offset-2`;

export function Flecha({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`size-5 shrink-0 fill-none stroke-current text-suave ${className}`} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

function Icono({ d }: { d: string }) {
  return (
    <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-resalte">
      <svg viewBox="0 0 24 24" className="size-5 fill-none stroke-current" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
    </span>
  );
}

type Texto = { titulo: string; detalle?: React.ReactNode; icono?: keyof typeof ICONOS };

/** Con icono, el título manda (como en los ajustes del teléfono); sin él, el título es el rótulo y manda el dato. */
export function Cuerpo({ titulo, detalle, icono }: Texto) {
  return (
    <>
      {icono && <Icono d={ICONOS[icono]} />}
      <span className="flex min-w-0 flex-1 flex-col wrap-anywhere">
        <span className={icono ? 'font-semibold' : 'text-sm font-semibold text-suave'}>{titulo}</span>
        {detalle != null && <span className={icono ? 'text-sm text-suave' : ''}>{detalle}</span>}
      </span>
    </>
  );
}

export function FilaDato(texto: Texto) {
  return <div className={FILA}><Cuerpo {...texto} /></div>;
}

export function FilaEnlace({ href, ...texto }: Texto & { href: string }) {
  return (
    <Link href={href} className={PULSABLE}>
      <Cuerpo {...texto} />
      <Flecha />
    </Link>
  );
}

/** Se abre en el sitio, sin cambiar de página. `details` ya trae el teclado y el aviso al lector de pantalla. */
export function FilaDesplegable({ children, ...texto }: Texto & { children: React.ReactNode }) {
  return (
    <details className="group">
      <summary className={`${PULSABLE} list-none [&::-webkit-details-marker]:hidden`}>
        <Cuerpo {...texto} />
        <Flecha className="transition-transform duration-150 ease-out group-open:rotate-90" />
      </summary>
      <div className="px-4 pt-2 pb-5 sm:px-6">{children}</div>
    </details>
  );
}
