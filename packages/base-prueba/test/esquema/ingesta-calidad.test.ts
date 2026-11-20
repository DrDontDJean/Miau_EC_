// Ingesta y calidad: emparejamiento, saltos de precio, desactivación, estados de tienda, cuarentena, limpieza de
// títulos, frescura, avisos de operación y el plan de corrida. Un solo escenario: cada paso parte del anterior, así que
// dependen del orden (Vitest corre en orden las pruebas de un archivo) y, si una falla, las siguientes pueden fallar por arrastre: mira la primera.
import { beforeAll, describe, expect, it } from 'vitest';
import { aplicarMigracion, crearBase, type Base } from '../../src/index.ts';
import {
  TV, abrir, cargar, cerrar, corrida, corrida1Comandato, corrida1Novicompu, corridaSiguienteComandato, oferta,
} from './escenario.ts';

type Num = number | string;

describe('ingesta y calidad', () => {
  let base: Base;
  beforeAll(async () => { base = await crearBase(); });
  const tvAhora = async () =>
    (await base.uno<{ num_tiendas: number; desde: number }>(`select num_tiendas, precio_desde::float8 desde from public.producto where modelo = $1`, [TV]))!;
  const tvComandato = async () =>
    (await base.uno<{ precio: Num; precio_pendiente: Num | null }>(`select precio, precio_pendiente from public.oferta where tienda_id = 'comandato' and sku_tienda = '100'`))!;

  describe('primera corrida de Comandato y Novicompu: el mismo televisor por código de modelo', () => {
    beforeAll(async () => {
      const c1 = await abrir(base, 'comandato');
      await cargar(base, c1, corrida1Comandato);
      const n1 = await abrir(base, 'novicompu');
      await cargar(base, n1, corrida1Novicompu);
      await cerrar(base, c1);
      await cerrar(base, n1);
    });

    it('emparejamiento por modelo: 2 tiendas desde 451.33', async () => {
      expect(await tvAhora()).toEqual({ num_tiendas: 2, desde: 451.33 });
    });

    it('una oferta sin EAN se une al producto con EAN por su modelo', async () => {
      const ip = await base.q(`select o.tienda_id, o.metodo_emparejamiento m from public.oferta o
        join public.producto p on p.id = o.producto_id where p.ean = '0195949034572' order by 1`);
      expect(ip).toHaveLength(2);
      expect(ip[1]!.m).toBe('modelo');
    });

    it('se crean 3 productos (TV, lámpara, iPhone)', async () => {
      expect(await base.uno(`select count(*)::int n from public.producto`)).toEqual({ n: 3 });
    });

    it('5 periodos de historial abiertos', async () => {
      expect(await base.uno(`select count(*)::int n from public.precio_historial`)).toEqual({ n: 5 });
    });
  });

  describe('segunda corrida de Comandato: salto de precio (451 → 45) y la lámpara desaparece', () => {
    let c2 = 0;
    it('salto de precio: se mantiene 451.33 y queda 45.13 pendiente', async () => {
      c2 = await abrir(base, 'comandato');
      await cargar(base, c2, corridaSiguienteComandato);
      const t = await tvComandato();
      expect([Number(t.precio), Number(t.precio_pendiente)]).toEqual([451.33, 45.13]);
    });

    it('se registra la incidencia salto_precio', async () => {
      expect(await base.uno(`select count(*)::int n from calidad.incidencia where regla_id = 'salto_precio'`)).toEqual({ n: 1 });
    });

    it('la lámpara falta en 1 corrida: todavía no se desactiva', async () => {
      expect(await cerrar(base, c2)).toMatchObject({ estado: 'ok', desactivadas: 0 });
    });
  });

  describe('tercera corrida: confirma el precio y la lámpara falta por segunda vez', () => {
    let c3 = 0;
    it('la segunda corrida confirma el salto y lo publica', async () => {
      c3 = await abrir(base, 'comandato');
      await cargar(base, c3, corridaSiguienteComandato);
      const t = await tvComandato();
      expect([Number(t.precio), t.precio_pendiente]).toEqual([45.13, null]);
    });

    it('la lámpara falta en 2 corridas seguidas: se desactiva', async () => {
      expect((await cerrar(base, c3)).desactivadas).toBe(1);
    });

    it('historial SCD2 del televisor: dos periodos y el último abierto', async () => {
      const hist = await base.q<{ precio: Num; abierto: boolean }>(`select h.precio, h.valido_hasta is null abierto
        from public.precio_historial h join public.oferta o on o.id = h.oferta_id
        where o.sku_tienda = '100' and o.tienda_id = 'comandato' order by valido_desde`);
      expect(hist.map(h => [Number(h.precio), h.abierto])).toEqual([[451.33, false], [45.13, true]]);
    });
  });

  describe('pausar una tienda saca sus ofertas del precio desde sin desactivarlas; reactivarla lo restaura', () => {
    it('pausar no recalcula los productos en la misma sentencia (migración 2900)', async () => {
      await base.q(`update public.tienda set estado = 'pausada' where id = 'comandato'`);
      expect((await tvAhora()).num_tiendas).toBe(2);
    });

    it('tienda pausada: tras caducar_ofertas la TV queda en 1 tienda desde 591.82', async () => {
      await base.q(`select * from ingesta.caducar_ofertas(null, 1000)`);
      expect(await tvAhora()).toEqual({ num_tiendas: 1, desde: 591.82 });
    });

    it('tienda reactivada: vuelve a 2 tiendas desde 45.13', async () => {
      await base.q(`update public.tienda set estado = 'activa' where id = 'comandato'`);
      await base.q(`select * from ingesta.caducar_ofertas(null, 1000)`);
      expect(await tvAhora()).toEqual({ num_tiendas: 2, desde: 45.13 });
    });
  });

  describe('corridas abandonadas y estados de tienda', () => {
    let ca = 0;
    it('una corrida reciente en curso sigue bloqueando otra de la misma tienda', async () => {
      ca = await abrir(base, 'randall');
      await expect(abrir(base, 'randall')).rejects.toThrow(/corrida_en_curso_uk/);
    });

    it('una corrida abandonada (proceso muerto) se cierra fallida tras 3 horas al abrir la siguiente', async () => {
      await base.q(`update ingesta.corrida set iniciada_en = now() - interval '4 hours' where id = $1`, [ca]);
      const cb = await abrir(base, 'randall');
      const vieja = (await base.uno<{ e: string; error: string }>(`select estado::text e, error from ingesta.corrida where id = $1`, [ca]))!;
      expect(cb).toBeGreaterThan(ca);
      expect(vieja.e).toBe('fallida');
      expect(vieja.error).toMatch(/interrumpió/);
      await cerrar(base, cb);
    });

    it('una corrida parcial de una tienda sin_permiso la devuelve a activa', async () => {
      await base.q(`update public.tienda set estado = 'sin_permiso', motivo_estado = 'robots.txt: Disallow: /*?' where id = 'kywi'`);
      const ck = await abrir(base, 'kywi');
      await base.q(`select ingesta.cerrar_corrida($1, 'parcial', 'prueba')`, [ck]);
      expect(await base.uno(`select estado::text, motivo_estado from public.tienda where id = 'kywi'`)).toEqual({ estado: 'activa', motivo_estado: null });
    });

    it('una tienda pausada no se reactiva sola', async () => {
      await base.q(`update public.tienda set estado = 'pausada' where id = 'kywi'`);
      try {
        await cerrar(base, await abrir(base, 'kywi'));
        expect(await base.uno(`select estado::text e from public.tienda where id = 'kywi'`)).toEqual({ e: 'pausada' });
      } finally {
        await base.q(`update public.tienda set estado = 'activa' where id = 'kywi'`);
      }
    });

    it('corte de seguridad: una corrida vacía tras una con datos queda parcial y no desactiva nada', async () => {
      await corrida(base, 'novicompu', [oferta('A1', 'Televisor Samsung UN55U8000FPCZE 55" HD Smart', 591.82, { modelo: TV, dominio: 'novicompu.com' })]);
      expect(await corrida(base, 'novicompu', [])).toMatchObject({ estado: 'parcial', desactivadas: 0 });
    });
  });

  describe('barreras de calidad', () => {
    it('una oferta inválida va a cuarentena', async () => {
      const c6 = await abrir(base, 'kywi');
      await base.q(`select ingesta.registrar_cuarentena($1, $2)`, [c6, JSON.stringify([{ sku_tienda: 'X', reglas: ['precio_invalido'], payload: { Price: 0 } }])]);
      expect(await base.uno(`select en_cuarentena from ingesta.corrida where id = $1`, [c6])).toEqual({ en_cuarentena: 1 });
    });

    it('CHECK precio > 0 rechaza precios negativos', async () => {
      await expect(base.q(`insert into public.oferta (tienda_id, sku_tienda, producto_id, metodo_emparejamiento, titulo, url, precio, disponible, huella)
        select 'kywi', 'Z', id, 'ninguno', 'Algo', 'https://www.kywi.com.ec/z', -5, true, 'h' from public.producto limit 1`)).rejects.toThrow(/oferta_precio_check/);
    });

    it('recalcular_productos no reescribe un producto cuyo precio desde y tiendas siguen iguales (la ingesta se cortaba por tiempo)', async () => {
      const rp = (await base.uno<{ id: string; actualizado_en: unknown }>(`select id, actualizado_en from public.producto where num_tiendas > 0 order by id limit 1`))!;
      await base.q(`select pg_sleep(0.01)`);
      await base.q(`select public.recalcular_productos(array[$1]::uuid[])`, [rp.id]);
      expect(String((await base.uno(`select actualizado_en from public.producto where id = $1`, [rp.id]))!.actualizado_en)).toBe(String(rp.actualizado_en));
    });
  });

  describe('títulos con entidades HTML', () => {
    it('migración 1900: títulos de producto sin entidades HTML, sin decodificar dos veces', async () => {
      await corrida(base, 'randall', [
        oferta('E1', 'Monitor Curvo 27&quot; Tom &amp; Jerry &apos;Pro&apos; Edicion', 300, { dominio: 'randall-tech.com' }),
        oferta('E2', 'Monitor Plano 24" ya limpio Edicion', 200, { dominio: 'randall-tech.com' }),
        oferta('E3', 'Literal &amp;quot; sin doble decodificacion Edicion', 100, { dominio: 'randall-tech.com' }),
      ]);
      await aplicarMigracion(base, 'titulos_sin_entidades_html');
      const limpios = (await base.q<{ titulo: string }>(`select titulo from public.producto where titulo like '%Edicion' order by titulo`)).map(r => r.titulo);
      expect(limpios).toEqual([`Literal &quot; sin doble decodificacion Edicion`, `Monitor Curvo 27" Tom & Jerry 'Pro' Edicion`, `Monitor Plano 24" ya limpio Edicion`]);
    });

    it('migración 1900: los títulos de oferta también quedan limpios', async () => {
      const enOfertas = (await base.q<{ titulo: string }>(`select titulo from public.oferta where sku_tienda in ('E1','E2','E3') order by sku_tienda`)).map(r => r.titulo);
      expect(enOfertas).toEqual([`Monitor Curvo 27" Tom & Jerry 'Pro' Edicion`, 'Monitor Plano 24" ya limpio Edicion', 'Literal &quot; sin doble decodificacion Edicion']);
    });

    it('migración 2200: títulos y marca de producto sin entidades, nombradas y numéricas, sin doble decodificación', async () => {
      await corrida(base, 'randall', [
        oferta('N1', 'Celular Oppo &nbsp; Reno 11 5G Ent2200', 300, { dominio: 'randall-tech.com' }),
        oferta('N2', 'Televisor 55&#8243; Ba&ntilde;o &#xF1;and&#xFA; Ent2200', 200, { dominio: 'randall-tech.com' }),
        oferta('N3', 'Literal &amp;nbsp; y &noexiste; y &#0; Ent2200', 100, { dominio: 'randall-tech.com' }),
      ]);
      await base.q(`update public.producto set marca = 'Marca &amp; Co' where titulo like 'Celular Oppo%Ent2200'`);
      await aplicarMigracion(base, 'titulos_todas_las_entidades');
      const esperados = ['Celular Oppo Reno 11 5G Ent2200', 'Literal &nbsp; y &noexiste; y &#0; Ent2200', 'Televisor 55″ Baño ñandú Ent2200'];
      const ent = await base.q<{ titulo: string; marca: string | null }>(`select titulo, marca from public.producto where titulo like '%Ent2200' order by titulo`);
      expect(ent.map(r => r.titulo)).toEqual(esperados);
      expect(ent[0]!.marca).toBe('Marca & Co');
    });

    it('migración 2200: títulos de oferta limpios', async () => {
      const esperados = ['Celular Oppo Reno 11 5G Ent2200', 'Literal &nbsp; y &noexiste; y &#0; Ent2200', 'Televisor 55″ Baño ñandú Ent2200'];
      const entOf = (await base.q<{ titulo: string }>(`select titulo from public.oferta where sku_tienda in ('N1','N2','N3') order by sku_tienda`)).map(r => r.titulo);
      expect(entOf).toEqual([esperados[0], esperados[2], esperados[1]]);
    });
  });

  describe('frescura y avisos de operación', () => {
    it('revisar_frescura dos veces seguidas deja una sola incidencia por tienda desactualizada', async () => {
      const f1 = (await base.uno<{ n: number }>(`select calidad.revisar_frescura() n`))!.n;
      const f2 = (await base.uno<{ n: number }>(`select calidad.revisar_frescura() n`))!.n;
      expect(f1).toBeGreaterThan(0);
      expect(f2).toBe(0);
      const porTienda = await base.q<{ n: number }>(`select tienda_id, count(*)::int n from calidad.incidencia where regla_id = 'tienda_desactualizada' group by 1`);
      expect(porTienda.every(t => t.n === 1)).toBe(true);
    });

    it('una tienda con una corrida correcta posterior al último aviso, que se vuelve a atrasar, recibe un aviso nuevo', async () => {
      await base.q(`update calidad.incidencia set creado_en = now() - interval '3 days' where regla_id = 'tienda_desactualizada' and tienda_id = 'pycca'`);
      await base.q(`update public.tienda set ultima_corrida_ok = now() - interval '2 days' where id = 'pycca'`);
      expect(await base.uno(`select calidad.revisar_frescura() n`)).toEqual({ n: 1 });
    });

    it('revisar_operacion: dos corridas malas seguidas avisan una vez por episodio', async () => {
      expect(await base.uno(`select calidad.revisar_operacion() n`)).toEqual({ n: 0 });
      await base.q(`insert into ingesta.corrida (tienda_id, estado, iniciada_en, terminada_en, error) values
        ('pycca', 'fallida', now() + interval '1 minute', now() + interval '2 minutes', 'HTTP 500'),
        ('pycca', 'parcial', now() + interval '3 minutes', now() + interval '4 minutes', null)`);
      expect(await base.uno(`select calidad.revisar_operacion() n`)).toEqual({ n: 1 });
      expect(await base.uno(`select calidad.revisar_operacion() n`)).toEqual({ n: 0 });
      const aviso = await base.q<{ tienda_id: string; detalle: { estados: string[] } }>(`select tienda_id, detalle from calidad.incidencia where regla_id = 'tienda_falla_repetida'`);
      expect(aviso.map(a => [a.tienda_id, a.detalle.estados[0]])).toEqual([['pycca', 'parcial']]);
      await base.q(`delete from ingesta.corrida where tienda_id = 'pycca' and iniciada_en > now()`);
    });

    it('base pequeña: sin aviso base_grande', async () => {
      expect(await base.uno(`select count(*)::int n from calidad.incidencia where regla_id = 'base_grande'`)).toEqual({ n: 0 });
    });
  });

  describe('plan de corrida (migración 2900)', () => {
    it('ingesta.parametro tiene los umbrales del equipo', async () => {
      expect(await base.q(`select clave, valor from ingesta.parametro order by clave`))
        .toEqual([{ clave: 'corridas_para_pausar', valor: 3 }, { clave: 'dias_oferta_vigente', valor: 7 }]);
    });

    it('cerrar_corrida tiene una sola firma, con la falla persistente', async () => {
      const firmas = await base.q<{ a: string }>(`select pg_get_function_identity_arguments(p.oid) a from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'ingesta' and p.proname = 'cerrar_corrida'`);
      expect(firmas).toHaveLength(1);
      expect(firmas[0]!.a).toMatch(/p_falla_persistente boolean$/);
    });

    it('oferta vigente: vista hace poco, o de una tienda sitemap leída hace poco', async () => {
      const vig = async (visto: string, sitemap: boolean, lectura: string | null) => (await base.uno<{ v: boolean }>(
        `select ingesta.oferta_vigente(now() - $1::interval, $2, now() - $3::interval, now() - interval '7 days') v`, [visto, sitemap, lectura]))!.v;
      expect([await vig('8 days', true, null), await vig('8 days', true, '0 days'), await vig('8 days', false, '0 days'), await vig('1 day', false, null)])
        .toEqual([false, true, false, true]);
    });

    it('caducar_ofertas responde por lotes', async () => {
      const lote = await base.uno<{ revisados: number; cambiados: number; ultimo: string }>(`select revisados, cambiados, ultimo from ingesta.caducar_ofertas(null, 2)`);
      expect(lote!.revisados).toBe(2);
      expect(Number.isInteger(lote!.cambiados)).toBe(true);
      expect(lote!.ultimo).toBeTruthy();
    });
  });
});
