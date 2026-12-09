import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { exigirAdmin, clienteAdministracion } from '@/lib/admin-sesion';
import { causaCorrida, fallanTiendas, hace, nombreRegla } from '@/lib/panel';
import { resumenPanel, tiendasPanel } from '../../datos-panel';
import { PanelCargando, Seccion } from '../../panel-chrome';
import { CABEZA, Chevron, FILA, Punto, Tira } from '../../piezas';

export const metadata: Metadata = { title: 'Resumen · Administración' };

const n = (x: number) => x.toLocaleString('es-EC');
const COLUMNAS = 'lg:grid-cols-[12rem_minmax(0,1fr)_7.5rem_9.5rem_3rem]';

async function Contenido() {
  await exigirAdmin();
  const [r, tiendas] = await Promise.all([resumenPanel(), tiendasPanel()]);
  const admin = await clienteAdministracion();
  const mal = fallanTiendas(tiendas, r.ultimas_corridas, r.generado_en);
  const lecturas = await Promise.all(mal.map(x => admin.corridas(x.tienda.id, 14)));

  const salidas = new Map<string, number>();
  for (const s of r.salidas_por_dia) salidas.set(s.tienda_id, (salidas.get(s.tienda_id) ?? 0) + s.salidas);
  const porTienda = [...r.por_tienda].sort((a, b) =>
    (salidas.get(b.tienda_id) ?? 0) - (salidas.get(a.tienda_id) ?? 0) || b.ofertas - a.ofertas || a.nombre.localeCompare(b.nombre, 'es'));
  const busquedas = r.busquedas_por_dia.reduce((t, b) => t + b.busquedas, 0);
  const idas = [...salidas.values()].reduce((a, b) => a + b, 0);

  return (
    <Seccion titulo="Resumen">
      <p className="tabular-nums text-suave">
        {n(r.usuarios)} {r.usuarios === 1 ? 'usuario' : 'usuarios'}. En 30 días: {n(busquedas)} {busquedas === 1 ? 'búsqueda' : 'búsquedas'} y {n(idas)} {idas === 1 ? 'salida' : 'salidas'} a tiendas.
      </p>

      <section className="mt-2">
        <h2 className="text-lg font-bold">
          {mal.length === 0 ? 'Todas las tiendas se leyeron bien' : `${mal.length} ${mal.length === 1 ? 'tienda por revisar' : 'tiendas por revisar'}`}
        </h2>
        {mal.length > 0 && (
          <>
            <div aria-hidden="true" className={`mt-2 hidden lg:grid lg:gap-3 ${CABEZA} ${COLUMNAS}`}>
              <span>Tienda</span><span>Qué pasó</span><span>Última buena</span><span>Últimas 14 lecturas</span><span />
            </div>
            <ul>
              {mal.map(({ tienda, salud }, i) => (
                <li key={tienda.id} className={`${FILA} grid grid-cols-[minmax(0,1fr)_2.75rem] items-center gap-x-3 py-3 lg:min-h-14 lg:py-2 ${COLUMNAS}`}>
                  <p className="font-bold wrap-anywhere"><Punto grupo={salud.grupo} />{tienda.nombre}<span className="sr-only">: {salud.etiqueta}</span></p>
                  <p className="col-start-1 text-sm lg:col-start-auto">{causaCorrida(salud.error) ?? salud.frase}</p>
                  {/* En el teléfono las dos van en una línea; en la computadora, cada una en su columna. */}
                  <div className="col-start-1 mt-1.5 flex flex-wrap items-center gap-x-3 lg:contents">
                    <p className="text-sm text-suave tabular-nums lg:text-texto"><span className="lg:sr-only">Última buena </span>{hace(tienda.ultima_lectura_ok, r.generado_en)}</p>
                    <p className="order-first lg:order-none"><Tira estados={lecturas[i].map(c => c.estado)} /></p>
                  </div>
                  <Link href={`/admin/tiendas?abrir=${encodeURIComponent(tienda.id)}`}
                    className="col-start-2 row-span-3 row-start-1 grid min-h-11 place-items-center text-sm font-semibold text-enlace underline underline-offset-2 lg:col-start-auto lg:row-span-1 lg:row-start-auto">
                    <span className="max-lg:sr-only">Abrir<span className="sr-only"> {tienda.nombre}</span></span>
                    <span className="text-texto lg:hidden"><Chevron abierto={false} /></span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="mt-4 max-w-md">
        <h2 className="text-lg font-bold">Datos apartados en 7 días</h2>
        {r.incidencias.length === 0 ? <p className="mt-2 text-suave">Ninguno.</p> : (
          <ul className="mt-1">
            {r.incidencias.map(i => (
              <li key={i.regla_id} className={`${FILA} flex justify-between gap-3 py-2.5`}>
                <span>{nombreRegla(i.regla_id)}</span>
                <span className="font-bold tabular-nums">{n(i.n)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <details className="mt-4">
        <summary className="min-h-11 w-fit cursor-pointer content-center font-bold">Salidas, ofertas y productos por tienda</summary>
        <p className="mt-1 text-sm text-suave">Las salidas son de los últimos 30 días. Las cifras se recalculan cada 6 horas.</p>
        <table className="mt-3 w-full text-left text-sm tabular-nums">
          <thead>
            <tr>
              <th className={`${CABEZA} pr-2`}>Tienda</th>
              <th className={`${CABEZA} pl-2 text-right`}>Salidas</th>
              <th className={`${CABEZA} pl-2 text-right`}>Ofertas</th>
              <th className={`${CABEZA} pl-2 text-right`}>Productos</th>
            </tr>
          </thead>
          <tbody>
            {porTienda.map(t => (
              <tr key={t.tienda_id} className={FILA}>
                <td className="py-2.5 pr-2 font-semibold wrap-anywhere">{t.nombre}</td>
                <td className="py-2.5 pl-2 text-right">{n(salidas.get(t.tienda_id) ?? 0)}</td>
                <td className="py-2.5 pl-2 text-right">{n(t.ofertas)}</td>
                <td className="py-2.5 pl-2 text-right">{n(t.productos)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </Seccion>
  );
}

export default function Resumen() {
  return (
    <Suspense fallback={<PanelCargando />}>
      <Contenido />
    </Suspense>
  );
}
