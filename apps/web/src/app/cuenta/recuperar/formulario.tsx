'use client';

import { useActionState, useState } from 'react';
import { pedirRecuperacion, type EstadoCuenta } from '../acciones';

const CAMPO = 'min-h-11 rounded-lg border border-borde-control bg-superficie px-3 text-base aria-invalid:border-[#b42318]';

export function FormularioRecuperar() {
  const [estado, accion, enviando] = useActionState<EstadoCuenta, FormData>(pedirRecuperacion, {});
  const [correo, setCorreo] = useState(estado.correo ?? '');

  if (estado.mensaje) {
    return <p role="status" className="mt-6 rounded-lg bg-resalte p-4 text-sm font-semibold">{estado.mensaje}</p>;
  }

  return (
    <form action={accion} className="mt-6 flex flex-col gap-4" noValidate>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">Correo</span>
        <input type="email" name="correo" autoComplete="username" required value={correo} onChange={(e) => setCorreo(e.target.value)}
          aria-invalid={estado.error ? true : undefined} aria-describedby={estado.error ? 'error-recuperar' : undefined} className={CAMPO} />
      </label>
      {estado.error && <p id="error-recuperar" role="alert" className="text-sm font-semibold text-[#b42318]">{estado.error}</p>}
      <button type="submit" disabled={enviando || !correo.trim()}
        className={`mt-2 min-h-11 rounded-lg bg-accion px-4 font-semibold text-en-accion transition-colors enabled:hover:bg-accion-fuerte disabled:opacity-50 ${enviando ? 'disabled:cursor-wait' : 'disabled:cursor-not-allowed'}`}>
        {enviando ? 'Enviando…' : 'Enviar enlace'}
      </button>
    </form>
  );
}
