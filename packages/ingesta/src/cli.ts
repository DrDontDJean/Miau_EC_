// Punto de entrada del worker (GitHub Actions o local con `npm run ingesta`). Adaptador delgado: lee las tiendas,
// arma la lectura de cada una y deja al plan de corrida (plan.ts) el orden y el corte por tiempo.
//   DATABASE_URL         URI del Session pooler de Supabase (obligatoria)
//   TIENDA               solo esta tienda (opcional; por defecto, las activas y las sin permiso, que se revisan)
//   LIMITE_PAGINAS       cortar tras N páginas por tienda y cerrar como 'parcial' (pruebas)
//   PRESUPUESTO_MINUTOS  tiempo total de lectura; al pasarlo, cada tienda cierra 'parcial' con lo leído (el workflow
//                        lo fija por debajo de su timeout-minutes). Sin él, no hay corte.
import postgres from 'postgres';
import {
  almacenPostgres, caducarOfertas, clasificarPendientes, correrPlan, crearHttp, duracion, ejecutarCorrida, fuenteCon, lineaResumen,
  origenDeRobots, type TiendaPlan,
} from './index.ts';

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('Falta DATABASE_URL (URI del Session pooler de Supabase).');
  process.exit(2);
}
const tiendaFiltro = process.env.TIENDA?.trim() || null;
const numero = (v: string | undefined) => (v?.trim() ? Number(v) : undefined);
const limitePaginas = numero(process.env.LIMITE_PAGINAS);
const presupuestoMinutos = numero(process.env.PRESUPUESTO_MINUTOS);
if (presupuestoMinutos !== undefined && !(presupuestoMinutos > 0)) {
  console.error('PRESUPUESTO_MINUTOS debe ser un número de minutos mayor que 0.');
  process.exit(2);
}

const sql = postgres(url, { ssl: 'require', max: 6, prepare: false, onnotice: () => {} });
const ejecutar = (q: string, p: unknown[] = []) => sql.unsafe(q, p as never[]) as unknown as Promise<Record<string, unknown>[]>;
const almacen = almacenPostgres(ejecutar);

/** Lectura de una tienda: robots.txt compartido, visitas y prioridades de las fuentes sitemap, y la corrida. */
function correrTienda(t: TiendaPlan, fin: number | undefined) {
  const http = crearHttp({ peticionesPorSegundo: t.peticiones_por_segundo });
  // Se lee una sola vez por corrida: la puerta de la corrida y la fuente comparten el mismo robots.txt.
  let robots: Promise<string> | null = null;
  const leerRobots = () => robots ??= (async () => {
    const { texto, status } = await http.texto(`${origenDeRobots(t)}/robots.txt`);
    if (status >= 500) throw new Error(`robots.txt respondió ${status}`); // RFC 9309: tratar como prohibido
    return status >= 400 ? '' : texto;                                    // 4xx: sin restricciones
  })();
  // Fuentes sitemap: cuándo se vio cada oferta, para leer primero lo nuevo, lo modificado y lo más viejo.
  const ultimasVisitas = async () => new Map(
    ((await sql.unsafe('select url, visto_ultima_vez::text as visto from public.oferta where tienda_id = $1', [t.id])) as unknown as
      { url: string; visto: string }[]).map(f => [f.url, f.visto] as const));
  // Fuentes sitemap: las ofertas que se comparan con otras tiendas o que recibieron salidas en 30 días se releen primero.
  const prioritarias = async () => new Set(
    ((await sql.unsafe(
      `select o.url from public.oferta o join public.producto p on p.id = o.producto_id
        where o.tienda_id = $1 and o.activa
          and (p.num_tiendas > 1 or exists (select 1 from public.salida s
                where s.oferta_id = o.id and not s.es_prueba and s.creado_en > now() - interval '30 days'))`, [t.id])) as unknown as
      { url: string }[]).map(f => f.url));
  return ejecutarCorrida(t, {
    fuente: fuenteCon(t, http, { leerRobots, ultimasVisitas, prioritarias, sinTiempo: () => fin !== undefined && Date.now() >= fin }),
    almacen, limitePaginas, leerRobots, fin,
  });
}

try {
  const tiendas = (await sql.unsafe(
    // Las 'sin_permiso' también corren: la puerta de robots.txt las detiene tras una sola petición si siguen
    // prohibiendo, y las pasa a 'activa' si el robots.txt ya lo permite. Las 'pausada' son decisión humana.
    `select id, nombre, origen, plataforma::text, peticiones_por_segundo::float8 as peticiones_por_segundo, url_feed,
            origen_api, url_sitemap, patron_producto, paginas_por_corrida,
            to_json(ultima_lectura_ok) #>> '{}' as ultima_lectura_ok -- ISO 8601, lo entiende Date.parse
       from public.tienda where ${tiendaFiltro ? 'id = $1' : `estado in ('activa', 'sin_permiso')`} order by id`,
    tiendaFiltro ? [tiendaFiltro] : [],
  )) as unknown as TiendaPlan[];
  if (!tiendas.length) throw new Error(tiendaFiltro ? `No existe la tienda ${tiendaFiltro}` : 'No hay tiendas activas');

  console.log(`Corrida de ${tiendas.length} tienda(s): ${tiendas.map(t => t.id).join(', ')}` +
    (limitePaginas ? ` · límite ${limitePaginas} páginas` : '') +
    (presupuestoMinutos ? ` · presupuesto ${presupuestoMinutos} min` : ''));
  const inicio = Date.now();

  const resultados = await correrPlan(tiendas, {
    presupuestoMs: presupuestoMinutos === undefined ? undefined : presupuestoMinutos * 60_000,
    correr: correrTienda,
    alTerminar: r => console.log(lineaResumen(r)),
  });
  // Categoría y atributos de los productos nuevos (la primera vez, de todo el catálogo). Un fallo aquí no tumba la corrida.
  try {
    const c = await clasificarPendientes(ejecutar);
    console.log(`Clasificación: ${c.revisados} productos revisados · ${c.conCategoria} con categoría · ${c.actualizados} actualizados`);
  } catch (e) {
    console.error('Clasificación:', e instanceof Error ? e.message : e);
  }
  // Ofertas que llevan días sin verse (o de tiendas no activas) dejan de contar para precio_desde, y viceversa.
  try {
    const cambiados = await caducarOfertas(ejecutar);
    console.log(`Vigencia: ${cambiados} productos recalculados por ofertas que dejaron de contar o volvieron a contar`);
  } catch (e) {
    console.error('Vigencia:', e instanceof Error ? e.message : e);
  }
  console.log(`Terminado en ${duracion(Date.now() - inicio)}.`);
  process.exitCode = resultados.some(r => !r.resumen || r.resumen.estado === 'fallida') ? 1 : 0;
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
} finally {
  await sql.end({ timeout: 5 });
}
