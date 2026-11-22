'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { registrarse, type EstadoCuenta } from '../acciones';

const CAMPO = 'min-h-11 rounded-lg border border-borde-control bg-superficie px-3 text-base aria-invalid:border-[#b42318]';

export function FormularioRegistro() {
  const [estado, accion, enviando] = useActionState<EstadoCuenta, FormData>(registrarse, {});
  const [correo, setCorreo] = useState(estado.correo ?? '');
  const [clave, setClave] = useState('');
  const [acepta, setAcepta] = useState(false);
  const error = estado.error;

  if (estado.mensaje) {
    return (
      <p role="status" className="mt-6 rounded-lg bg-resalte p-4 text-sm font-semibold">{estado.mensaje}</p>
    );
  }

  return (
    <form action={accion} className="mt-6 flex flex-col gap-4" noValidate>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">Correo</span>
        <input type="email" name="correo" autoComplete="username" required value={correo} onChange={(e) => setCorreo(e.target.value)}
          aria-invalid={error ? true : undefined} aria-describedby={error ? 'error-registro' : undefined} className={CAMPO} />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">Contraseña</span>
        <input type="password" name="clave" autoComplete="new-password" required minLength={10} value={clave} onChange={(e) => setClave(e.target.value)}
          aria-invalid={error ? true : undefined} aria-describedby={error ? 'error-registro' : undefined} className={CAMPO} />
        <span className="text-xs text-suave">Al menos 10 caracteres.</span>
      </label>
      <label className="flex min-h-11 items-start gap-2.5">
        <input type="checkbox" name="acepta_privacidad" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} className="mt-1 size-4" />
        <span className="text-sm">
          Acepto la <Link href="/privacidad" className="font-semibold text-enlace underline">política de privacidad</Link>.
        </span>
      </label>
      {error && <p id="error-registro" role="alert" className="text-sm font-semibold text-[#b42318]">{error}</p>}
      <button type="submit" disabled={enviando || !correo.trim() || !clave || !acepta}
        className={`mt-2 min-h-11 rounded-lg bg-accion px-4 font-semibold text-en-accion transition-colors enabled:hover:bg-accion-fuerte disabled:opacity-50 ${enviando ? 'disabled:cursor-wait' : 'disabled:cursor-not-allowed'}`}>
        {enviando ? 'Creando cuenta…' : 'Crear cuenta'}
      </button>
      <p className="text-sm">
        ¿Ya tiene cuenta? <Link href="/cuenta/ingresar" className="font-semibold text-enlace underline">Ingresar</Link>
      </p>
    </form>
  );
}
