'use client';

import { useActionState, useState } from 'react';
import { establecerNuevaClave, type EstadoCuenta } from '../acciones';

const CAMPO = 'min-h-11 rounded-lg border border-borde-control bg-superficie px-3 text-base aria-invalid:border-[#b42318]';

export function FormularioNuevaClave() {
  const [estado, accion, enviando] = useActionState<EstadoCuenta, FormData>(establecerNuevaClave, {});
  const [clave, setClave] = useState('');

  return (
    <form action={accion} className="mt-6 flex flex-col gap-4" noValidate>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">Contraseña nueva</span>
        <input type="password" name="clave" autoComplete="new-password" required minLength={10} value={clave} onChange={(e) => setClave(e.target.value)}
          aria-invalid={estado.error ? true : undefined} aria-describedby={estado.error ? 'error-nueva-clave' : undefined} className={CAMPO} />
        <span className="text-xs text-suave">Al menos 10 caracteres.</span>
      </label>
      {estado.error && <p id="error-nueva-clave" role="alert" className="text-sm font-semibold text-[#b42318]">{estado.error}</p>}
      <button type="submit" disabled={enviando || !clave}
        className={`mt-2 min-h-11 rounded-lg bg-accion px-4 font-semibold text-en-accion transition-colors enabled:hover:bg-accion-fuerte disabled:opacity-50 ${enviando ? 'disabled:cursor-wait' : 'disabled:cursor-not-allowed'}`}>
        {enviando ? 'Guardando…' : 'Guardar contraseña'}
      </button>
    </form>
  );
}
