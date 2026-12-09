'use client';

import { useEffect, useState } from 'react';
import type { Corrida, Tienda } from '@/lib/admin-datos';
import { hace, ordenarPorSalud, saludTienda, sinTildes } from '@/lib/panel';
import { CABEZA, CAMPO, Chevron, FILA, Filtros, Punto, Tira } from '../../piezas';
import { FichaTienda } from './ficha';

export type DatosTienda = { tienda: Tienda; corridas: Corrida[]; ofertas: number; productos: number };
type Filtro = 'todas' | 'mal' | 'pausada';

const COLUMNAS = 'lg:grid-cols-[minmax(0,1fr)_8rem_5rem_6rem_9.5rem_1rem]';
const n = (x: number) => x.toLocaleString('es-EC');

export function TablaTiendas({ datos, ahora, abrir }: { datos: DatosTienda[]; ahora: string; abrir?: string }) {
  const [q, setQ] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [orden, setOrden] = useState('problemas');
  const [abierta, setAbierta] = useState<string | null>(abrir ?? null);
  // Next puede reutilizar la pestaña ya visitada: si llega otra tienda que abrir, se abre.
  const [pedida, setPedida] = useState(abrir);
  if (abrir !== pedida) {
    setPedida(abrir);
    if (abrir) setAbierta(abrir);
  }
  useEffect(() => { if (abrir) document.getElementById(`tienda-${abrir}`)?.scrollIntoView({ block: 'start' }); }, [abrir]);

  const todas = ordenarPorSalud(datos.map(d => ({ ...d, salud: saludTienda(d.tienda, d.corridas, ahora) })));
  const entra = (f: Filtro, grupo: string) => f === 'todas' || (f === 'mal' ? grupo === 'falla' || grupo === 'revisar' : grupo === 'pausada');
  const cuantas = (f: Filtro) => todas.filter(x => entra(f, x.salud.grupo)).length;
  // La abierta no desaparece al cambiar de estado (pausarla desde «Con problemas»): se perdería el aviso.
  const lista = todas.filter(x => x.tienda.id === abierta || (entra(filtro, x.salud.grupo) && sinTildes(x.tienda.nombre).includes(sinTildes(q.trim()))));
  if (orden === 'nombre') lista.sort((a, b) => a.tienda.nombre.localeCompare(b.tienda.nombre, 'es'));
  if (orden === 'ofertas') lista.sort((a, b) => b.ofertas - a.ofertas);

  return (
    <section>
      <h2 className="sr-only">Lista de tiendas</h2>
      <Filtros activo={filtro} elegir={setFiltro}
        opciones={[['todas', 'Todas', cuantas('todas')], ['mal', 'Con problemas', cuantas('mal')], ['pausada', 'Pausadas', cuantas('pausada')]]} />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <input type="search" aria-label="Buscar tienda" placeholder="Buscar tienda" value={q} onChange={e => setQ(e.target.value)} className={`${CAMPO} max-w-72`} />
        <label className="flex items-center gap-2 text-sm">Ordenar
          <select value={orden} onChange={e => setOrden(e.target.value)} className={`${CAMPO} w-auto`}>
            <option value="problemas">Problemas primero</option>
            <option value="nombre">Nombre</option>
            <option value="ofertas">Más ofertas</option>
          </select>
        </label>
      </div>

      <div aria-hidden="true" className={`mt-4 hidden lg:grid lg:gap-3 ${CABEZA} ${COLUMNAS}`}>
        <span>Tienda</span><span>Última buena</span><span className="text-right">Ofertas</span><span className="text-right">Apartadas</span><span>Lecturas</span><span />
      </div>
      <ul className="mt-2 lg:mt-0">
        {lista.map(x => {
          const { tienda: t, salud: s } = x;
          const si = abierta === t.id;
          return (
            <li key={t.id} id={`tienda-${t.id}`} className={FILA}>
              <button type="button" aria-expanded={si} onClick={() => setAbierta(si ? null : t.id)}
                className={`grid min-h-14 w-full grid-cols-[minmax(0,1fr)_1rem] items-center gap-x-3 py-2.5 text-left lg:py-2 ${si ? 'bg-resalte' : 'hover:bg-seccion/60'} ${COLUMNAS}`}>
                <span className="min-w-0 wrap-anywhere">
                  <Punto grupo={s.grupo} /><span className="font-bold">{t.nombre}</span>
                  <span className={s.grupo === 'bien' ? 'sr-only' : `ml-2 text-sm ${s.grupo === 'falla' ? 'font-bold text-error' : 'text-suave'}`}> {s.etiqueta}</span>
                </span>
                <span className="col-start-2 row-span-3 row-start-1 lg:col-start-6 lg:row-span-1"><Chevron abierto={si} /></span>
                <span className="text-sm text-suave tabular-nums lg:col-start-2 lg:row-start-1 lg:text-texto">
                  {hace(t.ultima_lectura_ok, ahora)}<span className="lg:hidden">, {n(x.ofertas)} {x.ofertas === 1 ? 'oferta' : 'ofertas'}</span>
                </span>
                <span className="hidden text-right tabular-nums lg:col-start-3 lg:row-start-1 lg:block">{n(x.ofertas)}<span className="sr-only"> ofertas</span></span>
                <span className="hidden text-right tabular-nums lg:col-start-4 lg:row-start-1 lg:block">{n(x.corridas[0]?.en_cuarentena ?? 0)}<span className="sr-only"> apartadas</span></span>
                <span className="mt-1 lg:col-start-5 lg:row-start-1 lg:mt-0"><Tira estados={x.corridas.map(c => c.estado)} /></span>
              </button>
              {si && (
                <div className="border-t border-borde py-4">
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
