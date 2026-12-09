import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Privacidad', description: 'Qué registra DecideAquí cuando usted va a una tienda.' };

// Describe lo que hacen /ir/[id], registrar_salida y /cuenta/* (incluidos el nombre, la descarga de datos y la lista
// de deseos, migración 3700): nada más.
export default function Privacidad() {
  return (
    <section className="max-w-3xl rounded-2xl bg-superficie p-6 sm:p-8">
      <h1 className="text-3xl font-extrabold tracking-tight">Privacidad</h1>
      <p className="mt-4 max-w-[65ch]">
        Buscar y comparar en DecideAquí no pide registro: no hace falta una cuenta para eso. Si usted decide crear una,
        esto es lo que guardamos y para qué.
      </p>
      <h2 className="mt-8 text-xl font-bold">Al ir a una tienda</h2>
      <p className="mt-2 max-w-[65ch]">
        Al pulsar «Ver oferta» o «Ir a» una tienda, se registra la visita de forma anónima antes de abrir la página de la tienda.
      </p>
      <ul className="mt-2 flex max-w-[65ch] list-disc flex-col gap-1 pl-5">
        <li>La oferta, la tienda y el producto que abrió.</li>
        <li>El precio que se mostraba en ese momento y la fecha.</li>
        <li>Un código anónimo que cambia cada día. No contiene su dirección IP ni permite identificarle.</li>
      </ul>
      <p className="mt-2 max-w-[65ch]">
        Esto sirve para saber cuántas visitas recibe cada tienda desde DecideAquí. El enlace a la tienda lleva la marca <code className="rounded bg-seccion px-1 text-sm">utm_source=decideaqui</code> para que la tienda sepa de dónde llega la visita.
      </p>
      <h2 className="mt-8 text-xl font-bold">Al buscar</h2>
      <p className="mt-2 max-w-[65ch]">
        También se registra, de forma anónima, el texto que usted escribe para buscar y cuántos resultados encontró.
        No se guarda su dirección IP ni ningún otro dato que le identifique. Esto sirve para saber qué busca la gente
        en DecideAquí; se borra solo a los 90 días.
      </p>
      <h2 className="mt-8 text-xl font-bold">Al comparar productos</h2>
      <p className="mt-2 max-w-[65ch]">Los productos que elige para comparar se anotan solo en su navegador. No pide cuenta.</p>
      <h2 className="mt-8 text-xl font-bold">Si crea una cuenta</h2>
      <p className="mt-2 max-w-[65ch]">Una cuenta guarda:</p>
      <ul className="mt-2 flex max-w-[65ch] list-disc flex-col gap-1 pl-5">
        <li>Su correo electrónico.</li>
        <li>El nombre que usted escriba.</li>
        <li>La fecha en que creó la cuenta.</li>
        <li>La fecha de su último ingreso.</li>
        <li>Su lista de deseos: los productos que guarde, cuándo los guardó y el precio que tenían.</li>
      </ul>
      <p className="mt-2 max-w-[65ch]">
        La lista no se muestra a otras personas. Puede quitar productos cuando quiera, o borrar la cuenta desde{' '}
        <Link href="/cuenta" className="font-semibold text-enlace underline">Mi cuenta</Link>: eso elimina su correo, su
        nombre, su lista y sus datos de acceso de inmediato, sin que quede un registro con su identidad. Desde la misma
        página puede descargar una copia de todo lo anterior. La apariencia que elija (clara u oscura) se anota solo en su
        navegador.
      </p>
      <p className="mt-8">
        <Link href="/" className="inline-flex min-h-11 items-center font-semibold text-enlace underline">Volver al inicio</Link>
      </p>
    </section>
  );
}
