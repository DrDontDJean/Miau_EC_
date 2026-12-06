'use client';

import { useRouter } from 'next/navigation';
import { guardarComparacion } from '@/components/comparar';
import { rutaComparar } from '@/lib/comparar';

const BOTON = 'min-h-11 rounded-lg border border-borde-control px-3 text-sm font-semibold transition-colors hover:bg-seccion';

export function QuitarDeComparacion({ id, ids, titulo }: { id: string; ids: string[]; titulo: string }) {
  const router = useRouter();
  return (
    <button type="button" aria-label={`Quitar de la comparación: ${titulo}`} className={`mt-2 ${BOTON}`}
      onClick={() => {
        const quedan = ids.filter(x => x !== id);
        guardarComparacion(quedan);
        router.replace(rutaComparar(quedan), { scroll: false });
      }}>
      Quitar
    </button>
  );
}

export function VaciarComparacion() {
  return <button type="button" className={`mt-4 ${BOTON}`} onClick={() => guardarComparacion([])}>Vaciar la selección</button>;
}
