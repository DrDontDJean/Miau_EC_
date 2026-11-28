'use client';

import { useActionState, useState } from 'react';
import { cambiarRol, type EstadoAdmin } from '../acciones-panel';
import type { UsuarioAdmin } from '@/lib/admin-datos';

const fecha = (v: string | null) => (v ? new Date(v).toLocaleDateString('es-EC', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

export function FilaUsuario({ usuario }: { usuario: UsuarioAdmin }) {
  const [estado, accion, enviando] = useActionState<EstadoAdmin, FormData>(cambiarRol, {});
  const [confirmando, setConfirmando] = useState(false);
  const esAdmin = usuario.rol === 'admin';

  return (
    <tr className="border-b border-borde last:border-0 align-top">
      <td className="py-2 pr-4">{usuario.email}</td>
      <td className="py-2 pr-4">{fecha(usuario.creado_en)}</td>
      <td className="py-2 pr-4">{usuario.rol}</td>
      <td className="py-2 pr-4">{fecha(usuario.ultimo_ingreso)}</td>
      <td className="py-2">
        {confirmando ? (
          <form action={accion} className="flex flex-col gap-2">
            <input type="hidden" name="usuario" value={usuario.id} />
            <input type="hidden" name="rol" value={esAdmin ? 'usuario' : 'admin'} />
            <p className="text-sm">{esAdmin ? '¿Quitarle el rol de administrador?' : '¿Darle el rol de administrador?'}</p>
            {estado.error && <p role="alert" className="text-sm font-semibold text-[#b42318]">{estado.error}</p>}
            <div className="flex gap-2">
              <button type="submit" disabled={enviando} className="min-h-11 rounded-lg bg-accion px-3 text-sm font-semibold text-en-accion disabled:opacity-50">
                {enviando ? 'Guardando…' : 'Confirmar'}
              </button>
              <button type="button" onClick={() => setConfirmando(false)} className="min-h-11 rounded-lg border border-borde-control px-3 text-sm font-semibold">Cancelar</button>
            </div>
          </form>
        ) : (
          <button type="button" onClick={() => setConfirmando(true)}
            className="min-h-11 rounded-lg border border-borde-control px-3 text-sm font-semibold transition-colors hover:bg-seccion">
            {esAdmin ? 'Quitar rol de admin' : 'Dar rol de admin'}
          </button>
        )}
        {estado.mensaje && <p role="status" className="mt-1 text-sm font-semibold text-[#1a7f37]">{estado.mensaje}</p>}
      </td>
    </tr>
  );
}
