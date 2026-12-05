'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { iniciarSesion, type EstadoCuenta } from '../acciones';

const CAMPO = 'min-h-11 rounded-lg border border-borde-control bg-superficie px-3 text-base aria-invalid:border-[#b42318]';

export function FormularioCuentaIngreso({ volver }: { volver: string }) {
  const [estado, accion, enviando] = useActionState<EstadoCuenta, FormData>(iniciarSesion, {});
  const [correo, setCorreo] = useState(estado.correo ?? '');
  const [clave, setClave] = useState('');
  const error = estado.error;

  return (
    <form action={accion} className="mt-6 flex flex-col gap-4" noValidate>
      <input type="hidden" name="volver" value={volver} />
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">Correo</span>
        <input type="email" name="correo" autoComplete="username" required value={correo} onChange={(e) => setCorreo(e.target.value)}
          aria-invalid={error ? true : undefined} aria-describedby={error ? 'error-ingreso-cuenta' : undefined} className={CAMPO} />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">Contraseña</span>
        <input type="password" name="clave" autoComplete="current-password" required value={clave} onChange={(e) => setClave(e.target.value)}
          aria-invalid={error ? true : undefined} aria-describedby={error ? 'error-ingreso-cuenta' : undefined} className={CAMPO} />
      </label>
      {error && <p id="error-ingreso-cuenta" role="alert" className="text-sm font-semibold text-[#b42318]">{error}</p>}
      <button type="submit" disabled={enviando || !correo.trim() || !clave}
        className={`mt-2 min-h-11 rounded-lg bg-accion px-4 font-semibold text-en-accion transition-colors enabled:hover:bg-accion-fuerte disabled:opacity-50 ${enviando ? 'disabled:cursor-wait' : 'disabled:cursor-not-allowed'}`}>
        {enviando ? 'Entrando…' : 'Ingresar'}
      </button>
      <p className="text-sm">
        <Link href="/cuenta/recuperar" className="font-semibold text-enlace underline">¿Olvidó su contraseña?</Link>
      </p>
      <p className="text-sm">
        ¿No tiene cuenta? <Link href="/cuenta/registro" className="font-semibold text-enlace underline">Crear cuenta</Link>
      </p>
    </form>
  );
}
