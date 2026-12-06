'use client';

import { useActionState } from 'react';
import { cambiarDeseo, type EstadoDeseo } from '@/app/cuenta/lista/acciones';
import { CLASE_CORAZON_TARJETA, Corazon } from './corazon';

/** Corazón sobre la foto de una tarjeta. Se pinta al momento y la base confirma al terminar. */
export function BotonCorazon({ productoId, titulo, guardado }: { productoId: string; titulo: string; guardado: boolean }) {
  const [estado, accion, enviando] = useActionState<EstadoDeseo, FormData>(cambiarDeseo, {});
  const texto = `${guardado ? 'Quitar de mi lista' : 'Guardar en mi lista'}: ${titulo}`;
  return (
    <form action={accion} className="flex flex-col items-end">
      <input type="hidden" name="producto" value={productoId} />
      {guardado && <input type="hidden" name="quitar" value="1" />}
      <button type="submit" disabled={enviando} aria-label={texto} title={guardado ? 'Quitar de mi lista' : 'Guardar en mi lista'} className={CLASE_CORAZON_TARJETA}>
        <Corazon lleno={enviando ? !guardado : guardado} />
      </button>
      {estado.error && <p role="alert" className="mt-1 max-w-40 rounded-md bg-white p-2 text-xs font-semibold text-[#b42318] shadow">{estado.error}</p>}
    </form>
  );
}
