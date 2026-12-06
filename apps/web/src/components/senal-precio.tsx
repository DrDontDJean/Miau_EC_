import type { SenalPrecio } from '@/lib/ofertas';
import { precio } from './ofertas';

/** «Precio más bajo en 30 días» y sus contrarios, calculado con el historial guardado. */
export function SenalDePrecio({ senal }: { senal: SenalPrecio | null }) {
  if (!senal) return null;
  if (senal.tipo === 'minimo') {
    return <p className="mt-2 w-fit rounded-md bg-resalte px-2.5 py-1 text-sm font-bold">Precio más bajo en {senal.dias} días</p>;
  }
  return (
    <p className="mt-2 text-sm text-suave">
      {senal.tipo === 'sin_cambios'
        ? `Sin rebajas en los últimos ${senal.dias} días`
        : `En los últimos ${senal.dias} días llegó a estar en ${precio(senal.minimo)}`}
    </p>
  );
}
