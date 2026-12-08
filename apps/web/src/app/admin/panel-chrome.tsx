import Link from 'next/link';
import { cerrarSesion } from './acciones';
import type { SesionAdmin } from '@/lib/admin-sesion';

const PESTANAS = [
  { href: '/admin/resumen', etiqueta: 'Resumen' },
  { href: '/admin/tiendas', etiqueta: 'Tiendas' },
  { href: '/admin/productos', etiqueta: 'Productos' },
  { href: '/admin/usuarios', etiqueta: 'Usuarios' },
  { href: '/admin/registro', etiqueta: 'Cambios' },
] as const;

/** Chrome común de /admin: cabecera, pestañas y cerrar sesión. Cada pestaña es su propia página (su propio fetch). */
export function PanelAdmin({ activa, sesion, children }: { activa: string; sesion: SesionAdmin; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Administración</h1>
          <form action={cerrarSesion} className="flex min-w-0 items-center gap-3">
            <span className="min-w-0 truncate text-sm text-suave max-sm:sr-only">{sesion.correo}</span>
            <button type="submit" className="min-h-11 shrink-0 text-sm font-semibold text-enlace underline underline-offset-2">Cerrar sesión</button>
          </form>
        </div>
        <nav aria-label="Secciones de administración" className="mt-2 overflow-x-auto border-b border-borde">
          <ul className="flex justify-between sm:justify-start sm:gap-2">
            {PESTANAS.map(p => (
              <li key={p.href}>
                <Link href={p.href} aria-current={p.href === activa ? 'page' : undefined}
                  className={`-mb-px flex min-h-11 items-center whitespace-nowrap border-b-[3px] px-1.5 text-sm font-semibold sm:px-3 sm:text-base ${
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

/** Del alto de una pantalla: con un hueco corto el pie subía y la página saltaba al llegar los datos. */
export function PanelCargando() {
  return <div role="status" aria-label="Cargando" className="esqueleto h-[80vh] rounded-2xl" />;
}
