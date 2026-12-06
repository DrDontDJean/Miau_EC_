import type { Metadata } from 'next';
import { Hanken_Grotesk } from 'next/font/google';
import Link from 'next/link';
import { Suspense } from 'react';
import { Buscador, FormularioBusqueda, Pestanas } from '@/components/buscador';
import { BarraComparar } from '@/components/comparar';
import { Corazon } from '@/components/corazon';
import { usuarioActual } from '@/lib/cuenta';
import { tiendasActivas } from '@/lib/datos';
import { diaCorto, horaCorta } from '@/lib/fechas';
import { RAPIDAS } from '@/lib/rapidas';
import './globals.css';

const fuente = Hanken_Grotesk({ variable: '--fuente', subsets: ['latin'] });

export const metadata: Metadata = {
  title: { default: 'DecideAquí · Comparador de precios de tiendas de Ecuador', template: '%s · DecideAquí' },
  description: 'Compare precios entre tiendas online de Ecuador y vaya directo a la tienda más conveniente.',
};

/** Franja de hechos verificables (sin envíos ni reseñas: solo lo que DecideAquí puede comprobar). */
async function FranjaHechos({ claseFondo }: { claseFondo: string }) {
  // Está en el layout: si la base no responde, la franja usa su texto genérico en vez de tumbar todas las páginas
  // (error.tsx no cubre el layout que lo contiene).
  const tiendas = await tiendasActivas().catch((e: unknown) => { console.error('franja de hechos', e); return []; });
  const ultima = tiendas.map(t => t.ultima_lectura_ok).filter((f): f is string => f !== null).sort().at(-1);
  const hechos = [
    { texto: ultima ? `Precios actualizados el ${diaCorto(ultima)}, ${horaCorta(ultima)}` : 'Precios actualizados cada día', d: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0a9 9 0 0 1 18 0' },
    { texto: 'Precios oficiales de cada tienda', d: 'M3 9l2-5h14l2 5M4 9v11h16V9M3 9h18' },
    { texto: 'Sin resultados pagados', d: 'M12 3l7 3v6c0 4-3 7-7 9c-4-2-7-5-7-9V6z' },
  ];
  return (
    <div className={claseFondo}>
      <ul className="sin-barra mx-auto flex max-w-6xl gap-x-8 overflow-x-auto px-4 py-2 text-xs font-semibold uppercase tracking-wide sm:justify-center">
        {hechos.map(h => (
          <li key={h.texto} className="flex shrink-0 items-center gap-2 whitespace-nowrap">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 fill-none stroke-current" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d={h.d} /></svg>
            {h.texto}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Lee la sesión de Supabase Auth: va en su propio Suspense para que el resto de la cabecera siga estática. */
async function AccesoCuenta() {
  const usuario = await usuarioActual();
  if (usuario) {
    return (
      <>
      <Link href="/cuenta/lista" className="flex min-h-11 min-w-11 items-center justify-center gap-2 font-semibold hover:underline">
        <Corazon />
        <span className="sr-only sm:not-sr-only">Mi lista</span>
      </Link>
      <Link href="/cuenta" className="flex min-h-11 items-center gap-2 font-semibold hover:underline">
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 fill-none stroke-current" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M12 12a4 4 0 1 0 0-8a4 4 0 0 0 0 8M4 21a8 8 0 0 1 16 0" /></svg>
        <span className="hidden sm:inline">{usuario.correo}</span>
        <span className="sm:hidden">Mi cuenta</span>
      </Link>
      </>
    );
  }
  return (
    <Link href="/cuenta/ingresar" className="flex min-h-11 items-center gap-2 font-semibold hover:underline">
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 fill-none stroke-current" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M12 12a4 4 0 1 0 0-8a4 4 0 0 0 0 8M4 21a8 8 0 0 1 16 0" /></svg>
      Ingresar
    </Link>
  );
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="es-EC" className={`${fuente.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col font-sans">
        <header className="en-cabecera top-0 z-10 bg-cabecera text-en-cabecera sm:sticky">
          <FranjaHechos claseFondo="bg-cabecera-fuerte text-en-cabecera-suave" />
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-2 px-4 py-3">
            <div className="flex items-center gap-4">
              <Link href="/" className="flex h-11 items-center text-2xl font-extrabold tracking-tight whitespace-nowrap">
                Decide<span className="ml-0.5 rounded-md bg-cian px-1.5 text-en-cian">Aquí</span>
              </Link>
              {/* Logo de Bi-DATA en blanco: el gris y el cian originales no se leen sobre el acero. */}
              <span aria-hidden="true" className="hidden h-7 w-px bg-white/30 md:block" />
              <img src="/marca/bidata.png" alt="Bi-DATA" width={1280} height={332} className="hidden h-7 w-auto brightness-0 invert md:block" />
            </div>
            <div className="flex min-w-0 flex-1 basis-64 justify-center">
              <div className="flex w-full max-w-2xl">
                <Suspense fallback={<FormularioBusqueda />}><Buscador /></Suspense>
              </div>
            </div>
            <nav aria-label="Accesos" className="flex items-center gap-x-6">
              <Link href="/tiendas" className="hidden min-h-11 items-center gap-2 font-semibold hover:underline md:flex">
                <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 fill-none stroke-current" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l2-5h14l2 5M4 9v11h16V9M3 9h18M9 20v-6h6v6" /></svg>
                Tiendas
              </Link>
              <Suspense fallback={<span className="hidden min-h-11 items-center gap-2 font-semibold md:flex">Ingresar</span>}>
                <AccesoCuenta />
              </Suspense>
              <Link href="/admin" className="group flex min-h-11 items-center gap-2.5">
                <svg viewBox="0 0 24 24" aria-hidden="true" className="size-7 shrink-0 fill-none stroke-current" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 12a4 4 0 1 0 0-8a4 4 0 0 0 0 8M4 21a8 8 0 0 1 16 0" /></svg>
                <span className="flex flex-col leading-tight">
                  <span className="text-xs text-en-cabecera-suave">Administradores</span>
                  <span className="text-sm font-semibold group-hover:underline">Iniciar sesión</span>
                </span>
              </Link>
            </nav>
          </div>
          <Pestanas />
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">{children}</main>

        <footer className="en-cabecera bg-pie text-en-pie">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-[2fr_1fr_1fr]">
            <div>
              <p className="text-xl font-extrabold tracking-tight">
                Decide<span className="ml-0.5 rounded-md bg-cian px-1.5 text-en-cian">Aquí</span>
              </p>
              <p className="mt-3 max-w-[52ch] text-sm leading-relaxed">
                Compare precios de tiendas online de Ecuador.
              </p>
              <p className="mt-2 max-w-[52ch] text-sm leading-relaxed">Ninguna tienda paga por aparecer primero.</p>
            </div>
            <nav aria-label="Categorías">
              <h2 className="font-semibold">Categorías</h2>
              <ul className="mt-2 text-sm">
                {RAPIDAS.map(r => (
                  <li key={r.q}><Link href={r.href} className="flex min-h-11 items-center underline-offset-4 hover:underline sm:min-h-8">{r.etiqueta}</Link></li>
                ))}
              </ul>
            </nav>
            <nav aria-label="Información">
              <h2 className="font-semibold">Información</h2>
              <ul className="mt-2 text-sm">
                <li><Link href="/tiendas" className="flex min-h-11 items-center underline-offset-4 hover:underline sm:min-h-8">Tiendas</Link></li>
                <li><Link href="/privacidad" className="flex min-h-11 items-center underline-offset-4 hover:underline sm:min-h-8">Privacidad</Link></li>
              </ul>
            </nav>
          </div>
          {/* Créditos del equipo. El grupo va sin enlace: no hay una URL confirmada. */}
          <div className="border-t border-white/15">
            <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-5 text-sm sm:flex-row sm:items-center sm:justify-between">
              <p>Desarrollado por <strong className="font-semibold">Ariel Andi</strong> y <strong className="font-semibold">Jean Cardoso</strong></p>
              <p className="flex items-center gap-2">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white p-1">
                  <img src="/bidata.png" alt="" width={24} height={24} className="size-6" />
                </span>
                <span>Grupo de investigación <strong className="font-semibold">BiData</strong></span>
              </p>
            </div>
          </div>
        </footer>
        <Suspense fallback={null}><BarraComparar /></Suspense>
      </body>
    </html>
  );
}
