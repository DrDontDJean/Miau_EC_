// Plan de corrida (GLOSSARY): decide en qué orden y hasta cuándo se lee cada tienda en la corrida diaria.
//
// - Orden: primero las tiendas sin lectura correcta, luego la lectura correcta más vieja.
// - Presupuesto: todas comparten un mismo fin (arranque + presupuesto). Al pasarlo, cada tienda carga lo que ya leyó y
//   cierra 'parcial' (ejecutarCorrida, opción `fin`). Así el proceso termina antes del límite del workflow y ninguna
//   corrida queda 'en_curso'.
// - Reparto: las tiendas corren a la vez, cada una a su propio ritmo (una petición por segundo como máximo): una tienda
//   lenta no retrasa a las demás. `concurrencia` limita cuántas corren juntas si hiciera falta.
// - Reanudación: una tienda cortada no empieza de cero. Las fuentes sitemap ya leen primero lo nuevo y lo más viejo
//   (ultimasVisitas); las de API leen su catálogo entero en minutos (ver ADR 0010).
import type { ResumenCorrida } from './almacen/postgres.ts';
import type { TiendaIngesta } from './tipos.ts';

export type TiendaPlan = TiendaIngesta & { ultima_lectura_ok: string | null };

export type ResultadoTienda = {
  tienda: string;
  /** Duración de la corrida de la tienda, en milisegundos. */
  ms: number;
  resumen?: ResumenCorrida;
  /** La corrida no llegó a cerrarse (por ejemplo, se perdió la conexión con la base). */
  error?: string;
};

export type OpcionesPlan = {
  /** Tiempo total de la corrida; sin él, no hay corte por tiempo (corridas locales). */
  presupuestoMs?: number;
  /** Cuántas tiendas corren a la vez; por defecto, todas. */
  concurrencia?: number;
  ahora?: () => number;
  /** Corre una tienda hasta `fin` (ms) y devuelve su resumen. */
  correr: (tienda: TiendaPlan, fin: number | undefined) => Promise<ResumenCorrida>;
  /** Se llama en cuanto termina cada tienda (el registro de Actions muestra así la hora de cada una). */
  alTerminar?: (r: ResultadoTienda) => void;
};

export function ordenDeTiendas<T extends TiendaPlan>(tiendas: T[]): T[] {
  const clave = (x: TiendaPlan) => (x.ultima_lectura_ok === null ? Number.NEGATIVE_INFINITY : Date.parse(x.ultima_lectura_ok));
  return [...tiendas].sort((a, b) => clave(a) - clave(b) || a.id.localeCompare(b.id));
}

export async function correrPlan(tiendas: TiendaPlan[], o: OpcionesPlan): Promise<ResultadoTienda[]> {
  const ahora = o.ahora ?? Date.now;
  const fin = o.presupuestoMs === undefined ? undefined : ahora() + o.presupuestoMs;
  const cola = ordenDeTiendas(tiendas);
  const resultados: ResultadoTienda[] = new Array(cola.length);
  let siguiente = 0;

  async function trabajador() {
    while (siguiente < cola.length) {
      const i = siguiente++;
      const t = cola[i]!;
      const inicio = ahora();
      // Con concurrencia limitada, una tienda puede llegar a su turno sin tiempo: no se abre su corrida (abrirla y
      // cerrarla sin leer contaría como lectura correcta).
      if (fin !== undefined && inicio >= fin) {
        resultados[i] = { tienda: t.id, ms: 0, error: 'no alcanzó a empezar: se acabó el tiempo de la corrida' };
        o.alTerminar?.(resultados[i]!);
        continue;
      }
      try {
        const resumen = await o.correr(t, fin);
        resultados[i] = { tienda: t.id, ms: ahora() - inicio, resumen };
      } catch (e) {
        resultados[i] = { tienda: t.id, ms: ahora() - inicio, error: e instanceof Error ? e.message : String(e) };
      }
      o.alTerminar?.(resultados[i]!);
    }
  }
  const n = Math.max(1, Math.min(o.concurrencia ?? cola.length, cola.length));
  await Promise.all(Array.from({ length: n }, trabajador));
  return resultados;
}

export function duracion(ms: number): string {
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`;
}

export function lineaResumen(r: ResultadoTienda): string {
  if (!r.resumen) return `  ${r.tienda}: sin cerrar · ${duracion(r.ms)} · ${r.error ?? 'sin detalle'}`;
  const x = r.resumen;
  return `  ${r.tienda}: ${x.estado} · ${duracion(r.ms)} · ${x.validas}/${x.leidas} válidas · ${x.nuevas} nuevas · ` +
    `${x.actualizadas} actualizadas · ${x.agotadas} agotadas · ${x.en_cuarentena} en cuarentena · ${x.desactivadas} desactivadas` +
    (x.error ? ` · ${x.error}` : '');
}
