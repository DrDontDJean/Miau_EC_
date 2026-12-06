// Seguridad: lo que anon puede y no puede hacer. La web lee solo por funciones (migraciones 3000 y 3100) y nunca
// llega a las tablas, a la ingesta ni a las funciones internas.
import { beforeAll, describe, expect, it } from 'vitest';
import { crearBase, type Base } from '../../src/index.ts';
import { escenarioBase } from './escenario.ts';

type Ficha = { producto: { id: string }; ofertas: Record<string, unknown>[]; historial: unknown[] } | null;

describe('seguridad', () => {
  let base: Base;
  let tvId = '';
  beforeAll(async () => { base = await crearBase(); tvId = await escenarioBase(base); });
  const anon = <T>(fn: () => Promise<T>) => base.como('anon', fn);
  const prohibido = (sql: string) => expect(anon(() => base.q(sql))).rejects.toThrow(/permission denied/);

  describe('anon no llega a lo interno', () => {
    it('registrar_salida devuelve la URL de la tienda con UTM', async () => {
      const ofertaId = (await base.uno<{ id: string }>(`select id from public.oferta where tienda_id = 'novicompu' and sku_tienda = 'A1'`))!.id;
      const destino = await anon(() => base.uno<{ url: string }>(`select public.registrar_salida($1, 2, 'sesion-hash') url`, [ofertaId]));
      expect(destino!.url).toBe('https://www.novicompu.com/A1/p?utm_source=decideaqui&utm_medium=cpc&utm_content=pos-2');
    });

    it('anon no puede leer la tabla de salidas', () => prohibido(`select * from public.salida`));
    it('anon no puede leer el esquema ingesta', () => prohibido(`select * from ingesta.corrida`));
    it('anon no puede insertar tiendas', () => prohibido(`insert into public.tienda (id, nombre, origen, plataforma) values ('falsa', 'X', 'https://x.com', 'vtex')`));
    it('anon no puede cambiar precios', () => prohibido(`update public.oferta set precio = 1`));
    it('anon no puede llamar funciones internas (recalcular_productos)', () => prohibido(`select public.recalcular_productos(array[]::uuid[])`));
    it('anon no puede cargar lotes de ingesta', () => prohibido(`select ingesta.cargar_lote(1, '[]'::jsonb)`));
    it('anon no llega a ingesta.parametro', () => prohibido(`select * from ingesta.parametro`));
    it('anon no llega a ingesta.caducar_ofertas', () => prohibido(`select * from ingesta.caducar_ofertas()`));

    it('las funciones de búsqueda son security definer: con RLS no se podrían usar los índices de texto y de trigramas', async () => {
      const f = await base.q<{ prosecdef: boolean }>(`select p.proname, p.prosecdef from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public'
          and p.proname in ('buscar_catalogo', 'buscar_productos', 'facetas_busqueda', 'candidatos_busqueda') order by 1`);
      expect(f).toHaveLength(4);
      expect(f.every(x => x.prosecdef)).toBe(true);
    });
  });

  describe('superficie pública (migración 3000): la web lee por funciones que devuelven solo lo que muestra', () => {
    const ficha = (id: string) => anon(async () => (await base.uno<{ f: Ficha }>(`select public.ficha_producto($1) f`, [id]))!.f);

    it('anon lee la ficha por public.ficha_producto; un id inexistente da null', async () => {
      const f = await ficha(tvId);
      expect(f!.producto.id).toBe(tvId);
      expect(f!.ofertas).toHaveLength(2);
      expect(f!.historial.length).toBeGreaterThanOrEqual(2);
      expect(await anon(async () => (await base.uno(`select public.ficha_producto(gen_random_uuid()) f`))!.f)).toBeNull();
    });

    it('la ficha no expone url, huella, precio_pendiente ni método de emparejamiento', async () => {
      expect(Object.keys((await ficha(tvId))!.ofertas[0]!).sort())
        .toEqual(['disponible', 'id', 'precio', 'precio_lista', 'tienda', 'tienda_id', 'titulo', 'vigente', 'visto_ultima_vez']);
    });

    it('tiendas_publicas: las 24 activas, sin plataforma, ritmo ni sitemap', async () => {
      const t = await anon(() => base.q(`select * from public.tiendas_publicas()`));
      expect(t).toHaveLength(24);
      expect(Object.keys(t[0]!).sort()).toEqual(['id', 'nombre', 'origen', 'por_feed', 'ultima_lectura_ok']);
    });

    it('atributos_productos: solo categoría y atributos, de productos visibles y como mucho tres', async () => {
      const sinOfertas = (await base.uno<{ id: string }>(`select id::text from public.producto where num_tiendas = 0 limit 1`))!.id;
      const f = await anon(() => base.q(`select * from public.atributos_productos(array[$1, $2]::uuid[])`, [tvId, sinOfertas]));
      expect(f).toHaveLength(1);
      expect(Object.keys(f[0]!).sort()).toEqual(['atributos', 'categoria', 'id']);
      const todos = (await base.q<{ id: string }>(`select id::text from public.producto where num_tiendas > 0`)).map(x => x.id);
      const tres = await anon(() => base.q(`select * from public.atributos_productos($1::uuid[])`, [[sinOfertas, sinOfertas, sinOfertas, ...todos]]));
      expect(tres).toHaveLength(0);
    });

    it('buscar_catalogo conserva su margen de tiempo para la base fría (solo ella)', async () => {
      const f = await base.q<{ proname: string }>(
        `select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname = 'public' and 'statement_timeout=15s' = any (p.proconfig)`);
      expect(f.map(x => x.proname)).toEqual(['buscar_catalogo']);
    });

    it('productos_destacados: solo con más de una tienda, con tope de 48', async () => {
      const d = await anon(() => base.q<{ num_tiendas: number }>(`select * from public.productos_destacados(100)`));
      expect(d.length).toBeGreaterThanOrEqual(1);
      expect(d.length).toBeLessThanOrEqual(48);
      expect(d.every(x => x.num_tiendas > 1)).toBe(true);
    });

    it('la ficha no muestra ofertas de una tienda pausada', async () => {
      await base.q(`update public.tienda set estado = 'pausada' where id = 'novicompu'`);
      let f: Ficha;
      try { f = await ficha(tvId); }
      finally { await base.q(`update public.tienda set estado = 'activa' where id = 'novicompu'`); }
      expect(f!.ofertas.map(o => o.tienda_id)).toEqual(['comandato']);
    });
  });

  describe('superficie pública, paso B (migración 3100): anon ya no lee tablas', () => {
    it.each(['tienda', 'categoria', 'producto', 'oferta', 'precio_historial', 'salida'])('anon no lee public.%s', tabla =>
      prohibido(`select 1 from public.${tabla} limit 1`));

    it('anon sí usa las 6 funciones de lectura de la web', async () => {
      for (const sql of [`select public.buscar_catalogo('televisor')`, `select public.sugerir_busqueda('sams')`,
        `select public.quizas_buscaba('televisr')`, `select * from public.tiendas_publicas()`,
        `select * from public.productos_destacados()`, `select public.ficha_producto('${tvId}')`])
        await expect(anon(() => base.q(sql)), sql).resolves.toBeDefined();
    });
  });

  describe('auth simulado', () => {
    it('anon y un usuario con sesión no leen auth.users', async () => {
      await prohibido(`select * from auth.users`);
      await expect(base.como({ usuario: crypto.randomUUID() }, () => base.q(`select * from auth.users`))).rejects.toThrow(/permission denied/);
    });
  });
});
