import type { Metadata } from 'next';
import { Suspense } from 'react';
import { exigirAdmin, clienteAdministracion } from '@/lib/admin-sesion';
import { CATEGORIAS } from '@/lib/categorias';
import { PanelAdmin } from '../panel-chrome';
import { FilaProducto } from './fila-producto';

export const metadata: Metadata = { title: 'Productos · Administración' };

const texto = (v: string | string[] | undefined) => (typeof v === 'string' ? v : '');

async function Contenido({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sesion = await exigirAdmin();
  const q = texto((await searchParams).q).trim().slice(0, 80);
  const productos = q ? await (await clienteAdministracion()).buscarProductos(q) : [];
  const categorias = CATEGORIAS.map(c => c.slug);

  return (
    <PanelAdmin activa="/admin/productos" sesion={sesion}>
      <section className="rounded-2xl bg-superficie p-6 sm:p-8">
        <h2 className="text-xl font-bold">Productos</h2>
        <form className="mt-4 flex gap-2">
          <label className="flex-1">
            <span className="sr-only">Buscar por título o id</span>
            <input type="search" name="q" defaultValue={q} placeholder="Título o id del producto" minLength={3}
              className="min-h-11 w-full rounded-lg border border-borde-control bg-superficie px-3 placeholder:text-suave" />
          </label>
          <button type="submit" className="min-h-11 rounded-lg bg-accion px-4 font-semibold text-en-accion">Buscar</button>
        </form>
        {q && productos.length === 0 && <p className="mt-4 text-suave">Ningún producto coincide con «{q}».</p>}
        <div className="mt-4 flex flex-col gap-3">
          {productos.map(p => <FilaProducto key={p.id} producto={p} categorias={categorias} />)}
        </div>
      </section>
    </PanelAdmin>
  );
}

export default function PanelProductos(props: PageProps<'/admin/productos'>) {
  return (
    <Suspense fallback={<div role="status" aria-label="Cargando" className="esqueleto h-40" />}>
      <Contenido {...props} />
    </Suspense>
  );
}
