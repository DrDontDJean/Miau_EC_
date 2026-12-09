'use client';

import { useActionState, useState } from 'react';
import { useFocoConfirmacion } from '@/components/foco-confirmacion';
import { cambiarRol, type EstadoAdmin } from '../../acciones-panel';
import type { UsuarioAdmin } from '@/lib/admin-datos';
import { Aviso, FILA, PRINCIPAL, SEGUNDO } from '../../piezas';

export const COLUMNAS = 'lg:grid-cols-[minmax(0,1fr)_8rem_7rem_8rem_2.75rem]';
const fecha = (v: string | null) => (v ? new Date(v).toLocaleDateString('es-EC', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Guayaquil' }) : null);

export function FilaUsuario({ usuario }: { usuario: UsuarioAdmin }) {
  const [estado, accion, enviando] = useActionState<EstadoAdmin, FormData>(cambiarRol, {});
  const [confirmando, setConfirmando] = useState(false);
  const [visto, setVisto] = useState(estado);
  const { disparador, panel } = useFocoConfirmacion(confirmando);
  const esAdmin = usuario.rol === 'admin';
  if (estado !== visto) {
    setVisto(estado);
    if (estado.mensaje) setConfirmando(false);
  }
  const ingreso = fecha(usuario.ultimo_ingreso);

  const rol = esAdmin ? 'Administrador' : 'Usuario';

  return (
    <li className={`${FILA} py-2`}>
      <div className={`grid grid-cols-[minmax(0,1fr)_2.75rem] items-center gap-x-3 ${COLUMNAS}`}>
        <p className="font-semibold wrap-anywhere">{usuario.email}</p>
        <p className="col-start-1 text-sm text-suave tabular-nums lg:hidden">{rol}, alta {fecha(usuario.creado_en)}{ingreso ? `, último ingreso ${ingreso}` : ', sin ingresos'}</p>
        <p className={`hidden text-sm lg:block ${esAdmin ? 'font-bold' : 'text-suave'}`}>{rol}</p>
        <p className="hidden text-sm tabular-nums lg:block"><span className="sr-only">Alta: </span>{fecha(usuario.creado_en)}</p>
        <p className="hidden text-sm tabular-nums lg:block"><span className="sr-only">Último ingreso: </span>{ingreso ?? 'Nunca'}</p>
        {/* El cambio de rol no se ofrece a la vista en cada fila: primero se pide, luego se confirma. */}
        <button type="button" ref={disparador} aria-expanded={confirmando} onClick={() => setConfirmando(v => !v)}
          className="col-start-2 row-span-2 row-start-1 grid size-11 place-items-center rounded-md hover:bg-seccion lg:col-start-5 lg:row-span-1">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 fill-current"><path d="M5 10.5a1.5 1.5 0 1 1 0 3a1.5 1.5 0 0 1 0-3M12 10.5a1.5 1.5 0 1 1 0 3a1.5 1.5 0 0 1 0-3M19 10.5a1.5 1.5 0 1 1 0 3a1.5 1.5 0 0 1 0-3" /></svg>
          <span className="sr-only">Cambiar el rol de {usuario.email}</span>
        </button>
      </div>
      {confirmando && (
        <form ref={panel} action={accion} className="mt-2 flex max-w-md flex-col gap-2 rounded-md bg-resalte p-3">
          <input type="hidden" name="usuario" value={usuario.id} />
          <input type="hidden" name="rol" value={esAdmin ? 'usuario' : 'admin'} />
          <p className="text-sm font-semibold wrap-anywhere">{esAdmin ? `¿Quitar a ${usuario.email} el rol de administrador?` : `¿Dar a ${usuario.email} el rol de administrador?`}</p>
          {estado.error && <Aviso estado={estado} />}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={enviando} className={PRINCIPAL}>{enviando ? 'Guardando…' : esAdmin ? 'Quitar rol' : 'Dar rol de admin'}</button>
            <button type="button" onClick={() => setConfirmando(false)} className={SEGUNDO}>Cancelar</button>
          </div>
        </form>
      )}
      {!confirmando && estado.mensaje && <Aviso estado={estado} />}
    </li>
  );
}
