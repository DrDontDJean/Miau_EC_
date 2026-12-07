'use client';

import { useActionState, useState } from 'react';
import { useFocoConfirmacion } from '@/components/foco-confirmacion';
import { corregirProducto, ocultarProducto, type EstadoAdmin } from '../acciones-panel';
import type { ProductoAdmin } from '@/lib/admin-datos';

const CAMPO = 'min-h-11 w-full rounded-lg border border-borde-control bg-superficie px-3 text-sm';

export function FilaProducto({ producto, categorias }: { producto: ProductoAdmin; categorias: string[] }) {
  const [edit, accionEdit, enviandoEdit] = useActionState<EstadoAdmin, FormData>(corregirProducto, {});
  const [oc, accionOcultar, enviandoOcultar] = useActionState<EstadoAdmin, FormData>(ocultarProducto, {});
  const [confirmando, setConfirmando] = useState(false);
  const { disparador, panel } = useFocoConfirmacion(confirmando);
  const [motivo, setMotivo] = useState('');

  return (
    <div className="rounded-xl border border-borde p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 wrap-anywhere">
          <p className="font-semibold">{producto.titulo}</p>
          <p className="text-sm text-suave">
            {producto.id} · {producto.num_tiendas} tienda(s){producto.oculto && <> · oculto: {producto.motivo_oculto}</>}
          </p>
        </div>
        {!confirmando && (
          <button type="button" ref={disparador} onClick={() => setConfirmando(true)}
            className="min-h-11 rounded-lg border border-borde-control px-3 font-semibold transition-colors hover:bg-seccion">
            {producto.oculto ? 'Mostrar' : 'Ocultar'}
          </button>
        )}
      </div>

      {confirmando && (
        <form ref={panel} action={accionOcultar} className="mt-3 flex flex-col gap-2 rounded-lg bg-seccion p-3">
          <input type="hidden" name="id" value={producto.id} />
          <input type="hidden" name="oculto" value={producto.oculto ? '0' : '1'} />
          {!producto.oculto && (
            <label className="flex flex-col gap-1">
              <span className="text-sm font-semibold">Motivo (obligatorio)</span>
              <input type="text" name="motivo" required minLength={3} maxLength={300} value={motivo} onChange={e => setMotivo(e.target.value)} className={CAMPO} />
            </label>
          )}
          {oc.error && <p role="alert" className="text-sm font-semibold text-error">{oc.error}</p>}
          <div className="flex gap-2">
            <button type="submit" disabled={enviandoOcultar || (!producto.oculto && motivo.trim().length < 3)}
              className="min-h-11 rounded-lg bg-accion px-4 font-semibold text-en-accion disabled:opacity-50">
              {enviandoOcultar ? 'Guardando…' : `Confirmar ${producto.oculto ? 'mostrar' : 'ocultar'}`}
            </button>
            <button type="button" onClick={() => { setConfirmando(false); setMotivo(''); }}
              className="min-h-11 rounded-lg border border-borde-control px-4 font-semibold">Cancelar</button>
          </div>
        </form>
      )}

      <form action={accionEdit} className="mt-3 flex flex-wrap items-end gap-3">
        <input type="hidden" name="id" value={producto.id} />
        <label className="flex flex-1 flex-col gap-1" style={{ minWidth: '16rem' }}>
          <span className="text-sm">Título</span>
          <input type="text" name="titulo" defaultValue={producto.titulo} required minLength={3} maxLength={300} className={CAMPO} />
        </label>
        <label className="flex flex-1 flex-col gap-1" style={{ minWidth: '16rem' }}>
          <span className="text-sm">Imagen (https://)</span>
          <input type="text" name="imagen_url" defaultValue={producto.imagen_url ?? ''} className={CAMPO} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm">Categoría</span>
          <select name="categoria" defaultValue={producto.categoria ?? ''} className={CAMPO}>
            <option value="">(sin cambiar)</option>
            {categorias.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <button type="submit" disabled={enviandoEdit} className="min-h-11 rounded-lg border border-borde-control px-4 font-semibold transition-colors hover:bg-seccion disabled:opacity-50">
          {enviandoEdit ? 'Guardando…' : 'Guardar'}
        </button>
      </form>
      {edit.error && <p role="alert" className="mt-2 text-sm font-semibold text-error">{edit.error}</p>}
      {edit.mensaje && <p role="status" className="mt-2 text-sm font-semibold text-exito">{edit.mensaje}</p>}
    </div>
  );
}
