// Lo que el panel deduce de los datos de admin.* y cómo lo dice. Todo puro: «ahora» llega de la base (generado_en).
import type { Corrida, FilaUltimaCorrida, Tienda } from './admin-datos';

export type Grupo = 'falla' | 'revisar' | 'bien' | 'pausada';
export type Salud = { grupo: Grupo; etiqueta: string; frase: string; hace: string; error: string | null };

const HORA = 3_600_000;
const ORDEN: Record<Grupo, number> = { falla: 0, revisar: 1, bien: 2, pausada: 3 };

export function hace(iso: string | null, ahora: string): string {
  if (!iso) return 'nunca';
  const h = Math.max(0, (Date.parse(ahora) - Date.parse(iso)) / HORA);
  if (h < 1) return 'hace menos de 1 h';
  if (h < 48) return `hace ${Math.round(h)} h`;
  return `hace ${Math.round(h / 24)} días`;
}

export function duracion(desde: string, hasta: string | null): string {
  return hasta ? `${Math.round((Date.parse(hasta) - Date.parse(desde)) / 60_000)} min` : '—';
}

/** `corridas` viene de la más nueva a la más vieja (admin.corridas). */
export function saludTienda(t: Tienda, corridas: Corrida[], ahora: string): Salud {
  const h = hace(t.ultima_lectura_ok, ahora);
  const sana = { hace: h, error: null };
  if (t.estado === 'sin_permiso') return { grupo: 'pausada', etiqueta: 'Sin permiso', frase: t.motivo_estado ?? 'La tienda no permite leerla.', ...sana };
  if (t.estado === 'pausada') return { grupo: 'pausada', etiqueta: 'Pausada', frase: t.motivo_estado ?? 'Pausada desde el panel.', ...sana };
  const c = corridas.find(x => x.estado !== 'en_curso');
  const con = (grupo: 'falla' | 'revisar', frase: string): Salud =>
    ({ grupo, etiqueta: grupo === 'falla' ? 'Falla' : 'Revisar', frase, hace: h, error: c?.error ?? null });
  if (c?.estado === 'fallida' || c?.estado === 'sin_permiso') {
    return con('falla', t.ultima_lectura_ok ? `La última lectura falló. La última buena fue ${h}.` : 'La última lectura falló y no hay ninguna buena.');
  }
  if (c?.estado === 'parcial') return con('revisar', 'La última lectura quedó a medias.');
  if (!t.ultima_lectura_ok) return con('revisar', 'Todavía no se ha leído.');
  if (Date.parse(ahora) - Date.parse(t.ultima_lectura_ok) > 48 * HORA) return con('revisar', `Sin una lectura buena desde ${h}.`);
  if (c && c.leidas > 0 && c.en_cuarentena / c.leidas > 0.2) {
    return con('revisar', `${Math.round((c.en_cuarentena / c.leidas) * 100)} % de lo leído quedó apartado.`);
  }
  return { grupo: 'bien', etiqueta: 'Bien', frase: `Leída ${h}.`, ...sana };
}

export function ordenarPorSalud<T extends { tienda: { nombre: string }; salud: { grupo: Grupo } }>(filas: T[]): T[] {
  return [...filas].sort((a, b) => ORDEN[a.salud.grupo] - ORDEN[b.salud.grupo] || a.tienda.nombre.localeCompare(b.tienda.nombre, 'es'));
}

/** Las que fallan o hay que revisar, con la última corrida de cada una (la que trae admin.resumen). */
export function fallanTiendas(tiendas: Tienda[], ultimas: FilaUltimaCorrida[], ahora: string) {
  const ultima = new Map(ultimas.map(c => [c.tienda_id, c]));
  return ordenarPorSalud(tiendas.map(tienda => {
    const c = ultima.get(tienda.id);
    const corridas = c ? [{ ...c, desactivadas: 0, falla_persistente: false }] : [];
    return { tienda, salud: saludTienda(tienda, corridas, ahora) };
  })).filter(x => x.salud.grupo === 'falla' || x.salud.grupo === 'revisar');
}

// En orden: la primera que coincide gana.
const CAUSAS: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/pide esperar/, () => 'La tienda pidió esperar y se detuvo la lectura.'],
  [/HTTP (401|403)\b/, m => `La tienda bloqueó la lectura (error ${m[1]}).`],
  [/robots\.txt/, () => 'Su robots.txt no permite leerla.'],
  [/se acabó el tiempo/, () => 'Se acabó el tiempo y quedó a medias.'],
  [/formato|no trajeron datos/, () => 'Puede que la tienda haya cambiado su página.'],
  [/no respondieron/, () => 'Varias páginas de la tienda no respondieron.'],
  [/HTTP (\d{3})\b/, m => `La tienda respondió con un error (${m[1]}).`],
  [/time(d )?out|ETIMEDOUT/i, () => 'La tienda no respondió a tiempo.'],
  [/fetch failed|ECONN|ENOTFOUND/, () => 'No se pudo conectar con la tienda.'],
];

/** El error guardado de una lectura, dicho para quien no lee registros. `null` si no se reconoce. */
export function causaCorrida(error: string | null): string | null {
  for (const [patron, decir] of CAUSAS) {
    const m = error?.match(patron);
    if (m) return decir(m);
  }
  return null;
}

const ZONA = 'America/Guayaquil';
export const diaLargo = (iso: string) => new Date(iso).toLocaleDateString('es-EC', { day: 'numeric', month: 'long', year: 'numeric', timeZone: ZONA });
export const mismoDia = (a: string, b: string) => diaLargo(a) === diaLargo(b);

/** Para buscar sin que importen las tildes ni las mayúsculas. */
export const sinTildes = (x: string) => x.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export const NOMBRE_CORRIDA: Record<string, string> = {
  ok: 'Bien', parcial: 'A medias', fallida: 'Falló', en_curso: 'En curso', sin_permiso: 'Sin permiso',
};

const REGLAS: Record<string, string> = {
  precio_invalido: 'Precio ausente o imposible',
  url_fuera_de_tienda: 'Enlace que no es de la tienda',
  titulo_vacio: 'Producto sin título',
  sku_ausente: 'Oferta sin identificador',
  moneda_no_usd: 'Precio en otra moneda',
  sku_duplicado: 'Oferta repetida',
  ean_invalido: 'Código de barras incorrecto',
  precio_lista_menor: 'Precio «antes» menor que el actual',
  sin_imagen: 'Oferta sin foto',
  sin_emparejar: 'Oferta sin modelo para compararla',
  salto_precio: 'Precio que cambió más del 70 %',
  caida_de_volumen: 'La tienda devolvió menos de la mitad',
  tienda_falla_repetida: 'Dos lecturas seguidas con problemas',
  base_grande: 'La base de datos se está llenando',
  tienda_pausada: 'Tienda pausada sola por fallas',
};
export const nombreRegla = (id: string) => REGLAS[id] ?? (id.charAt(0).toUpperCase() + id.slice(1)).replaceAll('_', ' ');

const CAMPOS: Record<string, string> = {
  nombre: 'Nombre', peticiones_por_segundo: 'Peticiones por segundo', paginas_por_corrida: 'Páginas por lectura',
  estado: 'Estado', motivo: 'Motivo', motivo_estado: 'Motivo', motivo_oculto: 'Motivo', origen_api: 'API',
  url_sitemap: 'Sitemap', patron_producto: 'Patrón de producto', titulo: 'Título', imagen_url: 'Imagen',
  categoria: 'Categoría', oculto: 'Visibilidad', rol: 'Rol',
};
const VALORES: Record<string, Record<string, string>> = {
  estado: { activa: 'Activa', pausada: 'Pausada', sin_permiso: 'Sin permiso' },
  oculto: { true: 'Oculto', false: 'Visible' },
  rol: { admin: 'Administrador', usuario: 'Usuario' },
};

export type Cambio = { campo: string; antes: string | null; despues: string };

/** El antes y el después que guarda cada escritura del panel, solo con lo que cambió. Un motivo no tiene «antes». */
export function cambiosEnPalabras(antes: unknown, despues: unknown): Cambio[] {
  const a = (antes ?? {}) as Record<string, unknown>;
  const d = (despues ?? {}) as Record<string, unknown>;
  const decir = (campo: string, v: unknown) => (v === null || v === undefined || v === '' ? '(vacío)' : VALORES[campo]?.[String(v)] ?? String(v));
  const cambios: Cambio[] = [];
  let motivo: string | null = null;
  for (const campo of new Set([...Object.keys(a), ...Object.keys(d)])) {
    if (campo.startsWith('motivo')) { motivo ??= typeof d[campo] === 'string' ? (d[campo] as string) : null; continue; }
    if (a[campo] === d[campo]) continue;
    cambios.push({ campo: CAMPOS[campo] ?? campo, antes: decir(campo, a[campo]), despues: decir(campo, d[campo]) });
  }
  if (motivo) cambios.push({ campo: 'Motivo', antes: null, despues: motivo });
  return cambios;
}
