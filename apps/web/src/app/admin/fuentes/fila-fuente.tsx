'use client';

import { useActionState } from 'react';
import { actualizarFuente, type EstadoAdmin } from '../acciones-panel';
import type { Tienda } from '@/lib/admin-datos';

const CAMPO = 'min-h-11 w-full rounded-lg border border-borde-control bg-superficie px-3 text-sm';

export function FilaFuente({ tienda }: { tienda: Tienda }) {
  const [estado, accion, enviando] = useActionState<EstadoAdmin, FormData>(actualizarFuente, {});
  return (
    <form action={accion} className="flex flex-col gap-3">
      <input type="hidden" name="id" value={tienda.id} />
      <p className="text-sm text-suave">Tienda de {tienda.plataforma}, origen {tienda.origen}</p>
      <label className="flex flex-col gap-1">
        <span className="text-sm">API (https://, solo el dominio)</span>
        <input type="text" name="origen_api" defaultValue={tienda.origen_api ?? ''} className={CAMPO} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm">Sitemap</span>
        <input type="text" name="url_sitemap" defaultValue={tienda.url_sitemap ?? ''} className={CAMPO} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm">Patrón de producto (expresión regular)</span>
        <input type="text" name="patron_producto" defaultValue={tienda.patron_producto ?? ''} className={CAMPO} />
      </label>
      {estado.error && <p role="alert" className="text-sm font-semibold text-[#b42318]">{estado.error}</p>}
      {estado.mensaje && <p role="status" className="text-sm font-semibold text-[#1a7f37]">{estado.mensaje}</p>}
      <button type="submit" disabled={enviando}
        className="min-h-11 self-start rounded-lg border border-borde-control px-4 font-semibold transition-colors hover:bg-seccion disabled:opacity-50">
        {enviando ? 'Guardando…' : 'Guardar'}
      </button>
    </form>
  );
}
