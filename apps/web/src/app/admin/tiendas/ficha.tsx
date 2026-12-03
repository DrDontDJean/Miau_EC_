import type { FilaResumenTienda, FilaUltimaCorrida, Tienda } from '@/lib/admin-datos';
import { fichaTienda } from '@/lib/ficha-tienda';

const fecha = (v: string | null) => (v
  ? new Date(v).toLocaleString('es-EC', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Guayaquil' })
  : 'Nunca');

function Dato({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-suave">{titulo}</dt>
      <dd className="break-words font-semibold">{children}</dd>
    </div>
  );
}

function Enlace({ url }: { url: string }) {
  return <a href={url} target="_blank" rel="noopener noreferrer" className="break-all underline">{url}</a>;
}

export function FichaTienda({ tienda, cifras, corrida }: {
  tienda: Tienda; cifras?: FilaResumenTienda; corrida?: FilaUltimaCorrida;
}) {
  const f = fichaTienda(tienda);
  return (
    <details className="mt-3 rounded-lg bg-seccion p-3 text-sm">
      <summary className="min-h-11 cursor-pointer content-center font-semibold">Ficha técnica</summary>
      <dl className="mt-3 grid gap-3 sm:grid-cols-3">
        <Dato titulo="Ofertas activas">{cifras?.ofertas ?? 0}</Dato>
        <Dato titulo="Productos">{cifras?.productos ?? 0}</Dato>
        <Dato titulo="Última lectura correcta">{fecha(tienda.ultima_lectura_ok)}</Dato>
        <Dato titulo="Última corrida">{corrida ? `${corrida.estado} · ${fecha(corrida.iniciada_en)}` : 'Sin corridas'}</Dato>
        <Dato titulo="Leídas / válidas / cuarentena">{corrida ? `${corrida.leidas} / ${corrida.validas} / ${corrida.en_cuarentena}` : '—'}</Dato>
        <Dato titulo="Sector">{f.sector}</Dato>
      </dl>
      {corrida?.error && <p className="mt-3 break-words"><span className="text-suave">Último error: </span>{corrida.error}</p>}
      <dl className="mt-3 grid gap-3 border-t border-borde pt-3">
        <Dato titulo="Cómo se lee">{f.fuente}</Dato>
        {f.recorrido && <Dato titulo="Recorrido">{f.recorrido}</Dato>}
        {f.limite && <Dato titulo="A tener en cuenta">{f.limite}</Dato>}
        <Dato titulo="Tienda"><Enlace url={tienda.origen} /></Dato>
        {f.ejemplo && <Dato titulo="Ejemplo de lectura"><Enlace url={f.ejemplo} /></Dato>}
        {f.documentacion && <Dato titulo="Documentación de la plataforma"><Enlace url={f.documentacion} /></Dato>}
      </dl>
    </details>
  );
}
