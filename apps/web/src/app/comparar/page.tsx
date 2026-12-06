import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { accionesTarjeta } from '@/components/acciones-tarjeta';
import { precio, Stock, tarjetaDeProducto } from '@/components/ofertas';
import { SenalDePrecio } from '@/components/senal-precio';
import { filasDeCaracteristicas } from '@/lib/comparacion';
import { leerIds } from '@/lib/comparar';
import { atributosCacheados, fichaProducto } from '@/lib/datos';
import { ofertaMasBarata, precioTitular, senalDePrecio } from '@/lib/ofertas';
import { QuitarDeComparacion, VaciarComparacion } from './controles';

export const metadata: Metadata = { title: 'Comparar productos', robots: { index: false, follow: true } };

/** Cada dato ocupa dos filas: su nombre a lo ancho y debajo un valor por producto. Así cabe en un teléfono. */
function Dato({ nombre, valores }: { nombre: string; valores: React.ReactNode[] }) {
  return (
    <>
      <tr>
        <th colSpan={valores.length} scope="colgroup" className="border-t border-borde px-2 pt-3 text-left text-xs font-semibold uppercase tracking-wide text-suave">{nombre}</th>
      </tr>
      <tr>
        {valores.map((v, i) => <td key={i} className="break-words px-2 pb-3 pt-1 align-top">{v}</td>)}
      </tr>
    </>
  );
}

async function Contenido({ searchParams }: { searchParams: PageProps<'/comparar'>['searchParams'] }) {
  const pedidos = leerIds((await searchParams).p);
  const fichas = (await Promise.all(pedidos.map(fichaProducto))).filter(f => f !== null && f.producto.ofertas.length > 0).map(f => f!);
  if (fichas.length < 2) {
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
  const ids = fichas.map(f => f.producto.id);
  // Sin características la comparación sigue sirviendo: precios, tiendas y disponibilidad salen de la ficha.
  const caracteristicas = filasDeCaracteristicas(ids, await atributosCacheados(ids).catch(() => []));
  const precios = fichas.map(f => precioTitular(f.producto.ofertas));
  const conPrecio = precios.filter(p => p !== null);
  const menor = new Set(conPrecio).size > 1 ? Math.min(...conPrecio) : null;

  return (
    <table className="mt-4 w-full table-fixed border-collapse text-sm sm:text-base">
      <caption className="sr-only">Comparación de {fichas.length} productos</caption>
      <thead>
        <tr>
          {fichas.map(({ producto: p }) => (
            <th key={p.id} scope="col" className="px-2 pb-3 text-left align-top font-semibold">
              <div className="relative">
                <div className="aspect-square rounded-lg border border-borde bg-white p-2">
                  {p.imagen && <img src={p.imagen} alt="" referrerPolicy="no-referrer" className="size-full object-contain" />}
                </div>
                <div className="absolute right-1 top-1">{accionesTarjeta.esquina(tarjetaDeProducto(p))}</div>
              </div>
              <Link href={`/p/${p.id}`} className="mt-2 line-clamp-4 leading-snug hover:underline">{p.titulo}</Link>
              <QuitarDeComparacion id={p.id} ids={ids} titulo={p.titulo} />
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        <Dato nombre="Precio más bajo" valores={fichas.map((f, i) => (
          <>
            <strong className="block text-lg font-extrabold tabular-nums sm:text-2xl">{precio(precios[i]!)}</strong>
            {menor !== null && precios[i] === menor && <span className="mt-1 inline-block rounded-full bg-cian px-2 py-0.5 text-xs font-semibold text-en-cian">El más barato</span>}
            <SenalDePrecio senal={senalDePrecio(f.historial, precios[i]!, f.generadaEn)} />
          </>
        ))} />
        <Dato nombre="Dónde" valores={fichas.map(f => {
          const barata = ofertaMasBarata(f.producto.ofertas);
          return barata ? (
            <a href={barata.ir} target="_blank" rel="noopener nofollow" className="flex min-h-11 items-center justify-center rounded-lg bg-accion px-2 py-1 text-center font-bold text-en-accion hover:bg-accion-fuerte">
              Ir a {barata.tienda}<span className="sr-only"> (se abre en otra pestaña)</span>
            </a>
          ) : '—';
        })} />
        <Dato nombre="Tiendas" valores={fichas.map(f => f.producto.numTiendas === 1 ? '1 tienda' : `${f.producto.numTiendas} tiendas`)} />
        <Dato nombre="Disponibilidad" valores={fichas.map(f => <Stock disponible={f.producto.ofertas.some(o => o.disponible)} />)} />
        <Dato nombre="Marca" valores={fichas.map(f => f.producto.marca ?? '—')} />
        {caracteristicas.map(c => <Dato key={c.clave} nombre={c.nombre} valores={c.valores} />)}
      </tbody>
    </table>
  );
}

export default function Comparar(props: PageProps<'/comparar'>) {
  return (
    <section className="mx-auto max-w-4xl rounded-2xl bg-superficie p-3 sm:p-6">
      <h1 className="px-2 text-2xl font-extrabold tracking-tight">Comparar productos</h1>
      <Suspense fallback={<p className="mt-3 px-2 text-suave">Cargando…</p>}>
        <Contenido searchParams={props.searchParams} />
      </Suspense>
    </section>
  );
}
