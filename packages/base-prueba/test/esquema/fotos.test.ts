// Foto del producto (migración 4000): se toma de otra tienda cuando la actual está pausada o bloquea sus fotos, y
// una foto corregida desde /admin no se toca.
import { beforeAll, describe, expect, it } from 'vitest';
import { aplicarMigracion, crearBase, crearUsuario, listaMigraciones, type Base } from '../../src/index.ts';
import { corrida, oferta } from './escenario.ts';

const GANGA = 'https://laganga.com/media/catalog/product';
const NOVI = 'https://novicompu.vtexassets.com/arquivos';
const COMA = 'https://comandato.vtexassets.com/arquivos';

const con = (sku: string, ean: string, dominio: string, imagen_url: string | null) =>
  ({ ...oferta(sku, `Producto ${ean}`, 100, { ean, dominio }), imagen_url, huella: `h-${sku}-${imagen_url}` });
const ganga = (ean: string, foto: string | null = `${GANGA}/${ean}.jpg`) => con(`G${ean}`, ean, 'laganga.com', foto);
const novi = (ean: string, foto: string | null = `${NOVI}/${ean}.jpg`) => con(`N${ean}`, ean, 'novicompu.com', foto);
const coma = (ean: string) => con(`C${ean}`, ean, 'comandato.com', `${COMA}/${ean}.jpg`);

const EAN = {
  compartido: '0000000000017', soloGanga: '0000000000024', aMano: '0000000000031',
  soloTitulo: '0000000000048', cambiada: '0000000000055', pausada: '0000000000062', sinFoto: '0000000000079',
};

describe('foto de otra tienda', () => {
  let base: Base;
  let admin = '';
  const producto = async (ean: string) =>
    (await base.uno<{ id: string; imagen_url: string | null }>(`select id::text, imagen_url from public.producto where ean = $1`, [ean]))!;
  const foto = async (ean: string) => (await producto(ean)).imagen_url;
  const comoAdmin = <T>(fn: () => Promise<T>) => base.como({ usuario: admin }, fn);
  const corregir = async (ean: string, titulo: string, imagen: string | null) => {
    const { id } = await producto(ean);
    await comoAdmin(() => base.q(`select admin.corregir_producto($1, $2, $3, null)`, [id, titulo, imagen]));
  };

  beforeAll(async () => {
    base = await crearBase();
    admin = await crearUsuario(base, 'jefa@ejemplo.ec');
    await base.q(`update public.perfil set rol = 'admin' where id = $1`, [admin]);
    // La Ganga primero: sus fotos quedan en los productos nuevos.
    await corrida(base, 'laganga', [EAN.compartido, EAN.soloGanga, EAN.aMano, EAN.soloTitulo, EAN.cambiada, EAN.sinFoto].map(e => ganga(e)));
    await corregir(EAN.aMano, 'Puesta a mano', `${GANGA}/elegida.jpg`);
    await corregir(EAN.soloTitulo, 'Solo se corrige el título', `${GANGA}/${EAN.soloTitulo}.jpg`);
    // La Ganga cambia la dirección de una foto: el producto conserva la anterior, que ya no es la de ninguna oferta.
    await corrida(base, 'laganga', [EAN.compartido, EAN.soloGanga, EAN.aMano, EAN.soloTitulo, EAN.sinFoto].map(e => ganga(e))
      .concat(ganga(EAN.cambiada, `${GANGA}/nueva.jpg`)));
    await corrida(base, 'novicompu', [EAN.compartido, EAN.aMano, EAN.soloTitulo, EAN.cambiada].map(e => novi(e)).concat(novi(EAN.sinFoto, null)));
  });

  it('solo La Ganga tiene las fotos bloqueadas', async () => {
    expect(await base.q(`select id from public.tienda where fotos_bloqueadas`)).toEqual([{ id: 'laganga' }]);
  });

  it('toma la foto de la otra tienda al cargar su oferta', async () => {
    expect(await foto(EAN.compartido)).toBe(`${NOVI}/${EAN.compartido}.jpg`);
  });

  it('también si La Ganga cambió la dirección de su foto', async () => {
    expect(await foto(EAN.cambiada)).toBe(`${NOVI}/${EAN.cambiada}.jpg`);
  });

  it('sin otra foto se queda la que hay', async () => {
    expect(await foto(EAN.soloGanga)).toBe(`${GANGA}/${EAN.soloGanga}.jpg`);
    expect(await foto(EAN.sinFoto)).toBe(`${GANGA}/${EAN.sinFoto}.jpg`);
  });

  it('no toca una foto corregida desde /admin, aunque sea de La Ganga', async () => {
    expect(await foto(EAN.aMano)).toBe(`${GANGA}/elegida.jpg`);
  });

  it('corregir solo el título no protege la foto', async () => {
    expect(await foto(EAN.soloTitulo)).toBe(`${NOVI}/${EAN.soloTitulo}.jpg`);
  });

  it('pausar una tienda cambia sus fotos en el repaso siguiente y reactivarla no las devuelve', async () => {
    await corrida(base, 'comandato', [coma(EAN.pausada)]);
    await corrida(base, 'novicompu', [novi(EAN.pausada)], 'parcial');
    expect(await foto(EAN.pausada)).toBe(`${COMA}/${EAN.pausada}.jpg`);

    const estado = (e: string) => comoAdmin(() => base.q(`select admin.cambiar_estado_tienda('comandato', $1, 'prueba de fotos')`, [e]));
    await estado('pausada');
    await base.q(`select * from ingesta.caducar_ofertas()`);
    expect(await foto(EAN.pausada)).toBe(`${NOVI}/${EAN.pausada}.jpg`);

    await estado('activa');
    await base.q(`select * from ingesta.caducar_ofertas()`);
    expect(await foto(EAN.pausada)).toBe(`${NOVI}/${EAN.pausada}.jpg`);
  });

  it('la migración corrige los productos que ya estaban así', async () => {
    const vieja = await crearBase({ migraciones: false });
    const todas = listaMigraciones();
    for (const f of todas.slice(0, todas.findIndex(f => f.includes('fotos_de_otra_tienda')))) await aplicarMigracion(vieja, f);
    await vieja.q(`insert into public.tienda (id, nombre, origen, plataforma, estado) values
      ('laganga', 'La Ganga', 'https://laganga.com', 'magento', 'activa'), ('novicompu', 'Novicompu', 'https://www.novicompu.com', 'vtex', 'activa')`);
    await corrida(vieja, 'laganga', [ganga(EAN.compartido)]);
    await corrida(vieja, 'novicompu', [novi(EAN.compartido)]);
    const leer = () => vieja.uno(`select imagen_url from public.producto where ean = $1`, [EAN.compartido]);
    expect(await leer()).toEqual({ imagen_url: `${GANGA}/${EAN.compartido}.jpg` });
    await aplicarMigracion(vieja, 'fotos_de_otra_tienda');
    expect(await leer()).toEqual({ imagen_url: `${NOVI}/${EAN.compartido}.jpg` });
  }, 20_000);
});
