'use client';

import { useEffect, useRef } from 'react';

/**
 * Foco de una confirmación que reemplaza a su botón: al abrirla va al campo o a "Cancelar" (la salida segura) y al
 * cerrarla vuelve al botón que la abrió. Sin esto el foco cae al principio de la página.
 */
export function useFocoConfirmacion<Panel extends HTMLElement = HTMLFormElement>(abierta: boolean) {
  const disparador = useRef<HTMLButtonElement>(null);
  const panel = useRef<Panel>(null);
  const antes = useRef(abierta);
  useEffect(() => {
    if (abierta === antes.current) return;
    antes.current = abierta;
    if (abierta) panel.current?.querySelector<HTMLElement>('input:not([type=hidden]), button[type=button]')?.focus();
    else disparador.current?.focus();
  }, [abierta]);
  return { disparador, panel };
}
