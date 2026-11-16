// Fecha de "Precios actualizados el 11 dic, 19:50" (cabecera de la web, hora de Ecuador, sin año).
// Devuelve el instante en ms, o null si la página no trae la fecha. La usa revisar-rutas.mjs.
const MESES = { ene: 0, feb: 1, mar: 2, abr: 3, may: 4, jun: 5, jul: 6, ago: 7, sep: 8, sept: 8, oct: 9, nov: 10, dic: 11 };
const ECUADOR_MS = 5 * 60 * 60 * 1000; // UTC-5, sin horario de verano

export function fechaCabecera(html, ahora = Date.now()) {
  const m = /Precios actualizados el (\d{1,2}) ([a-z]+)\.?, (\d{2}):(\d{2})/.exec(html);
  if (!m || !(m[2] in MESES)) return null;
  const anio = new Date(ahora - ECUADOR_MS).getUTCFullYear();
  const en = (a) => Date.UTC(a, MESES[m[2]], Number(m[1]), Number(m[3]), Number(m[4])) + ECUADOR_MS;
  // Sin año: si cae más de un día en el futuro, es del año anterior (por ejemplo "31 dic" visto el 2 de enero).
  return en(anio) > ahora + 86_400_000 ? en(anio - 1) : en(anio);
}
