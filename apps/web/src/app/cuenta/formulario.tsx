'use client';

import { useActionState, useState } from 'react';
import { BOTON, CAMPO, CampoClave, ReglasClave, useErrorVigente } from '@/components/cuenta-piezas';
import { useFocoConfirmacion } from '@/components/foco-confirmacion';
import { NOMBRE_MAXIMO } from '@/lib/datos-cuenta';
import { borrarCuenta, cambiarClave, cambiarCorreo, cambiarNombre, cerrarOtrasSesiones, type EstadoCuenta } from './acciones';
import { Cuerpo, FILA, Flecha } from './filas';

function Aviso({ estado }: { estado: EstadoCuenta }) {
  if (estado.error) return <p role="alert" className="text-sm font-semibold text-error">{estado.error}</p>;
  return <p role="status" className="text-sm font-semibold empty:hidden">{estado.mensaje}</p>;
}

export function FormularioNombre({ nombre: actual }: { nombre?: string }) {
  const [estado, accion, enviando] = useActionState<EstadoCuenta, FormData>(cambiarNombre, {});
  const [nombre, setNombre] = useState(actual ?? '');
  const { error, alEditar } = useErrorVigente(estado);
  return (
    <form action={accion} onChange={alEditar} className="flex max-w-sm flex-col gap-3" noValidate>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">Su nombre</span>
        <input type="text" name="nombre" autoComplete="name" maxLength={NOMBRE_MAXIMO} value={nombre} onChange={e => setNombre(e.target.value)}
          aria-invalid={error ? true : undefined} className={CAMPO} />
      </label>
      <Aviso estado={{ ...estado, error }} />
      <button type="submit" disabled={enviando || !nombre.trim()} className={`self-start ${BOTON}`}>{enviando ? 'Guardando…' : 'Guardar'}</button>
    </form>
  );
}

export function FormularioCorreo() {
  const [correo, setCorreo] = useState('');
  const [estado, accion, enviando] = useActionState<EstadoCuenta, FormData>(async (previo, datos) => {
    const resultado = await cambiarCorreo(previo, datos);
    if (resultado.mensaje) setCorreo('');
    return resultado;
  }, {});
  const { error, alEditar } = useErrorVigente(estado);
  return (
    <form action={accion} onChange={alEditar} className="flex max-w-sm flex-col gap-3" noValidate>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">Correo nuevo</span>
        <input type="email" name="correo" autoComplete="email" value={correo} onChange={e => setCorreo(e.target.value)}
          aria-invalid={error ? true : undefined} className={CAMPO} />
      </label>
      <p className="text-sm text-suave">Le enviaremos un enlace para confirmar el cambio.</p>
      <Aviso estado={{ ...estado, error }} />
      <button type="submit" disabled={enviando || !correo.trim()} className={`self-start ${BOTON}`}>{enviando ? 'Enviando…' : 'Enviar enlace'}</button>
    </form>
  );
}

export function FormularioCambiarClave({ correo }: { correo: string }) {
  const [actual, setActual] = useState('');
  const [clave, setClave] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [estado, accion, enviando] = useActionState<EstadoCuenta, FormData>(async (previo, datos) => {
    const resultado = await cambiarClave(previo, datos);
    if (resultado.mensaje) { setActual(''); setClave(''); setConfirmacion(''); }
    return resultado;
  }, {});
  const { error, alEditar } = useErrorVigente(estado);
  return (
    <form action={accion} onChange={alEditar} className="flex max-w-sm flex-col gap-3" noValidate>
      {/* Para que el gestor de contraseñas sepa de qué cuenta es. */}
      <input type="email" autoComplete="username" value={correo} readOnly hidden />
      <CampoClave etiqueta="Contraseña actual" name="actual" autoComplete="current-password" value={actual} onChange={setActual} />
      <CampoClave etiqueta="Contraseña nueva" name="clave" autoComplete="new-password" value={clave} onChange={setClave} />
      <CampoClave etiqueta="Confirmar contraseña nueva" name="confirmacion" autoComplete="new-password" value={confirmacion} onChange={setConfirmacion} />
      <ReglasClave clave={clave} confirmacion={confirmacion} />
      <Aviso estado={{ ...estado, error }} />
      <button type="submit" disabled={enviando || !actual || !clave || !confirmacion} className={`self-start ${BOTON}`}>
        {enviando ? 'Guardando…' : 'Cambiar contraseña'}
      </button>
    </form>
  );
}

export function FilaOtrosDispositivos() {
  const [estado, accion, enviando] = useActionState<EstadoCuenta, FormData>(cerrarOtrasSesiones, {});
  return (
    <form action={accion}>
      <button type="submit" disabled={enviando} className={`${FILA} cursor-pointer hover:bg-seccion focus-visible:-outline-offset-2 disabled:cursor-wait`}>
        <Cuerpo titulo="Otros dispositivos" detalle={enviando ? 'Cerrando…' : 'Cerrar sesión en los demás'} />
        <Flecha />
      </button>
      <div className="px-4 empty:hidden sm:px-6 [&>p]:pb-3"><Aviso estado={estado} /></div>
    </form>
  );
}

export function BotonBorrarCuenta() {
  const [confirmando, setConfirmando] = useState(false);
  const [estado, accion, enviando] = useActionState<EstadoCuenta, FormData>(borrarCuenta, {});
  const { disparador, panel } = useFocoConfirmacion(confirmando);

  if (!confirmando) {
    return (
      <button type="button" ref={disparador} onClick={() => setConfirmando(true)}
        className="min-h-11 self-center rounded-lg border border-error px-4 font-semibold text-error transition-colors hover:bg-error/5">
        Borrar mi cuenta
      </button>
    );
  }
  return (
    <form ref={panel} action={accion} className="flex flex-col gap-3 rounded-2xl border border-error bg-superficie p-4">
      <p className="text-sm font-semibold">¿Borrar su cuenta? Se elimina su correo, su nombre y su lista, y no se puede deshacer.</p>
      {estado.error && <p role="alert" className="text-sm font-semibold text-error">{estado.error}</p>}
      <div className="flex flex-wrap gap-3">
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
