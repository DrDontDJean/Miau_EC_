'use client';

import { useState } from 'react';
import { CLAVE_MINIMA, inicial } from '@/lib/datos-cuenta';

export const CAMPO = 'min-h-11 w-full min-w-0 rounded-lg border border-borde-control bg-superficie px-3 text-base aria-invalid:border-error';
export const BOTON = 'min-h-11 rounded-lg bg-accion px-4 font-semibold text-en-accion transition-[background-color,scale] duration-150 ease-out enabled:hover:bg-accion-fuerte enabled:active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50';

/** El error que devolvió el servidor deja de valer en cuanto se corrige algo: `alEditar` va en el `onChange` del formulario. */
export function useErrorVigente(estado: { error?: string }) {
  const [corregido, setCorregido] = useState<object | null>(null);
  return { error: corregido === estado ? undefined : estado.error, alEditar: () => setCorregido(estado) };
}

/** El círculo con la letra de la persona. Es decorativo: el nombre o el correo van escritos al lado. */
export function Avatar({ nombre, correo, className = 'size-10' }: { nombre?: string; correo: string; className?: string }) {
  return (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-full bg-cian font-extrabold text-en-cian ${className}`}>
      {inicial(nombre, correo)}
    </span>
  );
}

/** La muestra de la cuenta que se está creando. Ocupa su sitio desde el principio para que nada salte al escribir. */
export function MuestraCorreo({ nombre, correo }: { nombre?: string; correo: string }) {
  const escrito = correo.trim();
  return (
    <p className="inline-flex min-h-9 max-w-full items-center gap-2 self-start rounded-full border border-borde-control py-1 pr-3 pl-1.5 text-sm">
      {nombre?.trim() || escrito ? <Avatar nombre={nombre} correo={escrito} className="size-6 text-xs" /> : (
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 shrink-0 fill-none stroke-current text-suave" strokeWidth="1.75" strokeLinecap="round">
          <path d="M12 12a4 4 0 1 0 0-8a4 4 0 0 0 0 8M4 21a8 8 0 0 1 16 0" />
        </svg>
      )}
      <span className={`truncate ${escrito ? '' : 'text-suave'}`}>{escrito || 'Su correo'}</span>
    </p>
  );
}

type PropsClave = {
  etiqueta: string; name: string; autoComplete: 'new-password' | 'current-password';
  value: string; onChange: (valor: string) => void; invalido?: boolean; describe?: string;
};

/** Contraseña con botón para verla. */
export function CampoClave({ etiqueta, name, autoComplete, value, onChange, invalido, describe }: PropsClave) {
  const [visible, setVisible] = useState(false);
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold">{etiqueta}</span>
      <span className="relative flex">
        <input type={visible ? 'text' : 'password'} name={name} autoComplete={autoComplete} required value={value} onChange={e => onChange(e.target.value)}
          spellCheck={false} autoCapitalize="none" aria-invalid={invalido || undefined} aria-describedby={describe} className={`${CAMPO} pr-12`} />
        <button type="button" onClick={() => setVisible(v => !v)} aria-pressed={visible} aria-label={`Mostrar: ${etiqueta.toLowerCase()}`}
          className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-lg text-suave hover:text-texto">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 fill-none stroke-current" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6zM12 9a3 3 0 1 0 0 6a3 3 0 0 0 0-6" />
            {visible && <path d="M4 4l16 16" />}
          </svg>
        </button>
      </span>
    </label>
  );
}

/** Lo que pide una contraseña nueva, marcado mientras se escribe. */
export function ReglasClave({ clave, confirmacion }: { clave: string; confirmacion: string }) {
  const reglas = [
    { texto: `Al menos ${CLAVE_MINIMA} caracteres`, cumple: clave.length >= CLAVE_MINIMA },
    { texto: 'Las dos contraseñas coinciden', cumple: clave !== '' && clave === confirmacion },
  ];
  return (
    <ul aria-live="polite" className="text-sm text-suave">
      {reglas.map(r => (
        <li key={r.texto} className={`flex min-h-6 items-center gap-2 ${r.cumple ? 'font-semibold text-exito' : ''}`}>
          <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 shrink-0 fill-none stroke-current" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round">
            <path d={r.cumple ? 'M5 12l5 5 9-10' : 'M12 12h.01'} />
          </svg>
          {r.texto}
          <span className="sr-only">{r.cumple ? ': cumplido' : ': falta'}</span>
        </li>
      ))}
    </ul>
  );
}
