// Comparar productos: la elección vive en el navegador (localStorage) y la página /comparar la recibe en la URL,
// así que no pide cuenta y el enlace se puede guardar.
export const MAXIMO_COMPARAR = 3;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Ids válidos, sin repetir y como mucho tres, de "a,b,c" (la URL o lo guardado en el navegador). */
export function leerIds(v: string | string[] | null | undefined): string[] {
  const texto = Array.isArray(v) ? v.join(',') : v ?? '';
  return [...new Set(texto.split(',').map(x => x.trim().toLowerCase()).filter(x => UUID.test(x)))].slice(0, MAXIMO_COMPARAR);
}

/** Quita el id si ya estaba; si no, lo agrega mientras quepa. */
export function alternar(lista: string[], id: string): string[] {
  if (lista.includes(id)) return lista.filter(x => x !== id);
  return lista.length >= MAXIMO_COMPARAR ? lista : [...lista, id];
}

export const rutaComparar = (ids: string[]) => `/comparar?p=${ids.join(',')}`;
