'use client';

import { useCallback, useRef, useState } from 'react';
import { diaCorto } from '@/lib/fechas';
import { etiquetasSinChoque, msDeDia, precioEn, vertices, type Serie } from '@/lib/historial';
import { CLASE_DESEO } from './corazon';
import { precio } from './ofertas';

export type CambioDePrecio = { id: number; tienda: string; de: number; a: number; fecha: string };

type Props = { series: Serie[]; inicio: number; hoy: number; resumen: string; cambios: CambioDePrecio[] };
type Linea = Serie & { color: string };

const CAMBIOS_A_LA_VISTA = 6;

/** Gráfico del historial con líneas de pico a pico, y una vista ampliada para recorrerlo tienda por tienda y día por día. */
export function HistorialAmpliable({ series, inicio, hoy, resumen, cambios }: Props) {
  const lineas: Linea[] = series.map((s, i) => ({ ...s, color: `var(--serie-${(i % 6) + 1})` }));
  const porPrecio = [...lineas].sort((a, b) => a.puntos.at(-1)!.precio - b.puntos.at(-1)!.precio);

  const [ampliado, setAmpliado] = useState(false);
  // La ampliada abre con la tienda más barata resaltada; null las muestra todas.
  const [marcada, setMarcada] = useState<number | null>(() => porPrecio.find(s => precioEn(s, hoy) !== null)?.id ?? null);
  const [cursor, setCursor] = useState<number | null>(null);
  const raiz = useRef<HTMLDivElement>(null);

  const alternar = () => {
    setAmpliado(a => !a);
    setCursor(null);
    // Se lleva a la vista la sección entera, con su título: al ampliar o reducir cambia mucho de alto.
    requestAnimationFrame(() => raiz.current?.closest('section')?.scrollIntoView({ block: ampliado ? 'nearest' : 'start' }));
  };

  const dia = cursor ?? hoy;
  const elegida = lineas.find(s => s.id === marcada);
  const visibles = ampliado && elegida ? cambios.filter(c => c.id === elegida.id) : cambios;
  const lista = ampliado ? visibles : visibles.slice(0, CAMBIOS_A_LA_VISTA);

  return (
    <div ref={raiz}>
      {ampliado ? (
        <Ampliado lineas={lineas} inicio={inicio} hoy={hoy} dia={dia} elegida={elegida} resumen={resumen}
          onMarcar={setMarcada} onDia={d => setCursor(Math.max(inicio, Math.min(hoy, d)))} />
      ) : (
        <div className="mt-4 grid gap-5 lg:grid-cols-[1fr_15rem] lg:items-start">
          <figure>
            <Dibujo lineas={[...porPrecio].reverse()} inicio={inicio} hoy={hoy} ancho={480} alto={230} izq={82}
              claseTexto="eje" etiqueta={`Historial de precios por tienda. ${resumen}`} />
          </figure>
          <ul className="flex flex-col gap-2.5 lg:pt-2">
            <li className="sr-only">Precio de hoy por tienda:</li>
            {porPrecio.map(s => <FilaPrecio key={s.id} linea={s} valor={s.puntos.at(-1)!.precio} />)}
          </ul>
        </div>
      )}
      <button type="button" aria-expanded={ampliado} onClick={alternar} className={`mt-4 ${CLASE_DESEO}`}>
        {ampliado ? 'Reducir el historial' : 'Ver historial ampliado'}
      </button>
      <p className="mt-4 text-sm text-suave">Solo se guarda un tramo nuevo cuando el precio o la disponibilidad cambian.</p>
      {cambios.length > 0 && (
        <>
          <h3 className="mt-5 font-bold">{ampliado && elegida ? `Cambios registrados en ${elegida.tienda}` : 'Cambios registrados'}</h3>
          {lista.length ? (
            <ul className="mt-1 divide-y divide-borde border-y border-borde text-sm">
              {lista.map((c, i) => (
                <li key={i} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2">
                  <span><strong>{c.tienda}</strong> {c.a < c.de ? 'bajó' : 'subió'} de <span className="tabular-nums">{precio(c.de)}</span> a <strong className="tabular-nums">{precio(c.a)}</strong></span>
                  <span className="text-suave">{c.fecha}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm text-suave">No ha cambiado de precio desde que se sigue.</p>
          )}
        </>
      )}
    </div>
  );
}

function FilaPrecio({ linea, valor }: { linea: Linea; valor: number | null }) {
  return (
    <li className="flex items-center gap-2.5">
      <span aria-hidden="true" className="size-3 shrink-0 rounded-sm" style={{ background: linea.color }} />
      <span className="min-w-0 flex-1 truncate font-semibold">{linea.tienda}</span>
      <span className="tabular-nums text-suave">{valor === null ? 'sin dato' : precio(valor)}</span>
    </li>
  );
}

const CLASE_PASTILLA = 'flex min-h-10 items-center gap-2 rounded-full border border-borde-control px-3 text-sm font-semibold transition-colors hover:bg-seccion aria-pressed:border-accion aria-pressed:bg-accion aria-pressed:text-en-accion';

function Ampliado({ lineas, inicio, hoy, dia, elegida, resumen, onMarcar, onDia }: {
  lineas: Linea[]; inicio: number; hoy: number; dia: number; elegida: Linea | undefined; resumen: string;
  onMarcar: (id: number | null) => void; onDia: (dia: number) => void;
}) {
  const [ancho, setAncho] = useState(640);
  // El dibujo ampliado va en píxeles reales: así el texto no encoge en el teléfono.
  const medir = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    const observador = new ResizeObserver(([e]) => setAncho(Math.round(e!.contentRect.width)));
    observador.observe(el);
    return () => observador.disconnect();
  }, []);

  const izq = 44;
  const fin = Math.max(hoy, inicio + 1);
  const alMover = (e: React.PointerEvent<HTMLDivElement>) => {
    const caja = e.currentTarget.getBoundingClientRect();
    const parte = (e.clientX - caja.left - izq) / (caja.width - izq - MARGEN_DERECHO);
    onDia(Math.round(inicio + parte * (fin - inicio)));
  };
  const alTeclear = (e: React.KeyboardEvent) => {
    const destino = { ArrowLeft: dia - 1, ArrowDown: dia - 1, ArrowRight: dia + 1, ArrowUp: dia + 1, Home: inicio, End: hoy }[e.key];
    if (destino === undefined) return;
    e.preventDefault();
    onDia(destino);
  };

  const fecha = dia >= hoy ? 'Hoy' : diaCorto(msDeDia(dia));
  const delDia = lineas.map(s => ({ s, valor: precioEn(s, dia) })).sort((a, b) => (a.valor ?? Infinity) - (b.valor ?? Infinity));
  const marcado = elegida ? { s: elegida, valor: precioEn(elegida, dia) } : delDia[0]!;
  const lectura = marcado.valor === null ? `${marcado.s.tienda}: sin dato` : `${elegida ? '' : 'desde '}${precio(marcado.valor)} en ${marcado.s.tienda}`;
  // La resaltada se dibuja al final para quedar encima.
  const orden = [...lineas].sort((a, b) => Number(a.id === elegida?.id) - Number(b.id === elegida?.id));

  return (
    <div className="mt-4">
      {lineas.length > 1 && (
        <div role="group" aria-label="Tienda resaltada" className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={!elegida} onClick={() => onMarcar(null)} className={CLASE_PASTILLA}>Todas</button>
          {lineas.map(s => (
            <button key={s.id} type="button" aria-pressed={elegida?.id === s.id} onClick={() => onMarcar(s.id)} className={CLASE_PASTILLA}>
              <span aria-hidden="true" className="size-3 shrink-0 rounded-sm ring-1 ring-superficie" style={{ background: s.color }} />
              {s.tienda}
            </button>
          ))}
        </div>
      )}
      <p className="mt-3 tabular-nums"><strong>{fecha}</strong> · {lectura}</p>
      <div ref={medir} role="slider" tabIndex={0} aria-label="Fecha que se lee en el gráfico" aria-valuemin={inicio} aria-valuemax={hoy}
        aria-valuenow={dia} aria-valuetext={`${fecha}: ${lectura}`} onKeyDown={alTeclear} onPointerDown={alMover} onPointerMove={alMover}
        className="mt-1 cursor-crosshair touch-pan-y select-none">
        <Dibujo lineas={orden} inicio={inicio} hoy={hoy} ancho={ancho} alto={ancho < 420 ? 300 : 360} izq={izq}
          marcada={elegida?.id} cursor={dia} detallado etiqueta={`Historial ampliado de precios por tienda. ${resumen}`} />
      </div>
      <p className="mt-1 text-sm text-suave">Toque o pase el cursor por el gráfico para ver los precios de otra fecha.</p>
      <h3 className="mt-4 font-bold">{dia >= hoy ? 'Precios de hoy' : `Precios el ${fecha}`}</h3>
      <ul className="mt-2 grid gap-x-8 gap-y-2.5 sm:grid-cols-2">
        {delDia.map(({ s, valor }) => <FilaPrecio key={s.id} linea={s} valor={valor} />)}
      </ul>
    </div>
  );
}

const MARGEN_DERECHO = 16;

function Dibujo({ lineas, inicio, hoy, ancho, alto, izq, etiqueta, claseTexto, detallado = false, marcada, cursor }: {
  lineas: Linea[]; inicio: number; hoy: number; ancho: number; alto: number; izq: number; etiqueta: string;
  claseTexto?: string; detallado?: boolean; marcada?: number; cursor?: number;
}) {
  const precios = lineas.flatMap(s => s.puntos.map(p => p.precio));
  const [menor, mayor] = [Math.min(...precios), Math.max(...precios)];
  // Con un precio que no cambió basta una línea de referencia; el eje no repite el mismo importe tres veces.
  const plano = menor === mayor;
  const min = menor * (plano ? 0.9 : 0.97);
  const max = mayor * (plano ? 1.1 : 1.03);
  const marcasY = plano ? [menor] : (detallado ? [0, 0.25, 0.5, 0.75, 1] : [0, 1 / 3, 2 / 3, 1]).map(f => min + (max - min) * f);

  const fin = Math.max(hoy, inicio + 1);
  const [arriba, abajo] = [detallado ? 22 : 10, detallado ? 26 : 30];
  const base = alto - abajo;
  const x = (dia: number) => izq + ((dia - inicio) / (fin - inicio)) * (ancho - izq - MARGEN_DERECHO);
  const y = (p: number) => arriba + (1 - (p - min) / (max - min || 1)) * (base - arriba);

  const tramosX = detallado && ancho >= 420 ? 5 : 3;
  const marcasX = [...new Set(Array.from({ length: tramosX + 1 }, (_, i) => Math.round(inicio + ((fin - inicio) * i) / tramosX)))];

  const resaltada = lineas.find(s => s.id === marcada);
  const etiquetas = resaltada ? etiquetasSinChoque(porImportancia(resaltada).map(p => (
    { x: x(p.dia), y: y(p.precio), texto: precio(p.precio), abajo: p.baja })), ancho, base) : [];

  return (
    <svg viewBox={`0 0 ${ancho} ${alto}`} className="block w-full" role="img" aria-label={etiqueta} style={detallado ? { height: alto } : undefined}>
      {marcasY.map(p => (
        <g key={p}>
          <line x1={izq} x2={ancho - MARGEN_DERECHO} y1={y(p)} y2={y(p)} stroke="var(--borde)" />
          <text x={izq - 6} y={y(p) + 4} textAnchor="end" className={claseTexto} fontSize={claseTexto ? undefined : 12} fill="var(--suave)">
            {/* En un margen estrecho, redondear repetiría importes en el eje. */}
            {precio(max - min < 8 ? p : Math.round(p)).replace(/,00$/, '')}
          </text>
        </g>
      ))}
      <line x1={izq} x2={ancho - MARGEN_DERECHO} y1={base} y2={base} stroke="var(--borde-control)" />
      {marcasX.map((d, i) => (
        <text key={d} x={x(d)} y={alto - 6} className={claseTexto} fontSize={claseTexto ? undefined : 12} fill="var(--suave)"
          textAnchor={i === 0 ? 'start' : i === marcasX.length - 1 ? 'end' : 'middle'}>
          {d >= hoy ? 'hoy' : diaCorto(msDeDia(d))}
        </text>
      ))}
      {lineas.map(s => {
        const apagada = resaltada !== undefined && s.id !== resaltada.id;
        const color = apagada ? 'var(--borde-control)' : s.color;
        return (
          <g key={s.id} opacity={apagada ? 0.4 : 1}>
            <polyline points={vertices(s).map(p => `${x(p.dia)},${y(p.precio)}`).join(' ')} fill="none" stroke={color}
              strokeWidth={s.id === resaltada?.id ? 3 : apagada ? 1.5 : 2} strokeLinejoin="round" strokeLinecap="round" />
            {!apagada && s.puntos.map(p => (
              <circle key={p.dia} cx={x(p.dia)} cy={y(p.precio)} r={detallado ? 4 : 3} fill={color} stroke="var(--superficie)" strokeWidth="1.5" />
            ))}
          </g>
        );
      })}
      {cursor !== undefined && <line x1={x(cursor)} x2={x(cursor)} y1={arriba} y2={base} stroke="var(--texto)" strokeDasharray="3 3" />}
      {etiquetas.map(e => (
        <text key={`${e.x}-${e.y}`} x={e.x} y={e.y} textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--texto)"
          stroke="var(--superficie)" strokeWidth="3" paintOrder="stroke" className="tabular-nums">
          {e.texto}
        </text>
      ))}
    </svg>
  );
}

/** Los puntos de una línea, primero los que no pueden quedarse sin precio: el último, el más bajo y el más alto. */
function porImportancia({ puntos }: Serie) {
  const conSentido = puntos.map((p, i) => ({ ...p, baja: i > 0 && p.precio < puntos[i - 1]!.precio }));
  const porValor = [...conSentido].sort((a, b) => a.precio - b.precio);
  return [...new Set([conSentido.at(-1)!, porValor[0]!, porValor.at(-1)!, ...conSentido])];
}
