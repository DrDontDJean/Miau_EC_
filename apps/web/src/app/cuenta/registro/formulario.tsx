'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { BOTON, CAMPO, CampoClave, MuestraCorreo, ReglasClave, useErrorVigente } from '@/components/cuenta-piezas';
import { NOMBRE_MAXIMO } from '@/lib/datos-cuenta';
import { registrarse, type EstadoCuenta } from '../acciones';

export function FormularioRegistro() {
  const [estado, accion, enviando] = useActionState<EstadoCuenta, FormData>(registrarse, {});
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState(estado.correo ?? '');
  const [clave, setClave] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [acepta, setAcepta] = useState(false);
  const { error, alEditar } = useErrorVigente(estado);
  const describe = error ? 'error-registro' : undefined;

  if (estado.mensaje) {
    return (
      <p role="status" className="mt-6 rounded-lg bg-resalte p-4 text-sm font-semibold">{estado.mensaje}</p>
    );
  }

  return (
    <form action={accion} onChange={alEditar} className="mt-4 flex flex-col gap-4" noValidate>
      <MuestraCorreo nombre={nombre} correo={correo} />
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">Nombre</span>
        <input type="text" name="nombre" autoComplete="name" required maxLength={NOMBRE_MAXIMO} value={nombre} onChange={(e) => setNombre(e.target.value)}
          aria-describedby={describe} className={CAMPO} />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">Correo</span>
        <input type="email" name="correo" autoComplete="username" required value={correo} onChange={(e) => setCorreo(e.target.value)}
          aria-describedby={describe} className={CAMPO} />
      </label>
      <CampoClave etiqueta="Contraseña" name="clave" autoComplete="new-password" value={clave} onChange={setClave} describe={describe} />
      <CampoClave etiqueta="Confirmar contraseña" name="confirmacion" autoComplete="new-password" value={confirmacion} onChange={setConfirmacion} describe={describe} />
      <ReglasClave clave={clave} confirmacion={confirmacion} />
      <label className="flex min-h-11 items-start gap-2.5">
        <input type="checkbox" name="acepta_privacidad" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} className="mt-1 size-4" />
        <span className="text-sm">
          Acepto la <Link href="/privacidad" className="font-semibold text-enlace underline">política de privacidad</Link>.
        </span>
      </label>
      {error && <p id="error-registro" role="alert" className="text-sm font-semibold text-error">{error}</p>}
      <button type="submit" disabled={enviando || !nombre.trim() || !correo.trim() || !clave || !confirmacion || !acepta}
        className={`mt-2 ${BOTON} ${enviando ? 'disabled:cursor-wait' : ''}`}>
        {enviando ? 'Creando cuenta…' : 'Crear cuenta'}
      </button>
      <p className="text-sm">
        ¿Ya tiene cuenta? <Link href="/cuenta/ingresar" className="font-semibold text-enlace underline">Ingresar</Link>
      </p>
    </form>
  );
}
