'use client';

import { useActionState, useState } from 'react';
import { BOTON, CampoClave, ReglasClave, useErrorVigente } from '@/components/cuenta-piezas';
import { establecerNuevaClave, type EstadoCuenta } from '../acciones';

export function FormularioNuevaClave() {
  const [estado, accion, enviando] = useActionState<EstadoCuenta, FormData>(establecerNuevaClave, {});
  const [clave, setClave] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const { error, alEditar } = useErrorVigente(estado);
  const describe = error ? 'error-nueva-clave' : undefined;

  return (
    <form action={accion} onChange={alEditar} className="mt-6 flex flex-col gap-4" noValidate>
      <CampoClave etiqueta="Contraseña nueva" name="clave" autoComplete="new-password" value={clave} onChange={setClave} describe={describe} />
      <CampoClave etiqueta="Confirmar contraseña nueva" name="confirmacion" autoComplete="new-password" value={confirmacion} onChange={setConfirmacion} describe={describe} />
      <ReglasClave clave={clave} confirmacion={confirmacion} />
      {error && <p id="error-nueva-clave" role="alert" className="text-sm font-semibold text-error">{error}</p>}
      <button type="submit" disabled={enviando || !clave || !confirmacion} className={`mt-2 ${BOTON} ${enviando ? 'disabled:cursor-wait' : ''}`}>
        {enviando ? 'Guardando…' : 'Guardar contraseña'}
      </button>
    </form>
  );
}
