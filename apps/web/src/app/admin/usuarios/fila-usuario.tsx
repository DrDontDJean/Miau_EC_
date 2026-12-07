'use client';

import { useActionState, useState } from 'react';
import { useFocoConfirmacion } from '@/components/foco-confirmacion';
import { cambiarRol, type EstadoAdmin } from '../acciones-panel';
import type { UsuarioAdmin } from '@/lib/admin-datos';

const fecha = (v: string | null) => (v ? new Date(v).toLocaleDateString('es-EC', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

export function FilaUsuario({ usuario }: { usuario: UsuarioAdmin }) {
  const [estado, accion, enviando] = useActionState<EstadoAdmin, FormData>(cambiarRol, {});
  const [confirmando, setConfirmando] = useState(false);
  const { disparador, panel } = useFocoConfirmacion(confirmando);
  const esAdmin = usuario.rol === 'admin';

  return (
    <tr className="border-b border-borde last:border-0 align-top max-md:block max-md:py-3">
      <td className="py-2 pr-4 wrap-anywhere max-md:block max-md:py-1 max-md:font-semibold">{usuario.email}</td>
      <td className="py-2 pr-4 max-md:block max-md:py-1"><span className="text-suave md:hidden">Alta: </span>{fecha(usuario.creado_en)}</td>
      <td className="py-2 pr-4 max-md:block max-md:py-1"><span className="text-suave md:hidden">Rol: </span>{usuario.rol}</td>
      <td className="py-2 pr-4 max-md:block max-md:py-1"><span className="text-suave md:hidden">Último ingreso: </span>{fecha(usuario.ultimo_ingreso)}</td>
      <td className="py-2 max-md:block">
        {confirmando ? (
          <form ref={panel} action={accion} className="flex flex-col gap-2">
            <input type="hidden" name="usuario" value={usuario.id} />
            <input type="hidden" name="rol" value={esAdmin ? 'usuario' : 'admin'} />
            <p className="text-sm">{esAdmin ? '¿Quitarle el rol de administrador?' : '¿Darle el rol de administrador?'}</p>
            {estado.error && <p role="alert" className="text-sm font-semibold text-error">{estado.error}</p>}
            <div className="flex gap-2">
              <button type="submit" disabled={enviando} className="min-h-11 rounded-lg bg-accion px-3 text-sm font-semibold text-en-accion disabled:opacity-50">
                {enviando ? 'Guardando…' : 'Confirmar'}
              </button>
              <button type="button" onClick={() => setConfirmando(false)} className="min-h-11 rounded-lg border border-borde-control px-3 text-sm font-semibold">Cancelar</button>
            </div>
          </form>
        ) : (
          <button type="button" ref={disparador} onClick={() => setConfirmando(true)}
            className="min-h-11 rounded-lg border border-borde-control px-3 text-sm font-semibold transition-colors hover:bg-seccion">
            {esAdmin ? 'Quitar rol de admin' : 'Dar rol de admin'}
          </button>
        )}
        {estado.mensaje && <p role="status" className="mt-1 text-sm font-semibold text-exito">{estado.mensaje}</p>}
      </td>
    </tr>
  );
}
