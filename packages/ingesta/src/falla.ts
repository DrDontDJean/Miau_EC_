// Falla persistente (GLOSSARY): un fallo de lectura que no se corrige solo al reintentar otro día. La tienda bloquea la
// lectura (401 o 403) o cambió el formato de sus datos. Varias corridas seguidas con una falla persistente pausan la
// tienda (ingesta.parametro 'corridas_para_pausar'); un error pasajero (5xx, tiempo agotado, red) no cuenta.

export type TipoFalla = 'bloqueo' | 'formato';

export class FallaPersistente extends Error {
  readonly tipo: TipoFalla;
  constructor(tipo: TipoFalla, mensaje: string) {
    super(mensaje);
    this.name = 'FallaPersistente';
    this.tipo = tipo;
  }
}

export const esFallaPersistente = (e: unknown): e is FallaPersistente => e instanceof FallaPersistente;

/** Error de una respuesta HTTP que no se puede usar: un bloqueo si la tienda nos niega el acceso, si no un error común. */
export function errorHttp(status: number, mensaje: string): Error {
  return status === 401 || status === 403 ? new FallaPersistente('bloqueo', mensaje) : new Error(mensaje);
}
