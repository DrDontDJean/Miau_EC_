import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { accionesTarjeta } from '@/components/acciones-tarjeta';
import { FotoProducto } from '@/components/foto-producto';
import { precio, tarjetaDeProducto } from '@/components/ofertas';
import { SenalDePrecio } from '@/components/senal-precio';
import { filasDeCaracteristicas, filasPorTienda, veredicto } from '@/lib/comparacion';
import { leerIds } from '@/lib/comparar';
import { atributosCacheados, fichaProducto } from '@/lib/datos';
import { diaCorto } from '@/lib/fechas';
import { ofertaMasBarata, precioTitular, senalDePrecio } from '@/lib/ofertas';
import { QuitarDeComparacion, VaciarComparacion } from './controles';

export const metadata: Metadata = { title: 'Comparar productos', robots: { index: false, follow: true } };

/** La primera columna lleva el nombre de la fila; las demás, un producto cada una. */
function Columnas({ ids }: { ids: string[] }) {
  return (
    <colgroup>
      <col className="w-[26%] sm:w-[22%]" />
      {ids.map(id => <col key={id} />)}
    </colgroup>
  );
}

const NOMBRE_FILA = 'py-2 pr-1 text-left text-[11px] font-semibold hyphens-auto wrap-anywhere sm:text-sm';

async function Contenido({ searchParams }: { searchParams: PageProps<'/comparar'>['searchParams'] }) {
  const ids = leerIds((await searchParams).p);
  if (ids.length < 2) {
    return (
      <div className="mt-3">
        <p className="max-w-[60ch] text-suave">
          Elija al menos 2 productos con la casilla «Comparar» de los resultados o de cada producto.{' '}
          <Link href="/" className="font-semibold text-enlace underline">Buscar productos</Link>
        </p>
        <VaciarComparacion />
      </div>
    );
  }
  const fichas = await Promise.all(ids.map(fichaProducto));
  // Sin características la comparación sigue sirviendo: precios y tiendas salen de la ficha.
  const atributos = await atributosCacheados(ids).catch(() => []);
  // Un producto sin ofertas conserva su columna: no desaparece algo que la persona eligió.
  const columnas = ids.map((id, n) => {
    const ficha = fichas[n] ?? null;
    const ofertas = ficha?.producto.ofertas ?? [];
    const actual = precioTitular(ofertas);
    return {
      id, ficha, ofertas,
      titulo: ficha?.producto.titulo ?? 'Producto sin ofertas',
      precio: actual,
      barata: actual === null ? null : ofertaMasBarata(ofertas),
      senal: ficha ? senalDePrecio(ficha.historial, actual, ficha.generadaEn) : null,
    };
  });
  const tiendas = filasPorTienda(columnas.map(c => c.ofertas));
  const fallo = veredicto(columnas.map(c => c.precio), ids.map(id => atributos.find(a => a.id === id)?.categoria ?? null));
  // La fecha más antigua de los precios destacados: ninguno es anterior a ella.
  const fechas = columnas.flatMap(c => (c.barata ? [Date.parse(c.barata.vistoUltimaVez)] : []));
  const caracteristicas = [
    { clave: 'marca', nombre: 'Marca', valores: columnas.map(c => c.ficha?.producto.marca ?? '—') },
    ...filasDeCaracteristicas(ids, atributos),
  ];

  return (
    <>
      {fallo?.tipo === 'mas_barato' && (
        <p className="mt-3 rounded-lg bg-resalte px-3 py-2 text-sm">
          El más barato cuesta <strong className="tabular-nums">{precio(fallo.ahorro)}</strong> menos que el siguiente.
        </p>
      )}
      {fallo?.tipo === 'distintos' && (
        <p className="mt-3 rounded-lg bg-seccion px-3 py-2 text-sm">Son productos de distinto tipo: sus precios no se comparan entre sí.</p>
      )}
      <table className="mt-4 w-full table-fixed border-collapse">
        <caption className="sr-only">Precio de cada producto en cada tienda</caption>
        <Columnas ids={ids} />
        <thead>
          <tr>
            <td />
            {columnas.map((c, n) => (
              <th key={c.id} scope="col" className="px-1 pb-3 text-left align-top font-normal">
                <div className="relative">
                  <div className="aspect-square rounded-lg border border-borde bg-white p-1">
                    <FotoProducto src={c.ficha?.producto.imagen ?? null} alt="" />
                  </div>
                  <QuitarDeComparacion id={c.id} ids={ids} titulo={c.titulo} />
                </div>
                {c.ficha ? (
                  <Link href={`/p/${c.id}`} className="mt-1 line-clamp-3 text-xs font-semibold leading-snug hyphens-auto wrap-anywhere hover:underline sm:text-sm">{c.titulo}</Link>
                ) : <p className="mt-1 text-xs font-semibold leading-snug sm:text-sm">{c.titulo}</p>}
                {fallo?.tipo === 'mas_barato' && fallo.columna === n && (
                  <span className="mt-1 inline-block rounded-full bg-cian px-1 py-0.5 text-[11px] font-semibold whitespace-nowrap text-en-cian max-[359px]:rounded-md max-[359px]:whitespace-normal sm:px-2 sm:text-xs">El más barato</span>
                )}
                {c.precio === null && c.ofertas.length === 0 && <p className="mt-1 text-xs text-suave">No está en ninguna tienda ahora.</p>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {tiendas.map(t => (
            <tr key={t.id} className="border-t border-borde">
              <th scope="row" className={NOMBRE_FILA}>{t.nombre}</th>
              {t.ofertas.map((o, n) => (
                <td key={ids[n]} className="px-0.5 py-1 align-middle sm:px-1">
                  {!o ? <span className="block px-1 text-sm text-suave">—</span>
                    : !o.disponible ? <span className="block px-1 text-xs font-semibold text-suave sm:text-sm">Agotado</span>
                    : (
                      <a href={o.ir} target="_blank" rel="noopener nofollow"
                        className={`flex min-h-11 flex-col justify-center rounded-lg px-1 text-[13px] font-extrabold tabular-nums transition-[scale] duration-150 ease-out wrap-anywhere active:scale-[0.97] max-[359px]:px-0.5 max-[359px]:text-[10px] sm:px-2 sm:text-base ${
                          columnas[n]!.barata?.id === o.id ? 'bg-cian text-en-cian' : 'bg-seccion'}`}>
                        {precio(o.precio)}
                        {o.vigente === false && <span className="text-[11px] font-semibold">sin actualizar</span>}
                        <span className="sr-only">{columnas[n]!.barata?.id === o.id ? ', el precio más bajo de este producto,' : ''} en {t.nombre} (se abre en otra pestaña)</span>
                      </a>
                    )}
                </td>
              ))}
            </tr>
          ))}
          {columnas.some(c => c.senal) && (
            <tr className="border-t border-borde">
              <th scope="row" className={NOMBRE_FILA}>Historial</th>
              {columnas.map(c => (
                <td key={c.id} className="px-1 pb-2 align-top text-xs [&_p]:text-xs">
                  <SenalDePrecio senal={c.senal} />
                </td>
              ))}
            </tr>
          )}
          <tr className="border-t border-borde">
            <th scope="row" className={NOMBRE_FILA}>Mi lista</th>
            {columnas.map(c => (
              <td key={c.id} className="p-1">
                {c.ficha && <div className="flex">{accionesTarjeta.esquina(tarjetaDeProducto(c.ficha.producto))}</div>}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      {fechas.length > 0 && (
        <p className="mt-2 text-xs text-suave">
          Pulse un precio para ir a la tienda. En cian, el más bajo de cada producto. Actualizado {diaCorto(Math.min(...fechas))}.
        </p>
      )}
      <details className="mt-4 border-t border-borde">
        <summary className="flex min-h-11 cursor-pointer items-center font-bold">Ver características</summary>
        <table className="w-full table-fixed border-collapse text-sm">
          <caption className="sr-only">Características de cada producto</caption>
          <Columnas ids={ids} />
          <tbody>
            {caracteristicas.map(f => (
              <tr key={f.clave} className="border-t border-borde">
                <th scope="row" className={`${NOMBRE_FILA} align-top text-suave`}>{f.nombre}</th>
                {f.valores.map((v, n) => <td key={ids[n]} className="px-1 py-2 align-top wrap-anywhere">{v}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}

export default function Comparar(props: PageProps<'/comparar'>) {
  return (
    <section className="mx-auto max-w-4xl rounded-2xl bg-superficie p-4 sm:p-6">
      <h1 className="text-2xl font-extrabold tracking-tight">Comparar productos</h1>
      <Suspense fallback={<p className="mt-3 text-suave">Cargando…</p>}>
        <Contenido searchParams={props.searchParams} />
      </Suspense>
    </section>
  );
}
