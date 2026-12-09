'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cerrarSesion } from './acciones';

// El marco del panel: menú azul a la izquierda en la computadora; barra arriba y secciones abajo en el teléfono.

export type EstadoPanel = { correo: string; fallan: number; tiendas: number; usuarios: number; cambiosHoy: number };

const SECCIONES = [
  { href: '/admin/resumen', nombre: 'Resumen', d: 'M4 6h16M4 12h16M4 18h10' },
  { href: '/admin/tiendas', nombre: 'Tiendas', d: 'M4 10v10h16V10M3 10l2-6h14l2 6zM10 20v-5h4v5' },
  { href: '/admin/productos', nombre: 'Productos', d: 'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8' },
  { href: '/admin/usuarios', nombre: 'Usuarios', d: 'M9 12a4 4 0 1 0 0-8a4 4 0 0 0 0 8M2 21c0-4 3-6 7-6s7 2 7 6M17 4a4 4 0 0 1 0 8M22 21c0-3-1-5-4-6' },
  { href: '/admin/registro', nombre: 'Cambios', d: 'M3 12a9 9 0 1 0 9-9a9 9 0 0 0-7 3M3 3v4h4M12 7v5l3 2' },
] as const;

/** La segunda línea de cada sección. Sin datos todavía, no se dice nada. */
function detalle(href: string, e?: EstadoPanel): React.ReactNode {
  if (href === '/admin/productos') return 'Corregir u ocultar';
  if (!e) return null;
  if (href === '/admin/resumen') return e.fallan ? `${e.fallan} por revisar` : 'Todo al día';
  if (href === '/admin/tiendas') return e.fallan ? <>{e.tiendas}, <b className="text-lateral-aviso">{e.fallan} {e.fallan === 1 ? 'falla' : 'fallan'}</b></> : `${e.tiendas}, todas bien`;
  if (href === '/admin/usuarios') return `${e.usuarios} ${e.usuarios === 1 ? 'cuenta' : 'cuentas'}`;
  return `${e.cambiosHoy || 'Nada'} hoy`;
}

function Logo() {
  return (
    <span className="text-xl font-extrabold tracking-tight whitespace-nowrap">
      Decide<span className="ml-0.5 rounded-md bg-cian px-1.5 text-en-cian">Aquí</span>
    </span>
  );
}

const ENLACE = 'inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-2 md:min-h-9';

function Salir() {
  return (
    <form action={cerrarSesion}>
      <button type="submit" className={ENLACE}>Cerrar sesión</button>
    </form>
  );
}

export function Marco({ estado }: { estado?: EstadoPanel }) {
  const ruta = usePathname();
  return (
    <>
      <header className="en-cabecera flex flex-wrap items-center justify-between gap-x-3 bg-lateral px-4 py-1 text-en-cabecera md:hidden">
        <span className="flex min-h-11 items-center"><Logo /></span>
        <span className="flex gap-x-4">
          <Link href="/" className={ENLACE}>Ver el sitio</Link>
          <Salir />
        </span>
      </header>

      {/* Fija de arriba abajo: no se corta al bajar. */}
      <div className="en-cabecera fixed inset-y-0 left-0 z-20 hidden w-58 flex-col overflow-y-auto bg-lateral py-5 text-en-cabecera md:flex">
        <p className="px-5 pb-5"><Logo /></p>
        <nav aria-label="Secciones del panel" className="pl-3">
          <ul className="flex flex-col gap-0.5">
            {SECCIONES.map(s => {
              const aqui = ruta === s.href;
              return (
                <li key={s.href}>
                  <Link href={s.href} aria-current={aqui ? 'page' : undefined}
                    className={`flex min-h-12 flex-col justify-center rounded-l-md px-3 py-1 leading-snug ${aqui ? 'bg-superficie text-texto [--lateral-aviso:var(--error)] [--foco:var(--texto)]' : 'hover:bg-white/10'}`}>
                    <span className="font-bold">{s.nombre}</span>
                    <span className={`text-sm empty:hidden ${aqui ? 'text-suave' : 'text-en-cabecera-suave'}`}>{detalle(s.href, estado)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="mt-auto px-5 pt-4 text-sm">
          <Link href="/" className={ENLACE}>Ver el sitio</Link>
          {estado && <p className="wrap-anywhere">{estado.correo}</p>}
          <Salir />
        </div>
      </div>

      <nav aria-label="Secciones del panel" className="en-cabecera fixed inset-x-0 bottom-0 z-30 grid h-15 grid-cols-5 bg-lateral text-en-cabecera md:hidden">
        {SECCIONES.map(s => (
          <Link key={s.href} href={s.href} aria-current={ruta === s.href ? 'page' : undefined}
            className="relative flex min-w-0 flex-col items-center justify-center gap-0.5 text-xs font-semibold text-en-cabecera-suave transition-[scale] duration-150 ease-out active:scale-[0.97] aria-[current=page]:text-white aria-[current=page]:shadow-[inset_0_3px_0_var(--cian)]">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 fill-none stroke-current" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d={s.d} /></svg>
            {s.nombre}
            {s.href === '/admin/tiendas' && !!estado?.fallan && (
              <span className="absolute top-1.5 left-[calc(50%+0.75rem)] font-extrabold text-lateral-aviso">
                {estado.fallan}<span className="sr-only"> con problemas</span>
              </span>
            )}
          </Link>
        ))}
      </nav>
    </>
  );
}
