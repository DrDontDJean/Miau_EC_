import type { Metadata } from 'next';
import { Suspense } from 'react';
import { exigirAdmin, clienteAdministracion } from '@/lib/admin-sesion';
import { CATEGORIAS } from '@/lib/categorias';
import { PanelAdmin, PanelCargando } from '../panel-chrome';
import { CAMPO, PRINCIPAL } from '../piezas';
import { FilaProducto } from './fila-producto';

export const metadata: Metadata = { title: 'Productos · Administración' };

const texto = (v: string | string[] | undefined) => (typeof v === 'string' ? v : '');

async function Contenido({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sesion = await exigirAdmin();
  const q = texto((await searchParams).q).trim().slice(0, 80);
  const admin = await clienteAdministracion();
  const [productos, tiendas] = q ? await Promise.all([admin.buscarProductos(q), admin.tiendas()]) : [[], []];
  const nombres = Object.fromEntries(tiendas.map(t => [t.id, t.nombre]));
  const categorias = CATEGORIAS.map(c => ({ slug: c.slug, nombre: c.nombre }));

  return (
    <PanelAdmin activa="/admin/productos" sesion={sesion}>
      <section className="rounded-2xl bg-superficie p-3 sm:p-5">
        <h2 className="sr-only">Productos</h2>
        <form className="flex gap-2">
          <label className="min-w-0 flex-1">
            <span className="sr-only">Buscar por título o id</span>
            <input type="search" name="q" defaultValue={q} placeholder="Título del producto" minLength={3} className={CAMPO} />
          </label>
          <button type="submit" className={PRINCIPAL}>Buscar</button>
        </form>
        {!q && <p className="py-6 text-center text-suave">Busque un producto para corregirlo u ocultarlo.</p>}
        {q && productos.length === 0 && <p className="py-6 text-center text-suave">Ningún producto coincide con «{q}».</p>}
        <ul className="mt-2 divide-y divide-borde">
          {productos.map(p => <FilaProducto key={p.id} producto={p} categorias={categorias} tiendas={nombres} />)}
        </ul>
      </section>
    </PanelAdmin>
  );
}

export default function PanelProductos(props: PageProps<'/admin/productos'>) {
  return (
    <Suspense fallback={<PanelCargando />}>
      <Contenido {...props} />
    </Suspense>
  );
}
