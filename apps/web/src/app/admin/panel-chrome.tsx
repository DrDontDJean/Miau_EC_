import Link from 'next/link';
import { cerrarSesion } from './acciones';
import type { SesionAdmin } from '@/lib/admin-sesion';

const PESTANAS = [
  { href: '/admin/resumen', etiqueta: 'Resumen' },
  { href: '/admin/tiendas', etiqueta: 'Tiendas' },
  { href: '/admin/fuentes', etiqueta: 'Fuentes' },
  { href: '/admin/productos', etiqueta: 'Productos' },
  { href: '/admin/usuarios', etiqueta: 'Usuarios' },
  { href: '/admin/registro', etiqueta: 'Registro de cambios' },
] as const;

/** Chrome común de /admin: cabecera, pestañas y cerrar sesión. Cada pestaña es su propia página (su propio fetch). */
export function PanelAdmin({ activa, sesion, children }: { activa: string; sesion: SesionAdmin; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-extrabold tracking-tight">Administración</h1>
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <span className="min-w-0 text-sm text-suave wrap-anywhere">{sesion.correo}</span>
            <form action={cerrarSesion}>
              <button type="submit" className="min-h-11 rounded-lg border border-borde-control px-4 font-semibold transition-colors hover:bg-seccion">
                Cerrar sesión
              </button>
            </form>
          </div>
        </div>
        <nav aria-label="Secciones de administración" className="mt-4 overflow-x-auto border-b border-borde">
          <ul className="flex gap-2">
            {PESTANAS.map(p => (
              <li key={p.href}>
                <Link href={p.href} aria-current={p.href === activa ? 'page' : undefined}
                  className={`-mb-px flex min-h-11 items-center whitespace-nowrap border-b-[3px] px-3 font-semibold ${
                    p.href === activa ? 'border-borde-accion' : 'border-transparent text-suave hover:text-texto'}`}>
                  {p.etiqueta}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      {children}
    </div>
  );
}
