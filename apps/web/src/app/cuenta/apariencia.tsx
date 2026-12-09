'use client';

import { useSyncExternalStore } from 'react';
import { aplicarTema, leerTema, type Tema } from '@/lib/tema';
import { FilaDesplegable } from './filas';

const OPCIONES: { valor: Tema; texto: string }[] = [
  { valor: 'auto', texto: 'Automático' },
  { valor: 'claro', texto: 'Claro' },
  { valor: 'oscuro', texto: 'Oscuro' },
];

const oyentes = new Set<() => void>();
const suscribir = (avisar: () => void) => { oyentes.add(avisar); return () => { oyentes.delete(avisar); }; };

export function FilaApariencia() {
  const tema = useSyncExternalStore(suscribir, leerTema, (): Tema => 'auto');
  const elegir = (valor: Tema) => { aplicarTema(valor); oyentes.forEach(avisar => avisar()); };
  return (
    <FilaDesplegable titulo="Apariencia" detalle={OPCIONES.find(o => o.valor === tema)!.texto} icono="sol">
      <div role="group" aria-label="Tema" className="inline-flex flex-wrap gap-1 rounded-full bg-seccion p-1">
        {OPCIONES.map(o => (
          <button key={o.valor} type="button" aria-pressed={tema === o.valor} onClick={() => elegir(o.valor)}
            className="min-h-11 rounded-full px-4 text-sm font-semibold aria-pressed:bg-superficie">
            {o.texto}
          </button>
        ))}
      </div>
      <p className="mt-2 text-sm text-suave">«Automático» sigue el ajuste de su aparato. Se guarda solo en este navegador.</p>
    </FilaDesplegable>
  );
}
