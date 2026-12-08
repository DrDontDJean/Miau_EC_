import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { exigirAdmin, clienteAdministracion } from '@/lib/admin-sesion';
import { nombreRegla, ordenarPorSalud, saludTienda } from '@/lib/panel';
import { PanelAdmin, PanelCargando } from '../panel-chrome';
import { Chip, SEGUNDO } from '../piezas';

export const metadata: Metadata = { title: 'Resumen · Administración' };

const n = (x: number) => x.toLocaleString('es-EC');

async function Contenido() {
  const sesion = await exigirAdmin();
  const admin = await clienteAdministracion();
  const [r, tiendas] = await Promise.all([admin.resumen(), admin.tiendas()]);
  const ultima = new Map(r.ultimas_corridas.map(c => [c.tienda_id, c]));

  const mal = ordenarPorSalud(tiendas.map(tienda => {
    const c = ultima.get(tienda.id);
    // El resumen trae la última corrida de cada tienda: basta para saber cuáles fallan.
    const corridas = c ? [{ ...c, desactivadas: 0, falla_persistente: false }] : [];
    return { tienda, salud: saludTienda(tienda, corridas, r.generado_en) };
  })).filter(x => x.salud.grupo === 'falla' || x.salud.grupo === 'revisar');

  const salidas = new Map<string, number>();
  for (const s of r.salidas_por_dia) salidas.set(s.tienda_id, (salidas.get(s.tienda_id) ?? 0) + s.salidas);
  const porTienda = [...r.por_tienda].sort((a, b) =>
    (salidas.get(b.tienda_id) ?? 0) - (salidas.get(a.tienda_id) ?? 0) || b.ofertas - a.ofertas || a.nombre.localeCompare(b.nombre, 'es'));
  const cifras = [
    ['Usuarios', r.usuarios],
    ['Salidas a tiendas, 30 días', [...salidas.values()].reduce((a, b) => a + b, 0)],
    ['Búsquedas, 30 días', r.busquedas_por_dia.reduce((t, b) => t + b.busquedas, 0)],
  ] as const;

  return (
    <PanelAdmin activa="/admin/resumen" sesion={sesion}>
      <dl className="grid grid-cols-3 divide-x divide-borde rounded-2xl bg-superficie py-4">
        {cifras.map(([titulo, valor]) => (
          <div key={titulo} className="flex flex-col-reverse justify-end px-3 sm:px-5">
            <dt className="text-sm text-suave">{titulo}</dt>
            <dd className="text-2xl font-extrabold tabular-nums">{n(valor)}</dd>
          </div>
        ))}
      </dl>

      <section className="rounded-2xl bg-superficie p-4 sm:p-6">
        <h2 className="text-lg font-bold">
          {mal.length === 0 ? 'Todas las tiendas se leyeron bien' : `${mal.length} ${mal.length === 1 ? 'tienda necesita' : 'tiendas necesitan'} atención`}
        </h2>
        {mal.length > 0 && (
          <ul className="mt-2 divide-y divide-borde">
            {mal.map(({ tienda, salud }) => (
              <li key={tienda.id} className="py-2.5">
                <div className="flex flex-wrap items-center gap-x-3"><span className="font-semibold wrap-anywhere">{tienda.nombre}</span><Chip grupo={salud.grupo}>{salud.etiqueta}</Chip></div>
                <p className="text-sm text-suave">{salud.frase}</p>
              </li>
            ))}
          </ul>
        )}
        <Link href="/admin/tiendas" className={`${SEGUNDO} mt-3 w-fit`}>Ver las tiendas</Link>
      </section>

      <section className="rounded-2xl bg-superficie p-4 sm:p-6">
        <h2 className="text-lg font-bold">Por tienda</h2>
        <p className="mt-1 text-sm text-suave">Las salidas son de los últimos 30 días. Las cifras se recalculan cada 6 horas.</p>
        <table className="mt-3 w-full text-left text-sm tabular-nums">
          <thead>
            <tr className="border-b border-borde text-suave">
              <th className="py-2 pr-2 font-normal">Tienda</th>
              <th className="py-2 pl-2 text-right font-normal">Salidas</th>
              <th className="py-2 pl-2 text-right font-normal">Ofertas</th>
              <th className="py-2 pl-2 text-right font-normal">Productos</th>
            </tr>
          </thead>
          <tbody>
            {porTienda.map(t => (
              <tr key={t.tienda_id} className="border-b border-borde last:border-0">
                <td className="py-2 pr-2 font-semibold wrap-anywhere">{t.nombre}</td>
                <td className="py-2 pl-2 text-right">{n(salidas.get(t.tienda_id) ?? 0)}</td>
                <td className="py-2 pl-2 text-right">{n(t.ofertas)}</td>
                <td className="py-2 pl-2 text-right">{n(t.productos)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="rounded-2xl bg-superficie p-4 sm:p-6">
        <h2 className="text-lg font-bold">Problemas en los datos, últimos 7 días</h2>
        {r.incidencias.length === 0 ? <p className="mt-2 text-suave">Ninguno.</p> : (
          <ul className="mt-2 divide-y divide-borde">
            {r.incidencias.map(i => (
              <li key={i.regla_id} className="flex justify-between gap-3 py-2">
                <span>{nombreRegla(i.regla_id)}</span>
                <span className="font-semibold tabular-nums">{n(i.n)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </PanelAdmin>
  );
}

export default function Resumen() {
  return (
    <Suspense fallback={<PanelCargando />}>
      <Contenido />
    </Suspense>
  );
}
