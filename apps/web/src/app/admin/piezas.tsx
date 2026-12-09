// Piezas que comparten las pestañas del panel.
import type { Grupo } from '@/lib/panel';

/** Encabezado de columna: una raya firme debajo, sin caja alrededor. */
export const CABEZA = 'border-b border-texto pb-2 text-xs font-normal text-suave';
export const FILA = 'border-b border-borde';
export const COLUMNAS_PRODUCTO = 'lg:grid-cols-[minmax(0,1fr)_5rem_7rem_1rem]';

const BOTON = 'flex min-h-11 items-center justify-center rounded-md px-4 font-semibold transition-[scale,background-color] duration-150 ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50';
export const PRINCIPAL = `${BOTON} bg-accion text-en-accion hover:bg-accion-fuerte`;
export const SEGUNDO = `${BOTON} border border-borde-control hover:bg-seccion`;
/** text-base: con menos de 16 px el teléfono amplía la página al tocar el campo. */
export const CAMPO = 'min-h-11 w-full min-w-0 rounded-md border border-borde-control bg-superficie px-3 text-base placeholder:text-suave';

const PUNTO: Record<Grupo, string> = { falla: 'bg-error', revisar: 'bg-aviso', bien: 'bg-exito', pausada: 'border-2 border-suave' };

/** El estado delante de un nombre. Siempre va junto a palabras (visibles o solo para lectores de pantalla). */
export function Punto({ grupo }: { grupo: Grupo }) {
  return <span aria-hidden="true" className={`mr-2.5 inline-block size-2.5 rounded-full ${PUNTO[grupo]}`} />;
}

export function Chip({ grupo, children }: { grupo: Grupo; children: React.ReactNode }) {
  const color = { falla: 'text-error', revisar: 'text-texto', bien: 'text-exito', pausada: 'text-suave' }[grupo];
  return (
    <span className={`inline-flex shrink-0 items-center whitespace-nowrap text-sm font-bold ${color}`}>
      <Punto grupo={grupo} />{children}
    </span>
  );
}

/** Las lecturas, de la más vieja a la más nueva. La altura repite lo que dice el color. */
export function Tira({ estados, grande }: { estados: string[]; grande?: boolean }) {
  if (!estados.length) return <span className="text-sm text-suave">Sin lecturas</span>;
  const serie = [...estados].reverse();
  const cuenta = (...e: string[]) => serie.filter(x => e.includes(x)).length;
  return (
    <span role="img" aria-label={`Últimas ${serie.length} lecturas: ${cuenta('ok')} bien, ${cuenta('parcial')} a medias, ${cuenta('fallida', 'sin_permiso')} fallidas`}
      className={`inline-flex items-end gap-0.5 ${grande ? 'h-8' : 'h-5'}`}>
      {serie.map((e, i) => (
        <span key={i} className={`rounded-[2px] ${grande ? 'w-3' : 'w-1.5'} ${
          e === 'ok' ? 'h-2/5 bg-exito/55' : e === 'parcial' ? 'h-7/10 bg-aviso' : e === 'en_curso' ? 'h-2/5 bg-borde-control' : 'h-full bg-error'}`} />
      ))}
    </span>
  );
}

export function Chevron({ abierto }: { abierto: boolean }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={`size-4 shrink-0 fill-none stroke-current stroke-2 transition-transform duration-150 ease-out motion-reduce:transition-none ${abierto ? 'rotate-90' : ''}`}>
      <path d="M6 3l5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Las vistas de una lista, como pestañas subrayadas. */
export function Filtros<T extends string>({ opciones, activo, elegir }: {
  opciones: readonly (readonly [T, string, number])[]; activo: T; elegir: (v: T) => void;
}) {
  return (
    <div role="group" aria-label="Filtrar" className="sin-barra flex gap-5 overflow-x-auto border-b border-borde">
      {opciones.map(([v, nombre, cuantos]) => (
        <button key={v} type="button" aria-pressed={activo === v} onClick={() => elegir(v)}
          className={`min-h-11 shrink-0 whitespace-nowrap border-b-[3px] text-sm font-bold ${activo === v ? 'border-borde-accion' : 'border-transparent text-suave hover:text-texto'}`}>
          {nombre} <span className="tabular-nums">{cuantos}</span>
        </button>
      ))}
    </div>
  );
}

export function Aviso({ estado }: { estado: { error?: string; mensaje?: string } }) {
  if (estado.error) return <p role="alert" className="text-sm font-semibold text-error">{estado.error}</p>;
  if (estado.mensaje) return <p role="status" className="text-sm font-semibold text-exito">{estado.mensaje}</p>;
  return null;
}
