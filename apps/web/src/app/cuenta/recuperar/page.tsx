import type { Metadata } from 'next';
import { FormularioRecuperar } from './formulario';

export const metadata: Metadata = { title: 'Recuperar contraseña' };

export default function RecuperarCuenta() {
  return (
    <section className="mx-auto max-w-md rounded-2xl bg-superficie p-6 sm:p-8">
      <h1 className="text-2xl font-extrabold tracking-tight">Recuperar contraseña</h1>
      <p className="mt-2 text-suave">Le enviamos un enlace a su correo para elegir una contraseña nueva.</p>
      <FormularioRecuperar />
    </section>
  );
}
