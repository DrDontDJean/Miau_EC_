'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { BOTON, CAMPO, CampoClave, useErrorVigente } from '@/components/cuenta-piezas';
import { iniciarSesion, type EstadoCuenta } from '../acciones';

export function FormularioCuentaIngreso({ volver }: { volver: string }) {
  const [estado, accion, enviando] = useActionState<EstadoCuenta, FormData>(iniciarSesion, {});
  const [correo, setCorreo] = useState(estado.correo ?? '');
  const [clave, setClave] = useState('');
  const { error, alEditar } = useErrorVigente(estado);
  const describe = error ? 'error-ingreso-cuenta' : undefined;

  return (
    <form action={accion} onChange={alEditar} className="mt-6 flex flex-col gap-4" noValidate>
      <input type="hidden" name="volver" value={volver} />
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">Correo</span>
        <input type="email" name="correo" autoComplete="username" required value={correo} onChange={(e) => setCorreo(e.target.value)}
          aria-invalid={error ? true : undefined} aria-describedby={describe} className={CAMPO} />
      </label>
      <CampoClave etiqueta="Contraseña" name="clave" autoComplete="current-password" value={clave} onChange={setClave} invalido={!!error} describe={describe} />
      <Link href="/cuenta/recuperar" className="-my-2 inline-flex min-h-11 items-center self-end text-sm font-semibold text-enlace underline">¿Olvidó su contraseña?</Link>
      {error && <p id="error-ingreso-cuenta" role="alert" className="text-sm font-semibold text-error">{error}</p>}
      <button type="submit" disabled={enviando || !correo.trim() || !clave} className={`${BOTON} ${enviando ? 'disabled:cursor-wait' : ''}`}>
        {enviando ? 'Entrando…' : 'Ingresar'}
      </button>
      <p className="text-sm">
        ¿No tiene cuenta? <Link href="/cuenta/registro" className="font-semibold text-enlace underline">Crear cuenta</Link>
      </p>
    </form>
  );
}
