'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { useFocoConfirmacion } from '@/components/foco-confirmacion';
import { borrarCuenta, cambiarClave, cerrarSesion, type EstadoCuenta } from './acciones';

const CAMPO = 'min-h-11 rounded-lg border border-borde-control bg-superficie px-3 text-base aria-invalid:border-error';

function FormularioCambiarClave() {
  const [estado, accion, enviando] = useActionState<EstadoCuenta, FormData>(cambiarClave, {});
  const [clave, setClave] = useState('');
  return (
    <form action={accion} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">Contraseña nueva</span>
        <input type="password" name="clave" autoComplete="new-password" required minLength={10} value={clave} onChange={(e) => setClave(e.target.value)}
          aria-invalid={estado.error ? true : undefined} className={CAMPO} />
      </label>
      {estado.error && <p role="alert" className="text-sm font-semibold text-error">{estado.error}</p>}
      {estado.mensaje && <p role="status" className="text-sm font-semibold">{estado.mensaje}</p>}
      <button type="submit" disabled={enviando || !clave}
        className="min-h-11 self-start rounded-lg bg-accion px-4 font-semibold text-en-accion transition-colors enabled:hover:bg-accion-fuerte disabled:opacity-50">
        {enviando ? 'Guardando…' : 'Cambiar contraseña'}
      </button>
    </form>
  );
}

function BotonBorrarCuenta() {
  const [confirmando, setConfirmando] = useState(false);
  const [estado, accion, enviando] = useActionState<EstadoCuenta, FormData>(borrarCuenta, {});
  const { disparador, panel } = useFocoConfirmacion(confirmando);

  if (!confirmando) {
    return (
      <button type="button" ref={disparador} onClick={() => setConfirmando(true)}
        className="min-h-11 self-start rounded-lg border border-error px-4 font-semibold text-error transition-colors hover:bg-error/5">
        Borrar mi cuenta
      </button>
    );
  }
  return (
    <form ref={panel} action={accion} className="flex flex-col gap-3 rounded-lg border border-error p-4">
      <p className="text-sm font-semibold">¿Borrar su cuenta? Se elimina su correo y no se puede deshacer.</p>
      {estado.error && <p role="alert" className="text-sm font-semibold text-error">{estado.error}</p>}
      <div className="flex gap-3">
        <button type="submit" disabled={enviando}
          className="min-h-11 rounded-lg bg-peligro px-4 font-semibold text-white transition-colors hover:bg-peligro-fuerte disabled:opacity-50">
          {enviando ? 'Borrando…' : 'Sí, borrar mi cuenta'}
        </button>
        <button type="button" onClick={() => setConfirmando(false)} disabled={enviando}
          className="min-h-11 rounded-lg border border-borde-control px-4 font-semibold">
          Cancelar
        </button>
      </div>
    </form>
  );
}

export function PanelCuenta({ correo }: { correo: string }) {
  return (
    <div className="mt-6 flex flex-col gap-8">
      <div>
        <span className="text-sm font-semibold text-suave">Correo</span>
        <p className="text-lg wrap-anywhere">{correo}</p>
        <p className="mt-3"><Link href="/cuenta/lista" className="inline-flex min-h-11 items-center font-semibold text-enlace underline">Ver mi lista de deseos</Link></p>
      </div>
      <div className="flex flex-col gap-3 border-t border-borde pt-6">
        <h2 className="font-bold">Cambiar contraseña</h2>
        <FormularioCambiarClave />
      </div>
      <div className="flex flex-col gap-3 border-t border-borde pt-6">
        <form action={cerrarSesion}>
          <button type="submit" className="min-h-11 rounded-lg border border-borde-control px-4 font-semibold hover:bg-seccion">
            Cerrar sesión
          </button>
        </form>
      </div>
      <div className="flex flex-col gap-3 border-t border-borde pt-6">
        <h2 className="font-bold">Borrar cuenta</h2>
        <BotonBorrarCuenta />
      </div>
    </div>
  );
}
