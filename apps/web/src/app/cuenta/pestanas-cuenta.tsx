'use client';

import { useEffect, useState } from 'react';

const SECCIONES = [
  { id: 'inicio', texto: 'Inicio' },
  { id: 'datos', texto: 'Sus datos' },
  { id: 'seguridad', texto: 'Seguridad' },
  { id: 'privacidad', texto: 'Privacidad' },
];

/** Accesos que bajan a cada bloque de la página. */
export function PestanasCuenta() {
  const [actual, setActual] = useState('inicio');
  useEffect(() => {
    const seguir = () => {
      const id = location.hash.slice(1);
      if (!SECCIONES.some(s => s.id === id)) return;
      setActual(id);
      // El bloque llega después que la página (va dentro de Suspense): el navegador no alcanzó a bajar solo.
      document.getElementById(id)?.scrollIntoView();
    };
    seguir();
    window.addEventListener('hashchange', seguir);
    return () => window.removeEventListener('hashchange', seguir);
  }, []);
  return (
    <nav aria-label="Secciones de su cuenta">
      <ul className="flex justify-between gap-1 sm:justify-center sm:gap-2">
        {SECCIONES.map(s => (
          <li key={s.id}>
            <a href={`#${s.id}`} onClick={() => setActual(s.id)} aria-current={actual === s.id ? 'true' : undefined}
              className="flex min-h-11 items-center rounded-full px-2.5 text-sm font-semibold whitespace-nowrap transition-colors hover:bg-superficie aria-[current=true]:bg-resalte sm:px-4">
              {s.texto}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
