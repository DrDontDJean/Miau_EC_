'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { cambiarDeseo, type EstadoDeseo } from '@/app/cuenta/lista/acciones';
import { CLASE_DESEO, Corazon } from './corazon';

export function FormularioDeseo({ productoId, guardado }: { productoId: string; guardado: boolean }) {
  const [estado, accion, enviando] = useActionState<EstadoDeseo, FormData>(cambiarDeseo, {});
  return (
    <div className="mt-3 flex flex-col gap-2">
      <form action={accion}>
        <input type="hidden" name="producto" value={productoId} />
        {guardado && <input type="hidden" name="quitar" value="1" />}
        <button type="submit" disabled={enviando} className={CLASE_DESEO}>
          <Corazon lleno={guardado} />
          {enviando ? (guardado ? 'Quitando…' : 'Guardando…') : guardado ? 'Quitar de mi lista' : 'Guardar en mi lista'}
        </button>
      </form>
      {guardado && (
        <p role="status" className="text-center text-sm">
          Está en su lista. <Link href="/cuenta/lista" className="font-semibold text-enlace underline">Ver mi lista</Link>
        </p>
      )}
      {estado.error && <p role="alert" className="text-sm font-semibold text-[#b42318]">{estado.error}</p>}
    </div>
  );
}
