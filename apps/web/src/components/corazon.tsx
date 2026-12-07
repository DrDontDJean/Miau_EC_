// Sin 'use client': lo usan la cabecera y el botón de la ficha (servidor) y el formulario (navegador).
export const CLASE_DESEO = 'flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-borde-control px-4 font-bold transition-colors hover:bg-seccion disabled:opacity-50';

// La foto de la tarjeta siempre es blanca, también con el tema oscuro.
export const CLASE_CORAZON_TARJETA = 'sobre-foto grid size-11 place-items-center rounded-full border border-[#dde1e6] bg-white text-[#346a8f] shadow-sm transition-colors hover:bg-[#e7f6fa] disabled:opacity-60';

export function Corazon({ lleno = false }: { lleno?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`size-5 shrink-0 stroke-current ${lleno ? 'fill-current' : 'fill-none'}`} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 20s-7.5-4.6-9.2-9.4C1.6 7.2 3.8 4 7.2 4c2 0 3.7 1 4.8 2.7C13.1 5 14.8 4 16.8 4c3.4 0 5.6 3.2 4.4 6.6C19.5 15.4 12 20 12 20z" />
    </svg>
  );
}
