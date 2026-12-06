// Lo que se le agrega a cada tarjeta de producto: corazón de la lista de deseos y casilla de comparar. Es de servidor y
// va aparte de ofertas.tsx para que la tarjeta no arrastre la sesión a quien solo quiere dibujarla.
import Link from 'next/link';
import { cache, Suspense } from 'react';
import { usuarioActual } from '@/lib/cuenta';
import { misDeseos } from '@/lib/deseos';
import { clienteServidor } from '@/lib/supabase-servidor';
import { BotonCorazon } from './boton-corazon';
import { BotonComparar } from './comparar';
import { CLASE_CORAZON_TARJETA, Corazon } from './corazon';
import type { DatosTarjeta } from './ofertas';

/** Los ids guardados, una sola consulta por página aunque haya 24 tarjetas; null si nadie ingresó. */
const guardados = cache(async (): Promise<Set<string> | null> => {
  if (!(await usuarioActual())) return null;
  const lista = await misDeseos(await clienteServidor()).catch(() => []);
  return new Set(lista.map(d => d.productoId));
});

async function CorazonTarjeta({ id, titulo }: { id: string; titulo: string }) {
  const ids = await guardados();
  if (!ids) {
    return (
      <Link href={`/cuenta/ingresar?volver=${encodeURIComponent(`/p/${id}`)}`} aria-label={`Guardar en mi lista: ${titulo}`} title="Guardar en mi lista" className={CLASE_CORAZON_TARJETA}>
        <Corazon />
      </Link>
    );
  }
  return <BotonCorazon productoId={id} titulo={titulo} guardado={ids.has(id)} />;
}

export const accionesTarjeta = {
  esquina: (p: DatosTarjeta) => <Suspense fallback={null}><CorazonTarjeta id={p.id} titulo={p.titulo} /></Suspense>,
  pie: (p: DatosTarjeta) => <BotonComparar id={p.id} titulo={p.titulo} />,
};
