// La limpieza del catálogo (migración 4400) borra para siempre: cada caso que debe conservarse tiene su prueba.
import { beforeAll, describe, expect, it } from 'vitest';
import { aplicarMigracion, crearBase, crearUsuario, type Base } from '../../src/index.ts';

type Caso = {
  tienda?: string; diasSinVer?: number; activa?: boolean; metodo?: string; numTiendas?: number; sinOfertas?: boolean;
};

const SANA = 'comandato';
const SIN_LEER = 'novicompu';
const PAUSADA = 'kywi';

describe('limpieza de productos abandonados', () => {
  let base: Base;
  const id: Record<string, string> = {};
  const oferta: Record<string, number> = {};
  let n = 0;

  const ofertaDe = async (nombre: string, c: Caso) => {
    const fila = await base.uno<{ id: number }>(`insert into public.oferta
        (tienda_id, sku_tienda, producto_id, metodo_emparejamiento, titulo, url, precio, disponible, activa, huella, visto_ultima_vez)
      values ($1, $2, $3, $4, 'Producto de prueba', 'https://www.tienda.ec/p', 10, true, $5, 'h', now() - make_interval(days => $6)) returning id`,
      [c.tienda ?? SANA, `sku-${++n}`, id[nombre], c.metodo ?? 'ninguno', c.activa ?? true, c.diasSinVer ?? 20]);
    oferta[nombre] = fila!.id;
  };
  const producto = async (nombre: string, c: Caso = {}) => {
    id[nombre] = (await base.uno<{ id: string }>(`insert into public.producto (titulo, num_tiendas) values ($1, $2) returning id::text`,
      [`Producto ${nombre}`, c.numTiendas ?? 0]))!.id;
    if (!c.sinOfertas) await ofertaDe(nombre, c);
  };
  const quedan = async () => (await base.q<{ titulo: string }>(`select titulo from public.producto order by titulo`))
    .map(p => p.titulo.replace('Producto ', ''));

  beforeAll(async () => {
    base = await crearBase();
    await base.q(`update public.tienda set estado = 'activa', ultima_lectura_ok = now() where id in ($1, $2, $3)`, [SANA, SIN_LEER, PAUSADA]);
    await base.q(`update public.tienda set ultima_lectura_ok = now() - interval '20 days' where id = $1`, [SIN_LEER]);
    await base.q(`update public.tienda set estado = 'pausada', motivo_estado = 'prueba' where id = $1`, [PAUSADA]);
    const usuario = await crearUsuario(base, 'ana@ejemplo.ec');

    await producto('abandonado');
    await producto('oferta-desactivada', { diasSinVer: 1, activa: false });
    await producto('sin-ofertas', { sinOfertas: true });
    await producto('visible', { numTiendas: 1 });
    await producto('visto-hace-poco', { diasSinVer: 10 });
    await producto('tienda-sin-leer', { tienda: SIN_LEER });
    await producto('tienda-pausada', { tienda: PAUSADA });
    await producto('una-reciente');
    await ofertaDe('una-reciente', { diasSinVer: 2 });
    await producto('unido-a-mano', { metodo: 'manual' });
    await producto('en-lista');
    await base.q(`insert into public.deseo (usuario_id, producto_id, precio_al_guardar) values ($1, $2, 10)`, [usuario, id['en-lista']]);
    await producto('con-clics');
    await base.q(`insert into public.salida (oferta_id, tienda_id, producto_id, precio_mostrado) values ($1, $2, $3, 10)`,
      [oferta['con-clics'], SANA, id['con-clics']]);
    await producto('tocado-en-panel');
    await base.q(`insert into admin.registro_cambios (quien, objeto, objeto_id, antes, despues) values ($1, 'producto', $2, '{}', '{}')`,
      [usuario, id['tocado-en-panel']]);

    await aplicarMigracion(base, 'borrar_productos_abandonados');
  });

  it('borra solo lo abandonado', async () => {
    expect(await quedan()).toEqual([
      'con-clics', 'en-lista', 'tienda-pausada', 'tienda-sin-leer', 'tocado-en-panel', 'una-reciente', 'unido-a-mano',
      'visible', 'visto-hace-poco',
    ]);
  });

  it('se lleva sus ofertas y su historial, y no deja el índice temporal', async () => {
    const borradas = [oferta['abandonado'], oferta['oferta-desactivada']];
    expect(await base.uno(`select count(*)::int n from public.oferta where id = any($1::bigint[])`, [borradas])).toEqual({ n: 0 });
    expect(await base.uno(`select count(*)::int n from public.precio_historial where oferta_id = any($1::bigint[])`, [borradas])).toEqual({ n: 0 });
    expect(await base.uno(`select to_regclass('public.oferta_producto_borrado_tmp') i`)).toEqual({ i: null });
  });
});
