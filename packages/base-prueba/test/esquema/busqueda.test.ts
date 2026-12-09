// Búsqueda: texto, errores de tipeo, accesorios, pruebas doradas de relevancia, sugerencias, categorías y filtros,
// paginación y vigencia. Todo como anon, igual que la web.
import { beforeAll, describe, expect, it } from 'vitest';
// Como el guion de antes: la clasificación de la ingesta, sin hacer de base-prueba una dependencia de ingesta (ni al revés).
import { clasificarPendientes } from '../../../ingesta/src/clasificar.ts';
import { crearBase, type Base } from '../../src/index.ts';
import { corrida, escenarioBase, oferta } from './escenario.ts';

type Producto = { id: string; titulo: string; precio_desde: number | string | null; ofertas: { tienda_id: string }[] };
type Respuesta = {
  total: number; limitado: boolean; productos: Producto[];
  facetas: {
    total: number; tiendas: { id: string; n: number }[]; precio: { min: number; max: number };
    categorias: { slug: string; n: number }[]; atributos: Record<string, { valor: string; n: number }[]>;
  };
};
type Sugerencia = { tipo: string; texto: string; id?: string; slug?: string };

const GOLD: Record<string, string> = {
  G01: 'Celular Samsung Galaxy A15 128GB Oro', G02: 'Esponja de celulosa para cocina Oro', G03: 'Tratamiento Capilar Células Madre Oro',
  G04: 'Celulares Xiaomi Redmi 13 Oro', G05: 'Refrigerador Mabe 300 litros Oro', G06: 'Refrigeradora LG Inverter 420 L Oro',
  G07: 'Protector De Voltaje P/Tv Y Refrigerador Oro', G08: 'Laptop HP 15 Intel Core i5 Oro', G09: 'Mochila P-Laptop Clasica 14plg Oro',
  G10: 'Control de Televisor Samsung universal Oro', G11: 'Televisor LG 55 pulgadas 4K Oro', G12: 'Carcasa Samsung Galaxy A34 Oro',
  G13: 'Desodorante para zapatos 100 ml Oro', G14: 'Zapatos deportivos Nike Revolution Oro', G15: 'Cafetera Imaco 12 tazas Oro',
  G16: 'Parlante Portátil JBL Go 4 Oro', G17: 'Teléfono inalámbrico Panasonic KX Oro', G18: 'Nevera portátil Coleman 30 L Oro',
  G19: 'Memoria RAM DDR4 8GB Kingston Laptop Oro',
};
const codigoDe = Object.fromEntries(Object.entries(GOLD).map(([k, t]) => [t, k]));
// Distractores: los mismos títulos que el guion viejo tenía activos cuando corría las pruebas doradas (otros celulares,
// monitores, televisores con entidades HTML) y las laptops de los filtros.
const DISTRACTORES = [
  oferta('E1', 'Monitor Curvo 27&quot; Tom &amp; Jerry &apos;Pro&apos; Edicion', 300, { dominio: 'randall-tech.com' }),
  oferta('E2', 'Monitor Plano 24" ya limpio Edicion', 200, { dominio: 'randall-tech.com' }),
  oferta('E3', 'Literal &amp;quot; sin doble decodificacion Edicion', 100, { dominio: 'randall-tech.com' }),
  oferta('N1', 'Celular Oppo &nbsp; Reno 11 5G Ent2200', 300, { dominio: 'randall-tech.com' }),
  oferta('N2', 'Televisor 55&#8243; Ba&ntilde;o &#xF1;and&#xFA; Ent2200', 200, { dominio: 'randall-tech.com' }),
  oferta('N3', 'Literal &amp;nbsp; y &noexiste; y &#0; Ent2200', 100, { dominio: 'randall-tech.com' }),
];
const LAPTOPS = [
  oferta('L1', 'Laptop HP Ryzen 5 16GB 512GB 15.6" Filtro', 500, { dominio: 'randall-tech.com' }),
  oferta('L2', 'Laptop Asus Intel Core i5 8GB 256GB 14" Filtro', 400, { dominio: 'randall-tech.com' }),
  oferta('L3', 'Laptop Dell Intel Core i7 16GB 1TB RTX 4060 16" Filtro', 1500, { dominio: 'randall-tech.com' }),
];
const antes = (l: string[], a: string, b: string) => l.includes(a) && l.includes(b) && l.indexOf(a) < l.indexOf(b);

describe('búsqueda', () => {
  let base: Base;
  let tvId = '';
  let clas: { revisados: number; conCategoria: number };
  // Todos los datos se cargan aquí, antes de cualquier prueba: cada describe puede correr solo (-t, it.only).
  beforeAll(async () => {
    base = await crearBase();
    tvId = await escenarioBase(base);
    await corrida(base, 'ekustore', [
      oferta('S1', 'Soporte para Televisor 55 pulgadas fijo de pared', 15, { dominio: 'ekustore.com' }),
      oferta('S2', 'Cable HDMI para televisor 55 pulgadas 2 metros', 6, { dominio: 'ekustore.com' }),
      oferta('S3', 'Televisor 55 pulgadas Smart con soporte de pared incluido', 500, { dominio: 'ekustore.com' }),
    ]);
    await corrida(base, 'randall', [
      ...Object.entries(GOLD).map(([sku, t], i) => oferta(sku, t, 100 + i, { dominio: 'randall-tech.com' })), ...DISTRACTORES, ...LAPTOPS]);
    await corrida(base, 'newstore', Array.from({ length: 30 }, (_, i) =>
      oferta(`PG${i}`, `Parlante Bluetooth Portatil Estilo ${String.fromCharCode(65 + i)}`, 10 + i, { dominio: 'newstore.com', disponible: i % 3 !== 0 })));
    await base.q(`update public.producto set marca = 'Samsung' where titulo in ('Celular Samsung Galaxy A15 128GB Oro', 'Carcasa Samsung Galaxy A34 Oro')`);
    clas = await clasificarPendientes((sql, params = []) => base.q(sql, params));
  });
  const anon = <T>(fn: () => Promise<T>) => base.como('anon', fn);
  const titulos = (sql: string) => anon(async () => (await base.q<{ titulo: string }>(sql)).map(r => r.titulo));
  const catalogo = (texto: string, extra = '') =>
    anon(async () => (await base.uno<{ r: Respuesta }>(`select public.buscar_catalogo($1 ${extra}) r`, [texto]))!.r);
  const sugerir = (t: string) => anon(async () => (await base.uno<{ s: Sugerencia[] }>(`select public.sugerir_busqueda($1) s`, [t]))!.s);

  describe('texto', () => {
    it("buscar_productos('televisor samsung') como anon: el televisor Samsung primero, con sus 2 ofertas", async () => {
      const res = await anon(() => base.q<{ id: string; n: number }>(`select id, jsonb_array_length(ofertas) n from public.buscar_productos('televisor samsung')`));
      expect(res[0]).toEqual({ id: tvId, n: 2 });
    });

    it('la lámpara desactivada no aparece en la búsqueda', async () => {
      expect(await titulos(`select titulo from public.buscar_productos('lampara')`)).toEqual([]);
    });

    it("búsqueda con tilde de más ('televisór') encuentra el televisor", async () => {
      const ids = await anon(async () => (await base.q<{ id: string }>(`select id from public.buscar_productos('televisór')`)).map(r => r.id));
      expect(ids).toContain(tvId);
    });

    it('una palabra sin relación con el catálogo (aspiradora) no devuelve resultados falsos por trigramas', async () => {
      expect(await titulos(`select titulo from public.buscar_productos('aspiradora')`)).toEqual([]);
    });

    it("con error de tipeo ('televisro samsun') responde por trigramas", async () => {
      expect((await titulos(`select titulo from public.buscar_productos('televisro samsun')`)).length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('índices', () => {
    it('índices GIN de producto sin lista pendiente (fastupdate=off)', async () => {
      const gin = await base.q<{ reloptions: string[] | null }>(`select c.relname, c.reloptions from pg_index i
        join pg_class c on c.oid = i.indexrelid join pg_am a on a.oid = c.relam
        where i.indrelid = 'public.producto'::regclass and a.amname = 'gin' order by 1`);
      expect(gin).toHaveLength(2);
      expect(gin.every(g => (g.reloptions ?? []).includes('fastupdate=off'))).toBe(true);
    });

    it('búsqueda con menos lecturas: índice de ofertas que cubre las facetas (con visto_ultima_vez) y tope de 1.000 candidatos', async () => {
      const cubre = await base.uno<{ def: string }>(`select pg_get_indexdef(indexrelid) def from pg_index where indexrelid = 'public.oferta_producto_vigencia_idx'::regclass`);
      expect(cubre!.def).toContain('INCLUDE (tienda_id, disponible, visto_ultima_vez)');
      expect(await base.uno(`select prosrc ~ 'v_tope +constant int := 1000' as mil from pg_proc where proname = 'buscar_catalogo'`)).toEqual({ mil: true });
    });

    it('índice parcial de productos destacados (la portada): sin él recorre toda la tabla y anon corta a los 3 s', async () => {
      const idx = await base.uno<{ indexdef: string }>(`select indexdef from pg_indexes where indexname = 'producto_destacados_idx'`);
      expect(idx!.indexdef).toMatch(/\(num_tiendas DESC, precio_desde\)/);
      expect(idx!.indexdef).toMatch(/num_tiendas > 1/);
    });
  });

  describe('accesorios: "televisor 55" no encabeza con soportes y cables aunque cuesten menos, pero nunca se ocultan', () => {
    it('es_accesorio: cable y soporte sí, televisor con soporte incluido no', async () => {
      const marcas = await base.q<{ t: string; a: boolean }>(`select left(titulo, 8) t, es_accesorio a from public.producto
        where titulo ~ '^(Soporte|Cable|Televisor 55 pul)' order by 1`);
      expect(marcas.map(m => [m.t, m.a])).toEqual([['Cable HD', true], ['Soporte ', true], ['Televiso', false]]);
    });

    it('"televisor 55" por precio: los televisores van antes que el soporte y el cable, que cuestan menos', async () => {
      const l = await titulos(`select titulo from public.buscar_productos('televisor 55', 'precio_asc', 24)`);
      const idxTv = l.flatMap((t, i) => (/^Televisor/.test(t) ? [i] : []));
      const idxAcc = l.flatMap((t, i) => (/^(Soporte|Cable)/.test(t) ? [i] : []));
      expect(idxTv.length).toBeGreaterThanOrEqual(2);
      expect(idxAcc).toHaveLength(2);
      expect(Math.max(...idxTv)).toBeLessThan(Math.min(...idxAcc));
    });

    it('"soporte televisor 55": el soporte va primero y no se penaliza', async () => {
      const l = await titulos(`select titulo from public.buscar_productos('soporte televisor 55', 'precio_asc', 24)`);
      expect(l).toHaveLength(2);
      expect(l[0]).toMatch(/^Soporte/);
    });
  });

  describe('pruebas doradas de relevancia (migración 2300), con los casos reales del diagnóstico', () => {
    const g: Record<string, string[]> = {};
    beforeAll(async () => {
      for (const t of ['celular', 'celulares', 'refrigeradora', 'nevera', 'laptop', 'televisor', 'samsung galaxy', 'zapatos', 'cafeteraa', 'tv 55', 'mochila laptop', 'portatil'])
        g[t] = (await catalogo(t)).productos.map(p => codigoDe[p.titulo]).filter((c): c is string => Boolean(c));
    });

    it('"celular" encuentra celulares y no celulosa ni células', () => {
      expect(g.celular).toEqual(expect.arrayContaining(['G01', 'G04']));
      expect(g.celular).not.toContain('G02');
      expect(g.celular).not.toContain('G03');
    });
    it('"celulares" da lo mismo que "celular"', () => { expect([...g.celulares!].sort()).toEqual([...g.celular!].sort()); });
    it('"refrigeradora": refrigeradores primero, el protector de voltaje después', () => {
      expect(g.refrigeradora![0]).not.toBe('G07');
      expect(antes(g.refrigeradora!, 'G05', 'G07') && antes(g.refrigeradora!, 'G06', 'G07')).toBe(true);
    });
    it('"nevera" encuentra refrigeradoras', () => { expect(g.nevera).toEqual(expect.arrayContaining(['G05', 'G06'])); });
    it('sinónimos de un solo sentido: "laptop" no trae parlantes portátiles, "celular" no trae teléfonos fijos, "refrigeradora" no trae neveras de playa', () => {
      expect(g.laptop).not.toContain('G16');
      expect(g.celular).not.toContain('G17');
      expect(g.refrigeradora).not.toContain('G18');
    });
    it('"portátil" sí encuentra laptops', () => { expect(g.portatil).toContain('G08'); });
    it('"laptop": la laptop antes que la mochila y que la memoria RAM', () => {
      expect(antes(g.laptop!, 'G08', 'G09') && antes(g.laptop!, 'G08', 'G19')).toBe(true);
    });
    it('"televisor": el televisor antes que el control', () => { expect(antes(g.televisor!, 'G11', 'G10')).toBe(true); });
    it('"samsung galaxy": el celular antes que la carcasa', () => { expect(antes(g['samsung galaxy']!, 'G01', 'G12')).toBe(true); });
    it('"zapatos": los zapatos antes que el desodorante', () => { expect(antes(g.zapatos!, 'G14', 'G13')).toBe(true); });
    it('"cafeteraa" (mal escrita) encuentra la cafetera', () => { expect(g.cafeteraa).toContain('G15'); });
    it('"tv 55" encuentra el televisor de 55', () => { expect(g['tv 55']).toContain('G11'); });
    it('"mochila laptop": quien pide el accesorio lo ve primero', () => { expect(g['mochila laptop']![0]).toBe('G09'); });

    it('una búsqueda que no existe no trae nada', async () => {
      const nada = await catalogo('xyzqwe');
      expect([nada.total, nada.productos.length, nada.facetas.total]).toEqual([0, 0, 0]);
    });

    it('buscar_catalogo devuelve página, total y facetas en una llamada', async () => {
      const una = await catalogo('celular', `, 'relevancia', 1, 1`);
      expect(una.productos).toHaveLength(1);
      expect(una.total).toBeGreaterThanOrEqual(2);
      expect(una.facetas.total).toBeGreaterThanOrEqual(una.total);
      expect(Array.isArray(una.facetas.tiendas)).toBe(true);
      expect(una.limitado).toBe(false);
    });
  });

  describe('sugerencias (migración 2400)', () => {
    it('sugerencias de "sams": la marca Samsung', async () => {
      expect((await sugerir('sams')).some(x => x.tipo === 'marca' && x.texto === 'Samsung')).toBe(true);
    });

    it('sugerencias de "celular": celulares con su id, sin celulosa ni células, 8 como máximo', async () => {
      const s = await sugerir('celular');
      const t = s.filter(x => x.tipo === 'producto').map(x => codigoDe[x.texto]).filter(Boolean);
      expect(t).toContain('G01');
      expect(t).not.toContain('G02');
      expect(t).not.toContain('G03');
      expect(s.length).toBeLessThanOrEqual(8);
      expect(s.every(x => x.tipo !== 'producto' || x.id)).toBe(true);
    });

    it('sin sugerencias para algo que no existe ni para una sola letra', async () => {
      expect([await sugerir('xyzq'), await sugerir('a')]).toEqual([[], []]);
    });

    it('"quizás buscaba": refrigeradora para una errata, nada para xyzqwe', async () => {
      const quizas = (t: string) => anon(async () => (await base.uno<{ s: string[] }>(`select public.quizas_buscaba($1) s`, [t]))!.s);
      const refri = await quizas('refrijeradoraz');
      expect(refri).toContain('refrigeradora');
      expect(refri.length).toBeLessThanOrEqual(3);
      expect(await quizas('xyzqwe')).toEqual([]);
    });
  });

  describe('categorías y filtros (migración 2500), con la clasificación de la ingesta', () => {
    let navega: Respuesta;
    let intel: Respuesta;
    beforeAll(async () => {
      navega = await catalogo('', `, p_categoria => 'laptops'`);
      intel = await catalogo('', `, p_categoria => 'laptops', p_filtros => '{"procesador": ["intel"]}'`);
    });
    const filtroDe = (r: Respuesta) => r.productos.map(p => p.titulo).filter(t => t.endsWith('Filtro')).map(t => t.split(' ')[1]);

    it('clasificación de la ingesta: todos los productos revisados, 8 o más con categoría, ninguno pendiente', async () => {
      expect(clas.revisados).toBeGreaterThan(0);
      expect(clas.conCategoria).toBeGreaterThanOrEqual(8);
      expect(await base.uno(`select count(*)::int n from public.producto where atributos is null`)).toEqual({ n: 0 });
    });

    it('recorrer la categoría laptops sin texto: laptops sí, mochila y memoria RAM no', () => {
      const t = navega.productos.map(p => codigoDe[p.titulo] ?? p.titulo.split(' ')[1]);
      expect(navega.total).toBeGreaterThanOrEqual(4);
      expect(t).toContain('G08');
      expect(t).not.toContain('G09');
      expect(t).not.toContain('G19');
    });

    it('filtros por atributo: procesador Intel; Intel y 16 GB', async () => {
      const intel16 = await catalogo('', `, p_categoria => 'laptops', p_filtros => '{"procesador": ["intel"], "ram": ["16"]}'`);
      expect(filtroDe(intel).sort()).toEqual(['Asus', 'Dell']);
      expect(filtroDe(intel16)).toEqual(['Dell']);
    });

    it('conteos por atributo: el filtro propio no se aplica a sí mismo, los demás sí', () => {
      const procesadores = Object.fromEntries((intel.facetas.atributos.procesador ?? []).map(x => [x.valor, x.n]));
      const rams = Object.fromEntries((intel.facetas.atributos.ram ?? []).map(x => [x.valor, x.n]));
      expect(procesadores.amd).toBeGreaterThanOrEqual(1);
      expect(procesadores.intel).toBeGreaterThanOrEqual(3);
      expect([rams['16'], rams['8'], 'amd' in rams]).toEqual([1, 1, false]);
    });

    it('el valor "no-indicado" elige los productos sin ese dato', async () => {
      const r = await catalogo('', `, p_categoria => 'laptops', p_filtros => '{"ram": ["no-indicado"]}'`);
      expect(r.productos.some(p => codigoDe[p.titulo] === 'G08')).toBe(true);
      expect(filtroDe(r)).toEqual([]);
    });

    it('filtro de precio hasta 450 y rango de precios en las facetas', async () => {
      const baratas = await catalogo('', `, p_categoria => 'laptops', p_precio_max => 450`);
      expect(baratas.productos.every(p => Number(p.precio_desde) <= 450)).toBe(true);
      expect(filtroDe(baratas)).toContain('Asus');
      expect(filtroDe(baratas)).not.toContain('Dell');
      expect(Number(navega.facetas.precio.min)).toBeLessThanOrEqual(400);
      expect(Number(navega.facetas.precio.max)).toBeGreaterThanOrEqual(1500);
    });

    it('sin categoría elegida, las facetas cuentan por categoría', async () => {
      const r = await catalogo('laptop', `, p_categoria => null`);
      expect(r.facetas.categorias[0]!.slug).toBe('laptops');
      expect(r.facetas.categorias[0]!.n).toBeGreaterThanOrEqual(4);
    });

    it('sin texto ni categoría válida no trae nada', async () => {
      expect([(await catalogo('', `, p_categoria => 'no-existe'`)).total, (await catalogo('', `, p_categoria => null`)).total]).toEqual([0, 0]);
    });

    it('sugerencias con categoría: "lap" → laptops, "tv" → televisores', async () => {
      const lap = await sugerir('lap');
      expect([lap[0]?.tipo, lap[0]?.slug]).toEqual(['categoria', 'laptops']);
      expect(lap.length).toBeLessThanOrEqual(8);
      expect((await sugerir('tv')).some(x => x.slug === 'televisores')).toBe(true);
    });
  });

  describe('paginación: 30 parlantes de una tienda', () => {
    type Fila = { id: string; titulo: string; precio: number | null; total: number };
    const pagina = (orden: string, limite: number, desde: number) => anon(() => base.q<Fila>(
      `select id, titulo, precio_desde::float8 precio, total::int total from public.buscar_productos('parlante bluetooth', '${orden}', ${limite}, ${desde})`));
    let paginas: Fila[][] = [];
    let juntas: Fila[] = [];
    beforeAll(async () => {
      paginas = [await pagina('precio_asc', 12, 0), await pagina('precio_asc', 12, 12), await pagina('precio_asc', 12, 24), await pagina('precio_asc', 12, 60)];
      juntas = paginas.flat();
    });

    it('12 + 12 + 6 productos, el total es 30 en cada fila y una página fuera de rango viene vacía', () => {
      expect(paginas.map(p => p.length)).toEqual([12, 12, 6, 0]);
      expect(juntas.every(f => f.total === 30)).toBe(true);
    });

    it('por precio no repiten ni pierden productos: 20 con precio de menor a mayor y los 10 agotados al final', () => {
      const conPrecio = juntas.filter(f => f.precio !== null);
      expect(new Set(juntas.map(f => f.id)).size).toBe(30);
      expect(conPrecio).toHaveLength(20);
      expect(conPrecio.every((f, i) => i === 0 || f.precio! > conPrecio[i - 1]!.precio!)).toBe(true);
      expect(juntas.slice(juntas.findIndex(f => f.precio === null)).every(f => f.precio === null)).toBe(true);
    });

    it('con empates de rango (todos igual de relevantes), las páginas de 7 siguen sin repetir ni perder productos', async () => {
      const todas: Fila[] = [];
      for (let desde = 0; desde < 30; desde += 7) todas.push(...await pagina('relevancia', 7, desde));
      expect(todas).toHaveLength(30);
      expect(new Set(todas.map(f => f.id)).size).toBe(30);
    });

    it('filtro "solo disponibles" en la base: 20 de 30, y el total lo refleja', async () => {
      expect(await anon(() => base.uno(`select count(*)::int n, max(total)::int total from public.buscar_productos('parlante bluetooth', 'precio_asc', 60, 0, true)`)))
        .toEqual({ n: 20, total: 20 });
    });

    it('filtro por tienda: 30 de newstore y ninguno de kywi', async () => {
      const deTienda = (t: string) => anon(async () => (await base.uno<{ n: number }>(
        `select count(*)::int n from public.buscar_productos('parlante bluetooth', 'precio_asc', 60, 0, false, false, $1)`, [t]))!.n);
      expect([await deTienda('newstore'), await deTienda('kywi')]).toEqual([30, 0]);
    });

    it('filtro "varias tiendas": solo productos de 2 o más tiendas', async () => {
      const varias = await anon(() => base.q<{ num_tiendas: number; total: number }>(
        `select num_tiendas, total::int total from public.buscar_productos('televisor', 'relevancia', 60, 0, false, true)`));
      expect(varias.length).toBeGreaterThanOrEqual(1);
      expect(varias.every(f => f.num_tiendas > 1 && f.total === varias.length)).toBe(true);
    });

    it('facetas de la búsqueda', async () => {
      const { facetas } = (await anon(() => base.uno<{ facetas: Record<string, unknown> }>(`select public.facetas_busqueda('parlante bluetooth') facetas`)))!;
      expect(facetas).toMatchObject({ total: 30, disponibles: 20, varias: 0, tiendas: [{ id: 'newstore', n: 30 }] });
    });
  });

  describe('vigencia (migración 3050)', () => {
    it('la búsqueda no muestra ni cuenta una oferta sin actualizar de una tienda de API', async () => {
      await base.q(`update public.oferta set visto_ultima_vez = now() - interval '8 days' where tienda_id = 'novicompu'`);
      let r: Respuesta;
      try { r = await catalogo('televisor samsung'); }
      finally { await base.q(`update public.oferta set visto_ultima_vez = now() where tienda_id = 'novicompu'`); }
      const tv = r.productos.find(p => p.id === tvId);
      expect(tv).toBeDefined();
      expect(tv!.ofertas.map(o => o.tienda_id)).not.toContain('novicompu');
      expect(r.facetas.tiendas.map(t => t.id)).not.toContain('novicompu');
    });
  });

  describe('registrar_busqueda (migración 3400, decisión 8.3)', () => {
    it('anon registra una búsqueda anónima', async () => {
      await anon(() => base.q(`select public.registrar_busqueda('televisor samsung', 5, 'sesion-1')`));
      expect(await base.uno(`select texto, resultados, sesion from public.busqueda order by id desc limit 1`))
        .toEqual({ texto: 'televisor samsung', resultados: 5, sesion: 'sesion-1' });
    });

    it('nadie lee ni escribe la tabla directamente, solo por la función', async () => {
      await expect(anon(() => base.q(`select * from public.busqueda`))).rejects.toThrow(/permission denied/);
      await expect(anon(() => base.q(`insert into public.busqueda (texto, resultados) values ('x', 0)`))).rejects.toThrow(/permission denied/);
    });

    it('recorta el texto a 120 caracteres y no guarda resultados negativos', async () => {
      await anon(() => base.q(`select public.registrar_busqueda($1, -3, null)`, ['x'.repeat(200)]));
      const fila = await base.uno<{ texto: string; resultados: number }>(`select texto, resultados from public.busqueda order by id desc limit 1`);
      expect(fila!.texto).toHaveLength(120);
      expect(fila!.resultados).toBe(0);
    });
  });
});
