'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { useFocoConfirmacion } from '@/components/foco-confirmacion';
import { precio } from '@/components/ofertas';
import { corregirProducto, ocultarProducto, type EstadoAdmin } from '../acciones-panel';
import type { ProductoAdmin } from '@/lib/admin-datos';
import { Aviso, CAMPO, Chevron, Chip, PRINCIPAL, SEGUNDO } from '../piezas';

export function FilaProducto({ producto, categorias, tiendas }: {
  producto: ProductoAdmin; categorias: { slug: string; nombre: string }[]; tiendas: Record<string, string>;
}) {
  const [edit, accionEdit, enviandoEdit] = useActionState<EstadoAdmin, FormData>(corregirProducto, {});
  const [oc, accionOcultar, enviandoOcultar] = useActionState<EstadoAdmin, FormData>(ocultarProducto, {});
  const [abierto, setAbierto] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [visto, setVisto] = useState(oc);
  const { disparador, panel } = useFocoConfirmacion(confirmando);
  if (oc !== visto) {
    setVisto(oc);
    if (oc.mensaje) { setConfirmando(false); setMotivo(''); }
  }
  const categoria = categorias.find(c => c.slug === producto.categoria)?.nombre ?? 'Sin categoría';

  return (
    <li>
      <button type="button" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}
        className={`flex min-h-12 w-full items-center gap-3 px-2 py-2.5 text-left ${abierto ? 'bg-resalte' : 'hover:bg-seccion'}`}>
        <span className="min-w-0 flex-1 wrap-anywhere">
          <span className="block font-bold">{producto.titulo}</span>
          <span className="block text-sm text-suave tabular-nums">
            {categoria} · {producto.num_tiendas} {producto.num_tiendas === 1 ? 'tienda' : 'tiendas'}
            {producto.precio_desde != null && <> · desde {precio(Number(producto.precio_desde))}</>}
          </span>
        </span>
        {producto.oculto && <Chip grupo="pausada">Oculto</Chip>}
        <Chevron abierto={abierto} />
      </button>

      {/* Sigue montado al cerrarse: no borra lo escrito. */}
      <div hidden={!abierto} className="border-t border-borde px-2 py-4 md:px-4">
        <div className="flex max-w-2xl flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link href={`/p/${producto.id}`} className="text-sm underline underline-offset-2">Ver en el sitio</Link>
            {!confirmando && (
              <button type="button" ref={disparador} onClick={() => setConfirmando(true)} className={SEGUNDO}>{producto.oculto ? 'Mostrar' : 'Ocultar'}</button>
            )}
          </div>
          {producto.oculto && <p className="text-sm">Oculto: {producto.motivo_oculto}</p>}

          {confirmando && (
            <form ref={panel} action={accionOcultar} className="flex flex-col gap-2 rounded-lg bg-resalte p-3">
              <input type="hidden" name="id" value={producto.id} />
              <input type="hidden" name="oculto" value={producto.oculto ? '0' : '1'} />
              {!producto.oculto && (
                <label className="flex flex-col gap-1">
                  <span className="text-sm font-semibold">Motivo (obligatorio)</span>
                  <input type="text" name="motivo" required minLength={3} maxLength={300} value={motivo} onChange={e => setMotivo(e.target.value)} className={CAMPO} />
                </label>
              )}
              {oc.error && <Aviso estado={oc} />}
              <div className="flex flex-wrap gap-2">
                <button type="submit" disabled={enviandoOcultar || (!producto.oculto && motivo.trim().length < 3)} className={PRINCIPAL}>
                  {enviandoOcultar ? 'Guardando…' : `Confirmar ${producto.oculto ? 'mostrar' : 'ocultar'}`}
                </button>
                <button type="button" onClick={() => { setConfirmando(false); setMotivo(''); }} className={SEGUNDO}>Cancelar</button>
              </div>
            </form>
          )}
          {!confirmando && oc.mensaje && <Aviso estado={oc} />}

          {producto.ofertas.length > 0 && (
            <ul className="divide-y divide-borde text-sm">
              {producto.ofertas.map(o => (
                <li key={o.id} className="flex flex-wrap justify-between gap-x-3 py-2">
                  <a href={o.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{tiendas[o.tienda_id] ?? o.tienda_id}</a>
                  <span className="tabular-nums">{precio(Number(o.precio))}{!o.disponible && <span className="text-suave"> · Agotado</span>}</span>
                </li>
              ))}
            </ul>
          )}

          <form action={accionEdit} className="flex flex-col gap-3">
            <input type="hidden" name="id" value={producto.id} />
            <label className="flex flex-col gap-1">
              <span className="text-sm">Título</span>
              <input type="text" name="titulo" defaultValue={producto.titulo} required minLength={3} maxLength={300} className={CAMPO} />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-sm">Imagen (https://)</span>
              <input type="text" name="imagen_url" defaultValue={producto.imagen_url ?? ''} className={CAMPO} />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-sm">Categoría</span>
              <select name="categoria" defaultValue={producto.categoria ?? ''} className={CAMPO}>
                <option value="">(sin cambiar)</option>
                {categorias.map(c => <option key={c.slug} value={c.slug}>{c.nombre}</option>)}
              </select>
            </label>
            <Aviso estado={edit} />
            <button type="submit" disabled={enviandoEdit} className={`${PRINCIPAL} self-start`}>{enviandoEdit ? 'Guardando…' : 'Guardar cambios'}</button>
          </form>
        </div>
      </div>
    </li>
  );
}
