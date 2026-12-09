// Reglas de los datos de una cuenta. Las usan las acciones del servidor y, para el aviso en vivo, los formularios.

export const CLAVE_MINIMA = 10;
export const NOMBRE_MAXIMO = 60;

/** Sin espacios de sobra. */
export const limpiarNombre = (valor: string) => valor.trim().replace(/\s+/g, ' ');

export function errorDeNombre(nombre: string): string | null {
  return nombre.length >= 2 && nombre.length <= NOMBRE_MAXIMO ? null : `Escriba su nombre (de 2 a ${NOMBRE_MAXIMO} caracteres).`;
}

export function errorDeClaveNueva(clave: string, confirmacion: string): string | null {
  if (clave.length < CLAVE_MINIMA) return `La contraseña debe tener al menos ${CLAVE_MINIMA} caracteres.`;
  return clave === confirmacion ? null : 'Las dos contraseñas no coinciden.';
}

export const pareceCorreo = (valor: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor);

/** La letra del círculo de la cuenta: del nombre y, si no hay, del correo. */
export function inicial(nombre: string | undefined, correo: string): string {
  const primera = new Intl.Segmenter('es').segment((nombre?.trim() || correo).trim())[Symbol.iterator]().next().value?.segment ?? '';
  return primera.toLocaleUpperCase('es');
}

/** El primer nombre, para saludar. */
export const primerNombre = (nombre: string) => nombre.split(' ')[0]!;
