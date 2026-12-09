'use client';

import { useActionState, useState } from 'react';
import { useFocoConfirmacion } from '@/components/foco-confirmacion';
import type { Corrida, Tienda } from '@/lib/admin-datos';
import { fichaTienda } from '@/lib/ficha-tienda';
import { duracion, NOMBRE_CORRIDA, type Salud } from '@/lib/panel';
import { actualizarFuente, actualizarTienda, cambiarEstadoTienda, type EstadoAdmin } from '../../acciones-panel';
import { Aviso, CAMPO, Chip, PRINCIPAL, SEGUNDO, Tira } from '../../piezas';

const PARTES = ['Lecturas', 'Ajustes', 'Fuente'] as const;
const n = (x: number) => x.toLocaleString('es-EC');
const dia = (iso: string) => new Date(iso).toLocaleString('es-EC', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'America/Guayaquil' });

function Dato({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-suave">{titulo}</dt>
      <dd className="wrap-anywhere">{children}</dd>
    </div>
  );
}

function Enlace({ url }: { url: string }) {
  return <a href={url} target="_blank" rel="noopener noreferrer" className="break-all underline underline-offset-2">{url}</a>;
}

/** Todo lo de una tienda en un solo sitio: estado, pausar, lecturas, ajustes y fuente. */
export function FichaTienda({ tienda, salud, corridas, ofertas, productos }: {
  tienda: Tienda; salud: Salud; corridas: Corrida[]; ofertas: number; productos: number;
}) {
  const [estado, accionEstado, enviandoEstado] = useActionState<EstadoAdmin, FormData>(cambiarEstadoTienda, {});
  const [ajustes, accionAjustes, enviandoAjustes] = useActionState<EstadoAdmin, FormData>(actualizarTienda, {});
  const [fuente, accionFuente, enviandoFuente] = useActionState<EstadoAdmin, FormData>(actualizarFuente, {});
  const [parte, setParte] = useState<(typeof PARTES)[number]>('Lecturas');
  const [pidiendo, setPidiendo] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [visto, setVisto] = useState(estado);
  const { disparador, panel } = useFocoConfirmacion(pidiendo);
  // Guardado el cambio de estado, la confirmación se cierra sola (y el foco vuelve a su botón).
  if (estado !== visto) {
    setVisto(estado);
    if (estado.mensaje) { setPidiendo(false); setMotivo(''); }
  }

  const pausada = tienda.estado === 'pausada';
  const c = corridas[0];
  const f = fichaTienda(tienda);

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <Chip grupo={salud.grupo}>{salud.etiqueta}</Chip>
          <a href={tienda.origen} target="_blank" rel="noopener noreferrer" className="break-all text-suave underline underline-offset-2">
            {tienda.origen.replace('https://', '')}
          </a>
        </div>
        {tienda.estado !== 'sin_permiso' && !pidiendo && (
          <button type="button" ref={disparador} className={SEGUNDO} onClick={() => setPidiendo(true)}>{pausada ? 'Activar' : 'Pausar'}</button>
        )}
      </div>

      <p className="wrap-anywhere">{salud.grupo === 'pausada' && <span className="text-suave">Motivo: </span>}{salud.frase}</p>
      {salud.error && <p className="rounded-md bg-seccion px-3 py-2 text-sm wrap-anywhere">{salud.error}</p>}
      {tienda.estado === 'sin_permiso' && <p className="text-sm text-suave">La ingesta la reactiva sola cuando su robots.txt lo permita.</p>}

      {pidiendo && (
        <form ref={panel} action={accionEstado} className="flex flex-col gap-2 rounded-md bg-resalte p-3">
          <input type="hidden" name="id" value={tienda.id} />
          <input type="hidden" name="estado" value={pausada ? 'activa' : 'pausada'} />
          <label className="flex flex-col gap-1">
            <span className="text-sm font-semibold">Motivo (obligatorio)</span>
            <input type="text" name="motivo" required minLength={3} maxLength={300} value={motivo} onChange={e => setMotivo(e.target.value)} className={CAMPO} />
          </label>
          {estado.error && <Aviso estado={estado} />}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={enviandoEstado || motivo.trim().length < 3} className={PRINCIPAL}>
              {enviandoEstado ? 'Guardando…' : `Confirmar ${pausada ? 'activar' : 'pausar'}`}
            </button>
            <button type="button" className={SEGUNDO} onClick={() => { setPidiendo(false); setMotivo(''); }}>Cancelar</button>
          </div>
        </form>
      )}
      {!pidiendo && estado.mensaje && <Aviso estado={estado} />}

      <div role="group" aria-label={`Partes de la ficha de ${tienda.nombre}`} className="flex gap-5 border-b border-borde">
        {PARTES.map(p => (
          <button key={p} type="button" aria-pressed={parte === p} onClick={() => setParte(p)}
            className={`min-h-11 border-b-[3px] text-sm font-bold ${parte === p ? 'border-borde-accion' : 'border-transparent text-suave hover:text-texto'}`}>{p}</button>
        ))}
      </div>

      {/* Las tres partes siguen montadas: cambiar de una a otra no borra lo escrito. */}
      <div hidden={parte !== 'Lecturas'} className="flex flex-col gap-3">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
          <Dato titulo="Ofertas activas"><b className="tabular-nums">{n(ofertas)}</b></Dato>
          <Dato titulo="Productos"><b className="tabular-nums">{n(productos)}</b></Dato>
          <Dato titulo="Última lectura correcta"><b>{tienda.ultima_lectura_ok ? dia(tienda.ultima_lectura_ok) : 'Nunca'}</b></Dato>
          <Dato titulo="Leídas en la última"><b className="tabular-nums">{c ? n(c.leidas) : '—'}</b></Dato>
          <Dato titulo="Válidas"><b className="tabular-nums">{c ? n(c.validas) : '—'}</b></Dato>
          <Dato titulo="Apartadas"><b className="tabular-nums">{c ? n(c.en_cuarentena) : '—'}</b></Dato>
        </dl>
        <div><p className="text-sm text-suave">Últimas {corridas.length} lecturas</p><Tira grande estados={corridas.map(x => x.estado)} /></div>
        {corridas.length > 0 && (
          <ul className="divide-y divide-borde text-sm">
            {corridas.map(x => (
              <li key={x.id} className="py-2">
                <div className="flex flex-wrap justify-between gap-x-3 tabular-nums">
                  <span>{dia(x.iniciada_en)}</span>
                  <span className="text-suave">{n(x.leidas)} leídas · {duracion(x.iniciada_en, x.terminada_en)}</span>
                  <span className={`w-20 text-right font-semibold ${x.estado === 'fallida' || x.estado === 'sin_permiso' ? 'text-error' : ''}`}>{NOMBRE_CORRIDA[x.estado] ?? x.estado}</span>
                </div>
                {x.error && <p className="text-suave wrap-anywhere">{x.error}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>

      <form hidden={parte !== 'Ajustes'} action={accionAjustes} className="grid gap-3 sm:grid-cols-2">
        <input type="hidden" name="id" value={tienda.id} />
        <label className="flex flex-col gap-1 sm:col-span-2">
          <span className="text-sm">Nombre</span>
          <input type="text" name="nombre" defaultValue={tienda.nombre} required minLength={2} maxLength={80} className={CAMPO} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm">Peticiones por segundo (máx. 1)</span>
          <input type="number" name="peticiones_por_segundo" defaultValue={tienda.peticiones_por_segundo} step="0.01" min={0.01} max={1} required className={CAMPO} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm">Páginas por lectura</span>
          <input type="number" name="paginas_por_corrida" defaultValue={tienda.paginas_por_corrida} step="1" min={1} max={10000} required className={CAMPO} />
        </label>
        <div className="sm:col-span-2"><Aviso estado={ajustes} /></div>
        <button type="submit" disabled={enviandoAjustes} className={`${PRINCIPAL} sm:justify-self-start`}>{enviandoAjustes ? 'Guardando…' : 'Guardar ajustes'}</button>
      </form>

      <div hidden={parte !== 'Fuente'} className="flex flex-col gap-4">
        <dl className="grid gap-3">
          <Dato titulo="Sector">{f.sector}</Dato>
          <Dato titulo="Cómo se lee">{f.fuente}</Dato>
          {f.recorrido && <Dato titulo="Recorrido">{f.recorrido}</Dato>}
          {f.limite && <Dato titulo="A tener en cuenta">{f.limite}</Dato>}
          {f.ejemplo && <Dato titulo="Ejemplo de lectura"><Enlace url={f.ejemplo} /></Dato>}
          {f.documentacion && <Dato titulo="Documentación de la plataforma"><Enlace url={f.documentacion} /></Dato>}
        </dl>
        <form action={accionFuente} className="flex flex-col gap-3 border-t border-borde pt-3">
          <input type="hidden" name="id" value={tienda.id} />
          <p className="text-sm text-suave">La API y el sitemap deben ser https:// y del mismo dominio que la tienda.</p>
          <label className="flex flex-col gap-1">
            <span className="text-sm">API (solo el dominio)</span>
            <input type="text" name="origen_api" defaultValue={tienda.origen_api ?? ''} className={CAMPO} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-sm">Sitemap</span>
            <input type="text" name="url_sitemap" defaultValue={tienda.url_sitemap ?? ''} className={CAMPO} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-sm">Patrón de producto (expresión regular)</span>
            <input type="text" name="patron_producto" defaultValue={tienda.patron_producto ?? ''} className={CAMPO} />
          </label>
          <Aviso estado={fuente} />
          <button type="submit" disabled={enviandoFuente} className={`${PRINCIPAL} self-start`}>{enviandoFuente ? 'Guardando…' : 'Guardar fuente'}</button>
        </form>
      </div>
    </div>
  );
}
