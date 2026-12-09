'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { FilaRegistro } from '@/lib/admin-datos';
import { cambiosEnPalabras, diaLargo, mismoDia } from '@/lib/panel';
import { FILA, Filtros } from '../../piezas';

const hora = (v: string) => new Date(v).toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Guayaquil' });
const TIPO: Record<string, 'tienda' | 'producto' | 'usuario'> = { tienda: 'tienda', fuente: 'tienda', producto: 'producto', perfil: 'usuario' };
const ROTULO: Record<string, string> = { tienda: 'Tienda', fuente: 'Fuente', producto: 'Producto', perfil: 'Cuenta' };

export function ListaCambios({ filas, nombres, ahora }: { filas: FilaRegistro[]; nombres: Record<string, string>; ahora: string }) {
  const [filtro, setFiltro] = useState<'todas' | 'tienda' | 'producto' | 'usuario'>('todas');
  const cuantas = (t: string) => filas.filter(f => TIPO[f.objeto] === t).length;
  const lista = filtro === 'todas' ? filas : filas.filter(f => TIPO[f.objeto] === filtro);

  /** El nombre de lo que cambió: la tienda, el correo o el título del producto (si el cambio lo guardó). */
  const sujeto = (f: FilaRegistro) => {
    if (f.objeto !== 'producto') return nombres[f.objeto_id] ?? f.objeto_id;
    const d = f.despues as { titulo?: string } | null;
    return <Link href={`/p/${f.objeto_id}`} className="underline underline-offset-2">{d?.titulo ?? nombres[f.objeto_id] ?? 'Ver el producto'}</Link>;
  };

  // La lista llega de lo más nuevo a lo más viejo: basta juntar los seguidos del mismo día.
  const dias: { titulo: string; filas: FilaRegistro[] }[] = [];
  for (const f of lista) {
    const titulo = mismoDia(f.cuando, ahora) ? `Hoy, ${diaLargo(f.cuando)}` : diaLargo(f.cuando);
    if (dias.at(-1)?.titulo === titulo) dias.at(-1)!.filas.push(f);
    else dias.push({ titulo, filas: [f] });
  }

  return (
    <section>
      <h2 className="sr-only">Lista de cambios</h2>
      <Filtros activo={filtro} elegir={setFiltro} opciones={[
        ['todas', 'Todos', filas.length], ['tienda', 'Tiendas', cuantas('tienda')], ['producto', 'Productos', cuantas('producto')], ['usuario', 'Cuentas', cuantas('usuario')],
      ]} />
      {dias.map(d => (
        <div key={d.titulo} className="mt-6">
          <h3 className="border-b border-texto pb-2 font-bold">{d.titulo}</h3>
          <ul>
            {d.filas.map(f => ({ ...f, cambios: cambiosEnPalabras(f.antes, f.despues) })).map(f => (
              <li key={f.id} className={`${FILA} flex gap-4 py-3`}>
                <p className="w-12 shrink-0 pt-0.5 text-sm text-suave tabular-nums">{hora(f.cuando)}</p>
                <div className="min-w-0">
                  <p className="wrap-anywhere"><span className="text-sm text-suave">{ROTULO[f.objeto] ?? f.objeto}: </span><b>{sujeto(f)}</b></p>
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
                  <p className="text-sm text-suave wrap-anywhere">{f.email ?? 'cuenta borrada'}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {lista.length === 0 && <p className="py-6 text-center text-suave">Sin cambios registrados.</p>}
    </section>
  );
}
