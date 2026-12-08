'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { FilaRegistro } from '@/lib/admin-datos';
import { cambiosEnPalabras } from '@/lib/panel';
import { Filtros } from '../piezas';

const fecha = (v: string) => new Date(v).toLocaleString('es-EC', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'America/Guayaquil' });
const TIPO: Record<string, 'tienda' | 'producto' | 'usuario'> = { tienda: 'tienda', fuente: 'tienda', producto: 'producto', perfil: 'usuario' };
const ROTULO: Record<string, string> = { tienda: 'Tienda', fuente: 'Fuente', producto: 'Producto', perfil: 'Cuenta' };

export function ListaCambios({ filas, nombres }: { filas: FilaRegistro[]; nombres: Record<string, string> }) {
  const [filtro, setFiltro] = useState<'todas' | 'tienda' | 'producto' | 'usuario'>('todas');
  const cuantas = (t: string) => filas.filter(f => TIPO[f.objeto] === t).length;
  const lista = filtro === 'todas' ? filas : filas.filter(f => TIPO[f.objeto] === filtro);

  /** El nombre de lo que cambió: la tienda, el correo o el título del producto (si el cambio lo guardó). */
  const sujeto = (f: FilaRegistro) => {
    if (f.objeto !== 'producto') return nombres[f.objeto_id] ?? f.objeto_id;
    const d = f.despues as { titulo?: string } | null;
    return <Link href={`/p/${f.objeto_id}`} className="underline underline-offset-2">{d?.titulo ?? nombres[f.objeto_id] ?? 'Ver el producto'}</Link>;
  };

  return (
    <section className="rounded-2xl bg-superficie p-3 sm:p-5">
      <h2 className="sr-only">Registro de cambios</h2>
      <Filtros activo={filtro} elegir={setFiltro} opciones={[
        ['todas', 'Todos', filas.length], ['tienda', 'Tiendas', cuantas('tienda')], ['producto', 'Productos', cuantas('producto')], ['usuario', 'Cuentas', cuantas('usuario')],
      ]} />
      <ul className="mt-2 divide-y divide-borde">
        {lista.map(f => ({ ...f, cambios: cambiosEnPalabras(f.antes, f.despues) })).map(f => (
          <li key={f.id} className="px-2 py-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <p className="min-w-0 wrap-anywhere"><span className="text-sm text-suave">{ROTULO[f.objeto] ?? f.objeto}: </span><b>{sujeto(f)}</b></p>
              <p className="text-sm text-suave wrap-anywhere">{fecha(f.cuando)} · {f.email ?? 'cuenta borrada'}</p>
            </div>
            <dl className="mt-1 text-sm">
              {f.cambios.length === 0 && <dd className="text-suave">Se guardó sin cambios.</dd>}
              {f.cambios.map(c => (
                <div key={c.campo} className="flex flex-wrap gap-x-1.5">
                  <dt className="text-suave">{c.campo}:</dt>
                  <dd className="min-w-0 wrap-anywhere">
                    {c.antes !== null && <><span className="text-suave">{c.antes}</span><span aria-hidden="true"> → </span><span className="sr-only"> pasó a </span></>}
                    <b>{c.despues}</b>
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
      {lista.length === 0 && <p className="py-6 text-center text-suave">Sin cambios registrados.</p>}
    </section>
  );
}
