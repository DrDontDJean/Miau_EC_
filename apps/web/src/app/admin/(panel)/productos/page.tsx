import type { Metadata } from 'next';
import { Suspense } from 'react';
import { exigirAdmin, clienteAdministracion } from '@/lib/admin-sesion';
import { CATEGORIAS } from '@/lib/categorias';
import { tiendasPanel } from '../../datos-panel';
import { PanelCargando, Seccion } from '../../panel-chrome';
import { CABEZA, CAMPO, COLUMNAS_PRODUCTO, PRINCIPAL } from '../../piezas';
import { FilaProducto } from './fila-producto';

export const metadata: Metadata = { title: 'Productos · Administración' };

const texto = (v: string | string[] | undefined) => (typeof v === 'string' ? v : '');

async function Contenido({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await exigirAdmin();
  const q = texto((await searchParams).q).trim().slice(0, 80);
  const admin = await clienteAdministracion();
  const [productos, tiendas] = q ? await Promise.all([admin.buscarProductos(q), tiendasPanel()]) : [[], []];
  const nombres = Object.fromEntries(tiendas.map(t => [t.id, t.nombre]));
  const categorias = CATEGORIAS.map(c => ({ slug: c.slug, nombre: c.nombre }));

  return (
    <Seccion titulo="Productos">
      <form className="flex max-w-2xl gap-2">
        <label className="min-w-0 flex-1">
          <span className="sr-only">Buscar por título o id</span>
          <input type="search" name="q" defaultValue={q} placeholder="Título del producto" minLength={3} className={CAMPO} />
        </label>
        <button type="submit" className={PRINCIPAL}>Buscar</button>
      </form>
      {!q && <p className="text-suave">Busque un producto para corregirlo u ocultarlo.</p>}
      {q && productos.length === 0 && <p className="text-suave">Ningún producto coincide con «{q}».</p>}
      {productos.length > 0 && (
        <div>
          <div aria-hidden="true" className={`hidden lg:grid lg:gap-3 ${CABEZA} ${COLUMNAS_PRODUCTO}`}>
            <span>Producto</span><span className="text-right">Tiendas</span><span className="text-right">Desde</span><span />
          </div>
          <ul>
            {productos.map(p => <FilaProducto key={p.id} producto={p} categorias={categorias} tiendas={nombres} />)}
          </ul>
        </div>
      )}
    </Seccion>
  );
}

export default function PanelProductos(props: PageProps<'/admin/productos'>) {
  return (
    <Suspense fallback={<PanelCargando />}>
      <Contenido {...props} />
    </Suspense>
  );
}
