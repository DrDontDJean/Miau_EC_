'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Corazon } from './corazon';
import { MenuCuenta, type PersonaMenu } from './menu-cuenta';

// Accesos a Tiendas, la lista y la cuenta: arriba a la derecha en la computadora y en una barra inferior en el
// teléfono. Las versiones sin ruta no usan hooks: sirven de fallback mientras llegan la sesión y la dirección.

// `persona` llega cuando ya se sabe quién entró: en la computadora, su círculo abre el menú de la cuenta.
type Props = { conSesion: boolean; persona?: PersonaMenu; ruta?: string };

const RUTAS_DE_INGRESO = ['/cuenta/ingresar', '/cuenta/registro', '/cuenta/recuperar'];

function Icono({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 shrink-0 fill-none stroke-current" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

function destinos({ conSesion, ruta = '' }: Props) {
  return [
    { href: '/tiendas', texto: 'Tiendas', icono: <Icono d="M3 9l2-5h14l2 5M4 9v11h16V9M3 9h18M9 20v-6h6v6" />, actual: ruta === '/tiendas' },
    { href: '/cuenta/lista', texto: 'Mi lista', icono: <Corazon />, actual: ruta === '/cuenta/lista' },
    {
      href: conSesion ? '/cuenta' : '/cuenta/ingresar',
      texto: conSesion ? 'Mi cuenta' : 'Ingresar',
      icono: <Icono d="M12 12a4 4 0 1 0 0-8a4 4 0 0 0 0 8M4 21a8 8 0 0 1 16 0" />,
      actual: conSesion ? ruta === '/cuenta' || ruta === '/cuenta/nueva-clave' : RUTAS_DE_INGRESO.includes(ruta),
    },
  ];
}

const PULSABLE = 'flex flex-col items-center justify-center gap-0.5 rounded-lg text-xs font-semibold transition-[background-color,color,scale] duration-150 ease-out active:scale-[0.97]';

/** Accesos de la cabecera, desde 768 px. El ancho mínimo evita que se muevan al saber si hay sesión. */
export function Accesos(props: Props) {
  return (
    <nav aria-label="Accesos" className="col-start-2 row-start-1 hidden items-center gap-1 md:flex lg:col-start-3">
      {destinos(props).map(d => (props.persona && d.href === '/cuenta'
        ? <MenuCuenta key="cuenta" persona={props.persona} actual={d.actual} />
        : (
          <Link key={d.texto === 'Ingresar' ? 'cuenta' : d.href} href={d.href} aria-current={d.actual ? 'page' : undefined}
            className={`${PULSABLE} min-h-12 min-w-19 px-2 hover:bg-cabecera-fuerte aria-[current=page]:bg-cabecera-fuerte`}>
            {d.icono}
            {d.texto}
          </Link>
        )
      ))}
    </nav>
  );
}

/** Barra inferior del teléfono, con Inicio. El hueco de arriba evita que tape el final de la página. */
export function BarraInferior(props: Props) {
  const todos = [
    { href: '/', texto: 'Inicio', icono: <Icono d="M4 11l8-7 8 7M6 10v10h12V10" />, actual: props.ruta === '/' },
    ...destinos(props),
  ];
  return (
    <>
      <div data-sitio aria-hidden="true" className="h-15 md:hidden" />
      <nav data-sitio aria-label="Principal" className="en-cabecera fixed inset-x-0 bottom-0 z-30 grid h-15 grid-cols-4 border-t border-white/15 bg-cabecera-fuerte px-2 py-1 text-en-cabecera md:hidden">
        {todos.map(d => (
          <Link key={d.href} href={d.href} aria-current={d.actual ? 'page' : undefined}
            className={`${PULSABLE} aria-[current=page]:bg-white aria-[current=page]:text-en-cian`}>
            {d.icono}
            {d.texto}
          </Link>
        ))}
      </nav>
    </>
  );
}

export function AccesosConRuta({ persona }: { persona?: PersonaMenu }) {
  const ruta = usePathname();
  // La clave cierra el menú al cambiar de página.
  return <Accesos key={ruta} conSesion={persona !== undefined} persona={persona} ruta={ruta} />;
}

export function BarraInferiorConRuta({ conSesion }: { conSesion: boolean }) {
  return <BarraInferior conSesion={conSesion} ruta={usePathname()} />;
}
