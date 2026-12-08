'use client';

import { useState } from 'react';
import type { Corrida, Tienda } from '@/lib/admin-datos';
import { hace, ordenarPorSalud, saludTienda, sinTildes } from '@/lib/panel';
import { CAMPO, Chevron, Chip, Filtros, Tira } from '../piezas';
import { FichaTienda } from './ficha';

export type DatosTienda = { tienda: Tienda; corridas: Corrida[]; ofertas: number; productos: number };
type Filtro = 'todas' | 'mal' | 'pausada';

const COLUMNAS = 'md:grid md:grid-cols-[minmax(0,1fr)_7rem_8rem_5rem_6rem_9.5rem_1rem] md:items-center md:gap-3';
const n = (x: number) => x.toLocaleString('es-EC');

export function TablaTiendas({ datos, ahora }: { datos: DatosTienda[]; ahora: string }) {
  const [q, setQ] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [orden, setOrden] = useState('problemas');
  const [abierta, setAbierta] = useState<string | null>(null);

  const todas = ordenarPorSalud(datos.map(d => ({ ...d, salud: saludTienda(d.tienda, d.corridas, ahora) })));
  const entra = (f: Filtro, grupo: string) => f === 'todas' || (f === 'mal' ? grupo === 'falla' || grupo === 'revisar' : grupo === 'pausada');
  const cuantas = (f: Filtro) => todas.filter(x => entra(f, x.salud.grupo)).length;
  // La abierta no desaparece al cambiar de estado (pausarla desde «Con problemas»): se perdería el aviso.
  const lista = todas.filter(x => x.tienda.id === abierta || (entra(filtro, x.salud.grupo) && sinTildes(x.tienda.nombre).includes(sinTildes(q.trim()))));
  if (orden === 'nombre') lista.sort((a, b) => a.tienda.nombre.localeCompare(b.tienda.nombre, 'es'));
  if (orden === 'ofertas') lista.sort((a, b) => b.ofertas - a.ofertas);

  return (
    <section className="rounded-2xl bg-superficie p-3 sm:p-5">
      <h2 className="sr-only">Tiendas</h2>
      <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center">
        <input type="search" aria-label="Buscar tienda" placeholder="Buscar tienda" value={q} onChange={e => setQ(e.target.value)} className={`${CAMPO} md:max-w-64`} />
        <Filtros activo={filtro} elegir={setFiltro}
          opciones={[['todas', 'Todas', cuantas('todas')], ['mal', 'Con problemas', cuantas('mal')], ['pausada', 'Pausadas', cuantas('pausada')]]} />
        <label className="flex items-center gap-2 text-sm md:ml-auto">Ordenar
          <select value={orden} onChange={e => setOrden(e.target.value)} className={`${CAMPO} w-auto`}>
            <option value="problemas">Problemas primero</option>
            <option value="nombre">Nombre</option>
            <option value="ofertas">Más ofertas</option>
          </select>
        </label>
      </div>

      <div aria-hidden="true" className={`mt-4 hidden border-b border-borde px-2 pb-2 text-sm text-suave ${COLUMNAS}`}>
        <span>Tienda</span><span>Estado</span><span>Última buena</span><span className="text-right">Ofertas</span><span className="text-right">Apartadas</span><span>Lecturas</span><span />
      </div>
      <ul className="mt-2 divide-y divide-borde md:mt-0">
        {lista.map(x => {
          const { tienda: t, salud: s } = x;
          const si = abierta === t.id;
          return (
            <li key={t.id}>
              <button type="button" aria-expanded={si} onClick={() => setAbierta(si ? null : t.id)}
                className={`flex min-h-12 w-full flex-wrap items-center gap-x-3 gap-y-1 px-2 py-2.5 text-left ${si ? 'bg-resalte' : 'hover:bg-seccion'} ${COLUMNAS}`}>
                <span className="min-w-0 flex-1 font-bold wrap-anywhere">{t.nombre}</span>
                <Chip grupo={s.grupo}>{s.etiqueta}</Chip>
                <span className="md:order-last"><Chevron abierto={si} /></span>
                <span className="basis-full md:hidden" aria-hidden="true" />
                <span className="text-sm text-suave tabular-nums md:text-base md:text-texto">{hace(t.ultima_lectura_ok, ahora)}</span>
                <span className="text-sm text-suave tabular-nums md:text-right md:text-base md:text-texto">
                  {n(x.ofertas)}<span className="md:sr-only">{x.ofertas === 1 ? ' oferta' : ' ofertas'}</span>
                </span>
                <span className="hidden text-right tabular-nums md:block">{n(x.corridas[0]?.en_cuarentena ?? 0)}<span className="sr-only"> apartadas</span></span>
                <span className="ml-auto md:ml-0"><Tira estados={x.corridas.map(c => c.estado)} /></span>
              </button>
              {si && (
                <div className="border-t border-borde px-2 py-4 md:px-4">
                  <div className="max-w-2xl"><FichaTienda tienda={t} salud={s} corridas={x.corridas} ofertas={x.ofertas} productos={x.productos} /></div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {lista.length === 0 && (
        <p className="py-6 text-center text-suave">
          {q.trim() ? `Ninguna tienda coincide con «${q.trim()}».` : filtro === 'mal' ? 'Ninguna tienda tiene problemas.' : filtro === 'pausada' ? 'No hay tiendas pausadas.' : 'No hay tiendas.'}
        </p>
      )}
    </section>
  );
}
