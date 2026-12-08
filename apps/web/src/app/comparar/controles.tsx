'use client';

import { useRouter } from 'next/navigation';
import { guardarComparacion } from '@/components/comparar';
import { rutaComparar } from '@/lib/comparar';

/** La «×» sobre la foto de cada producto comparado. */
export function QuitarDeComparacion({ id, ids, titulo }: { id: string; ids: string[]; titulo: string }) {
  const router = useRouter();
  return (
    <button type="button" aria-label={`Quitar de la comparación: ${titulo}`}
      className="group absolute right-0 top-0 grid size-11 place-items-center transition-[scale] duration-150 ease-out active:scale-95"
      onClick={() => {
        const quedan = ids.filter(x => x !== id);
        guardarComparacion(quedan);
        router.replace(rutaComparar(quedan), { scroll: false });
      }}>
      <span className="grid size-7 place-items-center rounded-full border border-borde bg-superficie text-suave group-hover:bg-seccion">
        <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3 stroke-current stroke-2"><path d="M4 4l8 8M12 4l-8 8" strokeLinecap="round" /></svg>
      </span>
    </button>
  );
}

export function VaciarComparacion() {
  return (
    <button type="button" className="mt-4 min-h-11 rounded-lg border border-borde-control px-3 text-sm font-semibold transition-colors hover:bg-seccion"
      onClick={() => guardarComparacion([])}>
      Vaciar la selección
    </button>
  );
}
