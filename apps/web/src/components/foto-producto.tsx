'use client';
import { useState } from 'react';

/**
 * Foto de producto servida por la tienda. Si no la hay o no carga (la tienda la bloquea o la quitó), se ve un marcador en lugar del
 * icono de imagen rota. No se reintenta ni se pasa por nuestro servidor: un bloqueo es una negativa (ADR 0009).
 */
export function FotoProducto({ src, alt, loading }: { src: string | null; alt: string; loading?: 'lazy' }) {
  // Se recuerda qué dirección falló: si el componente se reutiliza con otra foto, esa sí se intenta.
  const [rota, setRota] = useState<string | null>(null);
  if (!src || rota === src) {
    return (
      <span role={alt ? 'img' : undefined} aria-label={alt || undefined} aria-hidden={alt ? undefined : true} className="grid size-full place-items-center">
        {/* Gris fijo: las fotos van sobre un pozo blanco en los dos temas. */}
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-1/3" fill="none" stroke="#a3a3b0" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <circle cx="8.5" cy="9.5" r="1.5" />
          <path d="M21 16l-5-5-9 9" />
        </svg>
      </span>
    );
  }
  return (
    <img
      src={src} alt={alt} loading={loading} referrerPolicy="no-referrer" className="size-full object-contain"
      onError={() => setRota(src)}
      // La foto que llega en el HTML del servidor puede fallar antes de que React escuche onError.
      ref={img => { if (img?.complete && img.naturalWidth === 0) setRota(src); }}
    />
  );
}
