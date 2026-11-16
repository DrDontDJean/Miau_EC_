// Fase 1 del plan de mejoras: cierre por tiempo, fallas persistentes que pausan la tienda y ofertas que dejan de ser
// vigentes. Contra el SQL verdadero (PGlite con todas las migraciones).
import { describe, expect, it } from 'vitest';
import type { OfertaCruda } from '@comparador/dominio';
import { almacenPostgres, caducarOfertas, ejecutarCorrida, type Fuente } from '../src/index.ts';
import { FallaPersistente } from '../src/falla.ts';
import type { Ejecutar } from '../src/almacen/postgres.ts';
import type { TiendaIngesta } from '../src/tipos.ts';
import { baseDePrueba } from './base-pglite.ts';
import { tienda } from './apoyo.ts';

const ROBOTS = 'User-agent: *\nDisallow: /checkout/*';
const comandato = tienda({ id: 'comandato', nombre: 'Comandato', origen: 'https://www.comandato.com' });
const oferta = (sku: string, titulo: string, precio: number, origen = 'https://www.comandato.com'): OfertaCruda => ({
  sku_tienda: sku, titulo, url: `${origen}/${sku}/p`, imagen_url: `${origen}/i.png`,
  precio, precio_lista: null, moneda: 'USD', disponible: true, ean: null, marca: null,
});
const fuenteDe = (...paginas: OfertaCruda[][]): Fuente => ({ async *leer() { yield* paginas; } });
const queFalla = (e: Error): Fuente => ({ async *leer() { throw e; } });

async function correr(ejecutar: Ejecutar, t: TiendaIngesta, fuente: Fuente, extra: { fin?: number; ahora?: () => number } = {}) {
  return ejecutarCorrida(t, { fuente, almacen: almacenPostgres(ejecutar), leerRobots: async () => ROBOTS, ...extra });
}
const estadoTienda = async (ejecutar: Ejecutar, id: string) =>
  (await ejecutar(`select estado::text, motivo_estado from public.tienda where id = $1`, [id]))[0]!;

describe('cierre por tiempo', () => {
  it('al acabarse el tiempo carga lo leído, no pide la página siguiente y cierra parcial sin falla persistente', async () => {
    const { ejecutar } = await baseDePrueba();
    let reloj = 0;
    const pedidas: number[] = [];
    const fuente: Fuente = {
      async *leer() {
        for (let p = 1; p <= 5; p++) { pedidas.push(p); reloj += 10; yield [oferta(`s${p}`, `Producto ${p} ABC12${p}X`, 10 * p)]; }
      },
    };
    const r = await correr(ejecutar, comandato, fuente, { fin: 25, ahora: () => reloj });
    expect(pedidas).toEqual([1, 2, 3]);
    expect(r).toMatchObject({ estado: 'parcial', validas: 3, desactivadas: 0, error: 'se acabó el tiempo de la corrida tras 3 páginas' });
    const [c] = await ejecutar(`select falla_persistente from ingesta.corrida where id = $1`, [r.corrida_id]);
    expect(c).toEqual({ falla_persistente: false });
    // Una lectura cortada por tiempo es una lectura correcta: la fecha que ve el comprador avanza.
    const [t] = await ejecutar(`select ultima_lectura_ok is not null as leida, ultima_corrida_ok is null as sin_ok from public.tienda where id = 'comandato'`);
    expect(t).toEqual({ leida: true, sin_ok: true });
  });
});

describe('falla persistente', () => {
  it('un 403 deja la corrida fallida con la marca; un 503 no', async () => {
    const { ejecutar } = await baseDePrueba();
    const a = await correr(ejecutar, comandato, queFalla(new FallaPersistente('bloqueo', 'HTTP 403 en https://www.comandato.com/api')));
    const b = await correr(ejecutar, comandato, queFalla(new Error('HTTP 503 en https://www.comandato.com/api')));
    const filas = await ejecutar(`select estado::text, falla_persistente from ingesta.corrida where id in ($1, $2) order by id`, [a.corrida_id, b.corrida_id]);
    expect(filas).toEqual([{ estado: 'fallida', falla_persistente: true }, { estado: 'fallida', falla_persistente: false }]);
  });

  it('tres corridas seguidas con 403 pausan la tienda, con el motivo y una incidencia (Artefacta)', async () => {
    const { ejecutar } = await baseDePrueba();
    await correr(ejecutar, comandato, fuenteDe([oferta('1', 'Televisor UN55U8000FPCZE Samsung', 451.33)]));
    const bloqueo = () => queFalla(new FallaPersistente('bloqueo', 'HTTP 403 al leer el sitemap https://www.comandato.com/s.xml'));
    await correr(ejecutar, comandato, bloqueo());
    await correr(ejecutar, comandato, bloqueo());
    expect((await estadoTienda(ejecutar, 'comandato')).estado).toBe('activa');
    await correr(ejecutar, comandato, bloqueo());
    const t = await estadoTienda(ejecutar, 'comandato');
    expect(t.estado).toBe('pausada');
    expect(t.motivo_estado).toBe('Pausada sola: 3 corridas seguidas con falla persistente. Último error: HTTP 403 al leer el sitemap https://www.comandato.com/s.xml');
    expect(await ejecutar(`select count(*)::int n from calidad.incidencia where regla_id = 'tienda_pausada' and tienda_id = 'comandato'`)).toEqual([{ n: 1 }]);
    // Sus ofertas dejan de contar en el producto cuando la corrida repasa la vigencia, al terminar.
    // Pausar no recalcula en la misma sentencia (podían ser miles de productos): sus ofertas dejan de contar cuando la
    // corrida repasa la vigencia, al terminar.
    expect(await ejecutar(`select num_tiendas from public.producto`)).toEqual([{ num_tiendas: 1 }]);
    expect(await caducarOfertas(ejecutar)).toBe(1);
    expect(await ejecutar(`select num_tiendas, precio_desde from public.producto`)).toEqual([{ num_tiendas: 0, precio_desde: null }]);
  });

  it('un fallo pasajero entre medio corta la racha', async () => {
    const { ejecutar } = await baseDePrueba();
    const bloqueo = () => queFalla(new FallaPersistente('bloqueo', 'HTTP 403'));
    await correr(ejecutar, comandato, bloqueo());
    await correr(ejecutar, comandato, bloqueo());
    await correr(ejecutar, comandato, queFalla(new Error('fetch failed')));
    await correr(ejecutar, comandato, bloqueo());
    expect((await estadoTienda(ejecutar, 'comandato')).estado).toBe('activa');
  });

  it('una fuente incompleta por cambio de formato cuenta como falla persistente y pausa a la tercera (Fybeca)', async () => {
    const { ejecutar } = await baseDePrueba();
    const formato: Fuente = {
      ...fuenteDe([oferta('1', 'Producto ABC123X', 10)]),
      incompleta: () => '2454 de 2500 páginas de comandato no trajeron datos de producto: puede haber cambiado su formato',
      formatoCambiado: () => true,
    };
    for (let i = 0; i < 3; i++) await correr(ejecutar, comandato, formato);
    expect((await estadoTienda(ejecutar, 'comandato')).estado).toBe('pausada');
    // La lectura con formato cambiado no es correcta: la fecha que ve el comprador no avanza.
    expect(await ejecutar(`select ultima_lectura_ok from public.tienda where id = 'comandato'`)).toEqual([{ ultima_lectura_ok: null }]);
  });

  it('el umbral sale de los datos', async () => {
    const { ejecutar } = await baseDePrueba();
    await ejecutar(`update ingesta.parametro set valor = 1 where clave = 'corridas_para_pausar'`);
    await correr(ejecutar, comandato, queFalla(new FallaPersistente('formato', 'Forma inesperada en VTEX (comandato): x')));
    expect((await estadoTienda(ejecutar, 'comandato')).estado).toBe('pausada');
  });
});

describe('ofertas vigentes', () => {
  const kywi = tienda({ id: 'kywi', nombre: 'Kywi', origen: 'https://www.kywi.com.ec' });
  const titulo = 'Televisor Samsung 55" UN55U8000FPCZE';

  async function dosTiendas() {
    const base = await baseDePrueba();
    await correr(base.ejecutar, comandato, fuenteDe([oferta('1', titulo, 699)]));
    await correr(base.ejecutar, kywi, fuenteDe([oferta('k1', titulo, 650, 'https://www.kywi.com.ec')]));
    return base;
  }
  const producto = async (ejecutar: Ejecutar) =>
    (await ejecutar(`select num_tiendas, precio_desde::float8 desde from public.producto`))[0];

  it('una oferta de una tienda sin lectura correcta en 7 días deja de contar para precio_desde', async () => {
    const { ejecutar } = await dosTiendas();
    expect(await producto(ejecutar)).toEqual({ num_tiendas: 2, desde: 650 });
    await ejecutar(`update public.oferta set visto_ultima_vez = now() - interval '8 days' where tienda_id = 'kywi'`);
    await ejecutar(`update public.tienda set ultima_lectura_ok = now() - interval '8 days' where id = 'kywi'`);
    expect(await caducarOfertas(ejecutar)).toBe(1);
    expect(await producto(ejecutar)).toEqual({ num_tiendas: 1, desde: 699 });
  });

  it('si la tienda sí se leyó hace poco (sitemap que no visita todo a diario), la oferta sigue contando', async () => {
    const { ejecutar } = await dosTiendas();
    await ejecutar(`update public.tienda set plataforma = 'sitemap', patron_producto = '/p$' where id = 'kywi'`);
    await ejecutar(`update public.oferta set visto_ultima_vez = now() - interval '20 days' where tienda_id = 'kywi'`);
    await caducarOfertas(ejecutar);
    expect(await producto(ejecutar)).toEqual({ num_tiendas: 2, desde: 650 });
  });

  it('una tienda que no es sitemap y solo termina cortada no mantiene vigentes las ofertas que no volvió a ver', async () => {
    const { ejecutar } = await dosTiendas();
    await ejecutar(`update public.oferta set visto_ultima_vez = now() - interval '8 days' where tienda_id = 'kywi'`);
    let reloj = 0;
    await correr(ejecutar, kywi, fuenteDe([oferta('k2', 'Otro producto XYZ987', 5, 'https://www.kywi.com.ec')]), { fin: 0, ahora: () => reloj++ });
    expect(await caducarOfertas(ejecutar)).toBe(1);
    expect(await ejecutar(`select num_tiendas, precio_desde::float8 desde from public.producto where titulo = $1`, [titulo]))
      .toEqual([{ num_tiendas: 1, desde: 699 }]);
  });

  it('la ficha pública dice qué ofertas siguen vigentes', async () => {
    const { ejecutar } = await dosTiendas();
    await ejecutar(`update public.oferta set visto_ultima_vez = now() - interval '8 days' where tienda_id = 'kywi'`);
    const { id } = ((await ejecutar(`select id from public.producto`)) as { id: string }[])[0]!;
    await ejecutar('set role anon');
    const { f } = ((await ejecutar(`select public.ficha_producto($1) f`, [id])) as { f: unknown }[])[0]!;
    await ejecutar('reset role');
    const vig = (f as { ofertas: { tienda_id: string; vigente: boolean }[] }).ofertas.map(o => [o.tienda_id, o.vigente]).sort();
    expect(vig).toEqual([['comandato', true], ['kywi', false]]);
  });

  it('una corrida parcial que no cargó ninguna oferta no es una lectura correcta', async () => {
    const { ejecutar } = await dosTiendas();
    const reciente = async () => ((await ejecutar(
      `select ultima_lectura_ok > now() - interval '1 day' r from public.tienda where id = 'kywi'`)) as { r: boolean }[])[0]!.r;
    expect(await reciente()).toBe(true);
    await ejecutar(`update public.tienda set ultima_lectura_ok = now() - interval '8 days' where id = 'kywi'`);
    // Cortada por tiempo mientras leía los sitemaps: no llegó a ninguna página.
    const r = await correr(ejecutar, kywi, { async *leer() { yield []; }, incompleta: () => 'se acabó el tiempo de la corrida' });
    expect(r.estado).toBe('parcial');
    expect(await reciente()).toBe(false);
  });

  it('sin el parámetro de corridas, la pausa automática falla en vez de apagarse sin avisar', async () => {
    const { ejecutar } = await baseDePrueba();
    await ejecutar(`delete from ingesta.parametro where clave = 'corridas_para_pausar'`);
    await expect(correr(ejecutar, comandato, queFalla(new FallaPersistente('bloqueo', 'HTTP 403 en x')))).rejects.toThrow(/corridas_para_pausar/);
  });

  it('repasar sin cambios no reescribe productos', async () => {
    const { ejecutar } = await dosTiendas();
    const antes = await ejecutar(`select actualizado_en::text a from public.producto`);
    expect(await caducarOfertas(ejecutar)).toBe(0);
    expect(await ejecutar(`select actualizado_en::text a from public.producto`)).toEqual(antes);
  });

  it('sin el parámetro de días, falla en vez de esconder todo el catálogo', async () => {
    const { ejecutar } = await dosTiendas();
    await ejecutar(`delete from ingesta.parametro where clave = 'dias_oferta_vigente'`);
    await expect(caducarOfertas(ejecutar)).rejects.toThrow(/dias_oferta_vigente/);
  });

  it('cuando una tienda sitemap vuelve a leerse, sus ofertas no visitadas vuelven a contar', async () => {
    const { ejecutar } = await dosTiendas();
    await ejecutar(`update public.tienda set plataforma = 'sitemap', patron_producto = '/p$' where id = 'kywi'`);
    await ejecutar(`update public.oferta set visto_ultima_vez = now() - interval '8 days' where tienda_id = 'kywi'`);
    await ejecutar(`update public.tienda set ultima_lectura_ok = now() - interval '8 days' where id = 'kywi'`);
    await caducarOfertas(ejecutar);
    // Corrida cortada por tiempo que no llega a esa oferta: igual es una lectura correcta.
    let reloj = 0;
    await correr(ejecutar, kywi, fuenteDe([oferta('k2', 'Otro producto XYZ987', 5, 'https://www.kywi.com.ec')]), { fin: 0, ahora: () => reloj++ });
    await caducarOfertas(ejecutar);
    expect(await ejecutar(`select num_tiendas, precio_desde::float8 desde from public.producto where titulo = $1`, [titulo]))
      .toEqual([{ num_tiendas: 2, desde: 650 }]);
  });

  it('repasa por lotes: con más productos que el tamaño del lote no se salta ninguno', async () => {
    const { ejecutar } = await baseDePrueba();
    const modelos = ['UN55U8000FPCZE', 'QN65Q60DAPXPA', 'UN43T5300APXPA', 'UN50DU7000PXPA', 'QN55Q70DAPXPA'];
    await correr(ejecutar, kywi, fuenteDe(modelos.map((m, i) => oferta(`k${i}`, `Televisor Samsung ${m}`, 100 + i, 'https://www.kywi.com.ec'))));
    await ejecutar(`update public.oferta set visto_ultima_vez = now() - interval '8 days'`);
    await ejecutar(`update public.tienda set ultima_lectura_ok = now() - interval '8 days' where id = 'kywi'`);
    expect(await caducarOfertas(ejecutar, 2)).toBe(5);
    expect(await ejecutar(`select count(*)::int n from public.producto where num_tiendas > 0`)).toEqual([{ n: 0 }]);
  });
});
