'use client';

import { useActionState } from 'react';
import { cambiarDeseo, type EstadoDeseo } from './acciones';

export function QuitarDeseo({ productoId, titulo }: { productoId: string; titulo: string }) {
  const [estado, accion, enviando] = useActionState<EstadoDeseo, FormData>(cambiarDeseo, {});
  return (
    <form action={accion} className="mt-2">
      <input type="hidden" name="producto" value={productoId} />
      <input type="hidden" name="quitar" value="1" />
      <button type="submit" disabled={enviando} aria-label={`Quitar de mi lista: ${titulo}`}
        className="min-h-11 rounded-lg border border-borde-control px-4 text-sm font-semibold transition-colors hover:bg-seccion disabled:opacity-50">
        {enviando ? 'Quitando…' : 'Quitar'}
      </button>
      {estado.error && <p role="alert" className="mt-2 text-sm font-semibold text-[#b42318]">{estado.error}</p>}
    </form>
  );
}
