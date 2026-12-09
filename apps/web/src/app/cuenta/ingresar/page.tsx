import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { usuarioActual } from '@/lib/cuenta';
import { rutaInternaSegura } from '@/lib/rutas';
import { FormularioCuentaIngreso } from './formulario';

export const metadata: Metadata = { title: 'Ingresar' };

/** Lo que dejó `/auth/confirm` cuando el enlace del correo no pudo abrir la sesión por sí solo. */
const AVISOS: Record<string, string> = {
  confirmado: 'Su correo quedó confirmado. Ingrese con su contraseña.',
  'correo-falta-otro': 'Anotado. Falta confirmar en el otro correo para que el cambio quede hecho.',
  'mismo-navegador': 'Para cambiar la contraseña, pida un enlace nuevo y ábralo en el mismo navegador donde lo pidió.',
};

async function Contenido({ searchParams }: { searchParams: PageProps<'/cuenta/ingresar'>['searchParams'] }) {
  const parametros = await searchParams;
  const volver = rutaInternaSegura(typeof parametros?.volver === 'string' ? parametros.volver : null);
  if (await usuarioActual()) redirect(volver);
  const aviso =
    parametros?.error === 'enlace-invalido'
      ? 'Ese enlace ya venció o no es válido. Pida uno nuevo si lo necesita.'
      : typeof parametros?.aviso === 'string' && Object.hasOwn(AVISOS, parametros.aviso)
        ? AVISOS[parametros.aviso]
        : null;
  return (
    <>
      {aviso && (
        <p role="alert" className="mt-4 rounded-lg bg-resalte p-3 text-sm font-semibold">
          {aviso}
        </p>
      )}
      <FormularioCuentaIngreso volver={volver} />
    </>
  );
}

export default function IngresarCuenta(props: PageProps<'/cuenta/ingresar'>) {
  return (
    <section className="mx-auto max-w-md rounded-2xl bg-superficie p-6 sm:p-8">
      <h1 className="text-2xl font-extrabold tracking-tight">Ingresar</h1>
      <p className="mt-2 text-suave">Para ver y gestionar su cuenta.</p>
      <Suspense>
        <Contenido searchParams={props.searchParams} />
      </Suspense>
    </section>
  );
}
