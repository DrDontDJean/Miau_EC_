'use client';

import { useActionState, useState } from 'react';
import { useFocoConfirmacion } from '@/components/foco-confirmacion';
import { actualizarTienda, cambiarEstadoTienda, type EstadoAdmin } from '../acciones-panel';
import type { FilaResumenTienda, FilaUltimaCorrida, Tienda } from '@/lib/admin-datos';
import { FichaTienda } from './ficha';

const CAMPO = 'min-h-11 w-full rounded-lg border border-borde-control bg-superficie px-3 text-sm';

export function FilaTienda({ tienda, cifras, corrida }: { tienda: Tienda; cifras?: FilaResumenTienda; corrida?: FilaUltimaCorrida }) {
  const [edit, accionEdit, enviandoEdit] = useActionState<EstadoAdmin, FormData>(actualizarTienda, {});
  const [estado, accionEstado, enviandoEstado] = useActionState<EstadoAdmin, FormData>(cambiarEstadoTienda, {});
  const [confirmando, setConfirmando] = useState(false);
  const { disparador, panel } = useFocoConfirmacion(confirmando);
  const [motivo, setMotivo] = useState('');
  const pausada = tienda.estado === 'pausada';
  const sinPermiso = tienda.estado === 'sin_permiso';

  return (
    <div className="rounded-xl border border-borde p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 wrap-anywhere">
          <p className="font-semibold">{tienda.nombre}</p>
          <p className="text-sm text-suave">{tienda.id} · {tienda.plataforma} · estado: {tienda.estado}
            {tienda.motivo_estado && <> ({tienda.motivo_estado})</>}
          </p>
        </div>
        {!sinPermiso && !confirmando && (
          <button type="button" ref={disparador} onClick={() => setConfirmando(true)}
            className="min-h-11 rounded-lg border border-borde-control px-3 font-semibold transition-colors hover:bg-seccion">
            {pausada ? 'Activar' : 'Pausar'}
          </button>
        )}
      </div>

      {confirmando && (
        <form ref={panel} action={accionEstado} className="mt-3 flex flex-col gap-2 rounded-lg bg-seccion p-3">
          <input type="hidden" name="id" value={tienda.id} />
          <input type="hidden" name="estado" value={pausada ? 'activa' : 'pausada'} />
          <label className="flex flex-col gap-1">
            <span className="text-sm font-semibold">Motivo (obligatorio)</span>
            <input type="text" name="motivo" required minLength={3} maxLength={300} value={motivo} onChange={e => setMotivo(e.target.value)} className={CAMPO} />
          </label>
          {estado.error && <p role="alert" className="text-sm font-semibold text-error">{estado.error}</p>}
          <div className="flex gap-2">
            <button type="submit" disabled={enviandoEstado || motivo.trim().length < 3}
              className="min-h-11 rounded-lg bg-accion px-4 font-semibold text-en-accion disabled:opacity-50">
              {enviandoEstado ? 'Guardando…' : `Confirmar ${pausada ? 'activar' : 'pausar'}`}
            </button>
            <button type="button" onClick={() => { setConfirmando(false); setMotivo(''); }}
              className="min-h-11 rounded-lg border border-borde-control px-4 font-semibold">Cancelar</button>
          </div>
        </form>
      )}

      <form action={accionEdit} className="mt-3 flex flex-wrap items-end gap-3">
        <input type="hidden" name="id" value={tienda.id} />
        <label className="flex flex-col gap-1">
          <span className="text-sm">Nombre</span>
          <input type="text" name="nombre" defaultValue={tienda.nombre} required minLength={2} maxLength={80} className={CAMPO} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm">Peticiones/seg (máx. 1)</span>
          <input type="number" name="peticiones_por_segundo" defaultValue={tienda.peticiones_por_segundo} step="0.01" min={0.01} max={1} required className={`${CAMPO} w-32`} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm">Páginas por corrida</span>
          <input type="number" name="paginas_por_corrida" defaultValue={tienda.paginas_por_corrida} step="1" min={1} max={10000} required className={`${CAMPO} w-32`} />
        </label>
        <button type="submit" disabled={enviandoEdit} className="min-h-11 rounded-lg border border-borde-control px-4 font-semibold transition-colors hover:bg-seccion disabled:opacity-50">
          {enviandoEdit ? 'Guardando…' : 'Guardar'}
        </button>
      </form>
      {edit.error && <p role="alert" className="mt-2 text-sm font-semibold text-error">{edit.error}</p>}
      {edit.mensaje && <p role="status" className="mt-2 text-sm font-semibold text-exito">{edit.mensaje}</p>}
      <FichaTienda tienda={tienda} cifras={cifras} corrida={corrida} />
    </div>
  );
}
