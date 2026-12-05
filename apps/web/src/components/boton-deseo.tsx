import Link from 'next/link';
import { usuarioActual } from '@/lib/cuenta';
import { esDeseo } from '@/lib/deseos';
import { clienteServidor } from '@/lib/supabase-servidor';
import { CLASE_DESEO, Corazon } from './corazon';
import { FormularioDeseo } from './formulario-deseo';

/** Botón de la ficha. Lee la sesión, así que va dentro de su propio Suspense: el resto de la ficha sigue en caché. */
export async function BotonDeseo({ productoId }: { productoId: string }) {
  if (!(await usuarioActual())) {
    return (
      <Link href={`/cuenta/ingresar?volver=${encodeURIComponent(`/p/${productoId}`)}`} className={`mt-3 ${CLASE_DESEO}`}>
        <Corazon />
        Guardar en mi lista
      </Link>
    );
  }
  // Si la consulta falla, se ofrece guardar: guardar dos veces no cambia nada.
  const guardado = await esDeseo(await clienteServidor(), productoId).catch(() => false);
  return <FormularioDeseo productoId={productoId} guardado={guardado} />;
}
