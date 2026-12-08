'use client';

import { useActionState, useState } from 'react';
import { useFocoConfirmacion } from '@/components/foco-confirmacion';
import { cambiarRol, type EstadoAdmin } from '../acciones-panel';
import type { UsuarioAdmin } from '@/lib/admin-datos';
import { Aviso, PRINCIPAL, SEGUNDO } from '../piezas';

export const COLUMNAS = 'md:grid md:grid-cols-[minmax(0,1fr)_7rem_8rem_15rem] md:items-center md:gap-3';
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

  return (
    <li className={`px-2 py-2.5 ${COLUMNAS}`}>
      <p className="font-semibold wrap-anywhere">{usuario.email}</p>
      <p className="text-sm text-suave tabular-nums md:text-base md:text-texto"><span className="md:sr-only">Alta: </span>{fecha(usuario.creado_en)}<span aria-hidden="true" className="md:hidden"> · </span>
        <span className="md:hidden">{ingreso ? `último ingreso ${ingreso}` : 'sin ingresos'}</span></p>
      <p className="hidden tabular-nums md:block"><span className="sr-only">Último ingreso: </span>{ingreso ?? '—'}</p>
      <div className="mt-1 md:mt-0">
        {confirmando ? (
          <form ref={panel} action={accion} className="flex flex-col gap-2 rounded-lg bg-resalte p-2">
            <input type="hidden" name="usuario" value={usuario.id} />
            <input type="hidden" name="rol" value={esAdmin ? 'usuario' : 'admin'} />
            <p className="text-sm">{esAdmin ? '¿Quitarle el rol de administrador?' : '¿Darle el rol de administrador?'}</p>
            {estado.error && <Aviso estado={estado} />}
            <div className="flex gap-2">
              <button type="submit" disabled={enviando} className={PRINCIPAL}>{enviando ? 'Guardando…' : 'Confirmar'}</button>
              <button type="button" onClick={() => setConfirmando(false)} className={SEGUNDO}>Cancelar</button>
            </div>
          </form>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <span className={`text-sm ${esAdmin ? 'font-bold' : 'text-suave'}`}>{esAdmin ? 'Administrador' : 'Usuario'}</span>
            <button type="button" ref={disparador} onClick={() => setConfirmando(true)} className={`${SEGUNDO} text-sm`}>
              {esAdmin ? 'Quitar rol' : 'Dar rol de admin'}<span className="sr-only"> a {usuario.email}</span>
            </button>
          </div>
        )}
        {!confirmando && estado.mensaje && <Aviso estado={estado} />}
      </div>
    </li>
  );
}
