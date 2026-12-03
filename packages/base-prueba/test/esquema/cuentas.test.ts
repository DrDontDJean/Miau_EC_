// Cuentas y panel (migración 3200): perfiles con rol, funciones admin.* que comprueban el rol del que llama, registro de
// cambios y productos ocultos. Como anon, como usuario común y como administrador.
import { beforeAll, describe, expect, it } from 'vitest';
import { aplicarMigracion, crearBase, crearUsuario, listaMigraciones, type Base } from '../../src/index.ts';
import { corrida, escenarioBase, oferta } from './escenario.ts';

describe('cuentas y panel', () => {
  let base: Base;
  let tvId = '';
  let ana = '';   // usuaria común
  let admin = ''; // administradora
  beforeAll(async () => {
    base = await crearBase();
    tvId = await escenarioBase(base);
    ana = await crearUsuario(base, 'ana@ejemplo.ec');
    admin = await crearUsuario(base, 'jefa@ejemplo.ec');
    await base.q(`update public.perfil set rol = 'admin' where id = $1`, [admin]);
  });
  const comoAna = <T>(fn: () => Promise<T>) => base.como({ usuario: ana }, fn);
  const comoAdmin = <T>(fn: () => Promise<T>) => base.como({ usuario: admin }, fn);
  const anon = <T>(fn: () => Promise<T>) => base.como('anon', fn);
  const registros = async (objeto: string, id: string) =>
    base.q<{ quien: string; antes: Record<string, unknown>; despues: Record<string, unknown> }>(
      `select quien::text, antes, despues from admin.registro_cambios where objeto = $1 and objeto_id = $2 order by id`, [objeto, id]);

  it('las cuentas que ya existían antes de la migración reciben su perfil', async () => {
    const vieja = await crearBase({ migraciones: false });
    const todas = listaMigraciones();
    for (const f of todas.slice(0, todas.findIndex(f => f.includes('cuentas_y_panel')))) await aplicarMigracion(vieja, f);
    const id = await crearUsuario(vieja, 'antigua@ejemplo.ec');
    await aplicarMigracion(vieja, 'cuentas_y_panel');
    expect(await vieja.uno(`select rol from public.perfil where id = $1`, [id])).toEqual({ rol: 'usuario' });
  }, 20_000);

  describe('perfiles', () => {
    it('registrarse crea el perfil con rol usuario', async () => {
      expect(await base.uno(`select rol from public.perfil where id = $1`, [ana])).toEqual({ rol: 'usuario' });
    });

    it('cada usuario lee solo su perfil', async () => {
      expect(await comoAna(() => base.q(`select id::text, rol from public.perfil`))).toEqual([{ id: ana, rol: 'usuario' }]);
    });

    it('anon no lee perfiles', async () => {
      await expect(anon(() => base.q(`select * from public.perfil`))).rejects.toThrow(/permission denied/);
    });

    it('nadie cambia su propio rol', async () => {
      await expect(comoAna(() => base.q(`update public.perfil set rol = 'admin' where id = $1`, [ana]))).rejects.toThrow(/permission denied/);
      await expect(comoAna(() => base.q(`insert into public.perfil (id, rol) values (gen_random_uuid(), 'admin')`))).rejects.toThrow(/permission denied/);
    });

    it('es_admin(): falso para la usuaria común y verdadero para la administradora', async () => {
      expect(await comoAna(() => base.uno(`select public.es_admin() a`))).toEqual({ a: false });
      expect(await comoAdmin(() => base.uno(`select public.es_admin() a`))).toEqual({ a: true });
    });

    it('borrar el usuario de Auth borra su perfil', async () => {
      const temporal = await crearUsuario(base, 'temporal@ejemplo.ec');
      await base.q(`delete from auth.users where id = $1`, [temporal]);
      expect(await base.uno(`select count(*)::int n from public.perfil where id = $1`, [temporal])).toEqual({ n: 0 });
    });
  });

  describe('eliminar_mi_cuenta (borrar la propia cuenta, fase 2)', () => {
    it('anon no puede llamarla', async () => {
      await expect(anon(() => base.q(`select public.eliminar_mi_cuenta()`))).rejects.toThrow(/permission denied/);
    });

    it('una usuaria común se borra a sí misma: desaparece de Auth y de perfil', async () => {
      const temporal = await crearUsuario(base, 'se-borra@ejemplo.ec');
      await base.como({ usuario: temporal }, () => base.q(`select public.eliminar_mi_cuenta()`));
      expect(await base.uno(`select count(*)::int n from auth.users where id = $1`, [temporal])).toEqual({ n: 0 });
      expect(await base.uno(`select count(*)::int n from public.perfil where id = $1`, [temporal])).toEqual({ n: 0 });
    });

    it('el último administrador no puede borrarse a sí mismo', async () => {
      await expect(comoAdmin(() => base.q(`select public.eliminar_mi_cuenta()`))).rejects.toThrow(/sin administradores/);
      expect(await base.uno(`select count(*)::int n from auth.users where id = $1`, [admin])).toEqual({ n: 1 });
    });
  });

  describe('el panel solo para administradores', () => {
    const LLAMADAS = [
      `select admin.resumen()`, `select * from admin.tiendas()`, `select * from admin.corridas('comandato')`,
      `select * from admin.buscar_productos('televisor')`, `select * from admin.usuarios()`, `select * from admin.registro()`,
      `select admin.actualizar_tienda('kywi', 'Kywi', 1, 100)`, `select admin.cambiar_estado_tienda('kywi', 'pausada', 'prueba')`,
      `select admin.actualizar_fuente('kywi', null, null, null)`, `select admin.corregir_producto(gen_random_uuid(), 'x', null, null)`,
      `select admin.ocultar_producto(gen_random_uuid(), true, 'x')`, `select admin.cambiar_rol(gen_random_uuid(), 'admin')`,
    ];

    it.each(LLAMADAS)('una usuaria común no puede: %s', async sql => {
      await expect(comoAna(() => base.q(sql))).rejects.toThrow(/administrador/);
    });

    it.each(LLAMADAS)('anon no llega: %s', async sql => {
      await expect(anon(() => base.q(sql))).rejects.toThrow(/permission denied/);
    });

    it('nadie fuera del dueño lee admin.registro_cambios directamente', async () => {
      await expect(comoAna(() => base.q(`select * from admin.registro_cambios`))).rejects.toThrow(/permission denied/);
      await expect(comoAdmin(() => base.q(`select * from admin.registro_cambios`))).rejects.toThrow(/permission denied/);
    });

    it('los errores del panel llevan un código propio (DA…) para que la web solo muestre esos mensajes', async () => {
      const e = await comoAna(() => base.q(`select admin.resumen()`)).catch((x: { code?: string }) => x);
      expect((e as { code?: string }).code).toBe('DA403');
    });
  });

  describe('tiendas', () => {
    it('la administradora cambia nombre, ritmo y páginas, y queda en el registro con antes y después', async () => {
      await comoAdmin(() => base.q(`select admin.actualizar_tienda('kywi', 'Kywi Ecuador', 0.5, 300)`));
      expect(await base.uno(`select nombre, peticiones_por_segundo::float8 pps, paginas_por_corrida p from public.tienda where id = 'kywi'`))
        .toEqual({ nombre: 'Kywi Ecuador', pps: 0.5, p: 300 });
      const [r] = await registros('tienda', 'kywi');
      expect(r!.quien).toBe(admin);
      expect(r!.antes).toMatchObject({ nombre: 'Kywi', paginas_por_corrida: 2500 });
      expect(r!.despues).toMatchObject({ nombre: 'Kywi Ecuador', paginas_por_corrida: 300 });
    });

    it('más de 1 petición por segundo se rechaza (regla del proyecto), aunque la tabla admita hasta 5', async () => {
      await expect(comoAdmin(() => base.q(`select admin.actualizar_tienda('kywi', 'Kywi', 2, 300)`))).rejects.toThrow(/1 petición por segundo/);
    });

    it('nombre vacío o páginas fuera de rango se rechazan con un mensaje propio', async () => {
      await expect(comoAdmin(() => base.q(`select admin.actualizar_tienda('kywi', '  ', 1, 300)`))).rejects.toMatchObject({ code: 'DA422' });
      await expect(comoAdmin(() => base.q(`select admin.actualizar_tienda('kywi', 'Kywi', 1, 0)`))).rejects.toMatchObject({ code: 'DA422' });
    });

    it('una tienda que no existe da DA404', async () => {
      await expect(comoAdmin(() => base.q(`select admin.actualizar_tienda('no-existe', 'X', 1, 1)`))).rejects.toMatchObject({ code: 'DA404' });
    });

    it('pausar exige motivo; pausar y reactivar quedan en el registro', async () => {
      await expect(comoAdmin(() => base.q(`select admin.cambiar_estado_tienda('kywi', 'pausada', ' ')`))).rejects.toMatchObject({ code: 'DA422' });
      await comoAdmin(() => base.q(`select admin.cambiar_estado_tienda('kywi', 'pausada', 'Cambió su API')`));
      expect(await base.uno(`select estado::text, motivo_estado from public.tienda where id = 'kywi'`)).toEqual({ estado: 'pausada', motivo_estado: 'Cambió su API' });
      await comoAdmin(() => base.q(`select admin.cambiar_estado_tienda('kywi', 'activa', 'Ya responde')`));
      expect(await base.uno(`select estado::text, motivo_estado from public.tienda where id = 'kywi'`)).toEqual({ estado: 'activa', motivo_estado: null });
      const estados = (await registros('tienda', 'kywi')).map(r => r.despues.estado).filter(Boolean);
      expect(estados).toEqual(['pausada', 'activa']);
    });

    it('solo se elige entre activa y pausada (sin_permiso lo decide la ingesta)', async () => {
      await expect(comoAdmin(() => base.q(`select admin.cambiar_estado_tienda('kywi', 'sin_permiso', 'Por robots')`))).rejects.toMatchObject({ code: 'DA422' });
    });

    it('una tienda sin permiso por su robots.txt no se activa a mano, pero sí se puede pausar', async () => {
      await expect(comoAdmin(() => base.q(`select admin.cambiar_estado_tienda('smarthome', 'activa', 'Ya la reviso')`))).rejects.toThrow(/robots\.txt/);
      expect(await base.uno(`select estado::text e from public.tienda where id = 'smarthome'`)).toEqual({ e: 'sin_permiso' });
    });

    it('admin.tiendas() lista las 28 con su configuración de lectura', async () => {
      const t = await comoAdmin(() => base.q<Record<string, unknown>>(`select * from admin.tiendas()`));
      expect(t).toHaveLength(28);
      expect(Object.keys(t[0]!)).toEqual(expect.arrayContaining(['id', 'estado', 'plataforma', 'origen', 'origen_api', 'url_sitemap',
        'patron_producto', 'peticiones_por_segundo', 'paginas_por_corrida', 'ultima_corrida_ok', 'motivo_estado']));
    });

    it('admin.corridas(): las últimas de una tienda, 14 como máximo, con su error', async () => {
      const c = await comoAdmin(() => base.q<{ estado: string }>(`select * from admin.corridas('comandato')`));
      expect(c).toHaveLength(3);
      expect(Object.keys(c[0]!)).toEqual(expect.arrayContaining(['id', 'estado', 'iniciada_en', 'terminada_en', 'leidas', 'validas', 'en_cuarentena', 'error']));
    });
  });

  describe('fuentes', () => {
    it('acepta https del mismo dominio que el origen o un subdominio, y lo registra', async () => {
      await comoAdmin(() => base.q(`select admin.actualizar_fuente('comandato', 'https://api.comandato.com', 'https://www.comandato.com/sitemap.xml', null)`));
      expect(await base.uno(`select origen_api, url_sitemap from public.tienda where id = 'comandato'`))
        .toEqual({ origen_api: 'https://api.comandato.com', url_sitemap: 'https://www.comandato.com/sitemap.xml' });
      expect((await registros('fuente', 'comandato'))[0]!.despues).toMatchObject({ origen_api: 'https://api.comandato.com' });
    });

    it.each([
      ['http sin s', `'http://www.comandato.com/s.xml'`],
      ['otro dominio', `'https://www.otra-tienda.com/s.xml'`],
      ['dominio que solo termina igual', `'https://falsocomandato.com/s.xml'`],
      ['usuario antes del host real', `'https://www.comandato.com@evil.com/s.xml'`],
      ['puerto', `'https://www.comandato.com:8443/s.xml'`],
    ])('rechaza una URL de sitemap con %s', async (_, url) => {
      await expect(comoAdmin(() => base.q(`select admin.actualizar_fuente('comandato', null, ${url}, null)`))).rejects.toMatchObject({ code: 'DA422' });
    });

    it('rechaza un patrón de producto que no es una expresión regular válida', async () => {
      await expect(comoAdmin(() => base.q(`select admin.actualizar_fuente('artefacta', null, 'https://www.artefacta.com/sitemap.xml', '([')`)))
        .rejects.toMatchObject({ code: 'DA422' });
    });

    it('una tienda sitemap no puede quedar sin patrón de producto', async () => {
      await expect(comoAdmin(() => base.q(`select admin.actualizar_fuente('artefacta', null, 'https://www.artefacta.com/sitemap.xml', null)`)))
        .rejects.toMatchObject({ code: 'DA422' });
    });

    it('la configuración actual de todas las tiendas del seed pasa la validación (el panel puede volver a guardarla)', async () => {
      const t = await base.q<{ id: string; origen_api: string | null; url_sitemap: string | null; patron_producto: string | null }>(
        `select id, origen_api, url_sitemap, patron_producto from public.tienda where id <> 'comandato' order by id`);
      for (const x of t)
        await expect(comoAdmin(() => base.q(`select admin.actualizar_fuente($1, $2, $3, $4)`, [x.id, x.origen_api, x.url_sitemap, x.patron_producto])), x.id)
          .resolves.toBeDefined();
    });
  });

  describe('productos', () => {
    it('admin.buscar_productos encuentra por título o por id, con sus ofertas', async () => {
      const porTitulo = await comoAdmin(() => base.q<{ id: string; ofertas: unknown[] }>(`select * from admin.buscar_productos('UN55U8000')`));
      expect(porTitulo.map(p => p.id)).toContain(tvId);
      expect(porTitulo.find(p => p.id === tvId)!.ofertas).toHaveLength(2);
      expect((await comoAdmin(() => base.q<{ id: string }>(`select * from admin.buscar_productos($1)`, [tvId]))).map(p => p.id)).toEqual([tvId]);
    });

    it('corregir título, imagen y categoría; la categoría queda manual y se registra', async () => {
      await comoAdmin(() => base.q(`select admin.corregir_producto($1, 'Televisor Samsung 55" UN55U8000', 'https://img.ejemplo.ec/tv.jpg', 'televisores')`, [tvId]));
      expect(await base.uno(`select p.titulo, p.imagen_url, c.slug, p.categoria_manual from public.producto p
        left join public.categoria c on c.id = p.categoria_id where p.id = $1`, [tvId]))
        .toEqual({ titulo: 'Televisor Samsung 55" UN55U8000', imagen_url: 'https://img.ejemplo.ec/tv.jpg', slug: 'televisores', categoria_manual: true });
      const [r] = await registros('producto', tvId);
      expect(r!.antes).toMatchObject({ categoria: null });
      expect(r!.despues).toMatchObject({ categoria: 'televisores', imagen_url: 'https://img.ejemplo.ec/tv.jpg' });
    });

    it('la clasificación de la ingesta respeta una categoría corregida a mano', async () => {
      await base.q(`select ingesta.aplicar_clasificacion($1::jsonb)`, [JSON.stringify([{ id: tvId, categoria: 'celulares', atributos: { pulgadas: ['55'] } }])]);
      expect(await base.uno(`select c.slug, p.atributos from public.producto p join public.categoria c on c.id = p.categoria_id where p.id = $1`, [tvId]))
        .toEqual({ slug: 'televisores', atributos: { pulgadas: ['55'] } });
    });

    it('rechaza una categoría que no existe, una imagen sin https y un título vacío', async () => {
      for (const args of [`'Algo', null, 'no-existe'`, `'Algo', 'http://img.ejemplo.ec/x.jpg', null`, `' ', null, null`])
        await expect(comoAdmin(() => base.q(`select admin.corregir_producto($1, ${args})`, [tvId])), args).rejects.toMatchObject({ code: 'DA422' });
    });

    it('cambiar el título vacía los atributos para que la ingesta los vuelva a calcular', async () => {
      await base.q(`update public.producto set atributos = '{"pulgadas": ["55"]}' where id = $1`, [tvId]);
      await comoAdmin(() => base.q(`select admin.corregir_producto($1, 'Televisor Samsung 55 pulgadas UN55U8000', null, null)`, [tvId]));
      expect(await base.uno(`select p.atributos, c.slug, p.imagen_url from public.producto p join public.categoria c on c.id = p.categoria_id where p.id = $1`, [tvId]))
        .toEqual({ atributos: null, slug: 'televisores', imagen_url: 'https://img.ejemplo.ec/tv.jpg' });
    });

    it('ocultar exige motivo', async () => {
      await expect(comoAdmin(() => base.q(`select admin.ocultar_producto($1, true, '')`, [tvId]))).rejects.toMatchObject({ code: 'DA422' });
    });

    describe('un producto oculto no aparece en la web', () => {
      beforeAll(async () => {
        await corrida(base, 'ekustore', [oferta('S9', 'Televisor Samsung 55 pulgadas soporte incluido', 500, { dominio: 'ekustore.com' })]);
        await comoAdmin(() => base.q(`select admin.ocultar_producto($1, true, 'Ficha con datos de otra tienda')`, [tvId]));
      });

      it('queda oculto, con su motivo, y en el registro', async () => {
        expect(await base.uno(`select oculto, motivo_oculto, num_tiendas from public.producto where id = $1`, [tvId]))
          .toEqual({ oculto: true, motivo_oculto: 'Ficha con datos de otra tienda', num_tiendas: 0 });
        expect((await registros('producto', tvId)).at(-1)!.despues).toMatchObject({ oculto: true });
      });

      it('ni en la búsqueda, ni en las categorías, ni en las sugerencias, ni en la ficha, ni en destacados', async () => {
        const r = await anon(async () => ({
          busqueda: (await base.uno<{ r: { productos: { id: string }[] } }>(`select public.buscar_catalogo('televisor samsung') r`))!.r.productos.map(p => p.id),
          categoria: (await base.uno<{ r: { productos: { id: string }[] } }>(`select public.buscar_catalogo('', p_categoria => 'televisores') r`))!.r.productos.map(p => p.id),
          antigua: (await base.q<{ id: string }>(`select id from public.buscar_productos('televisor samsung')`)).map(p => p.id),
          sugerencias: (await base.uno<{ s: { id?: string }[] }>(`select public.sugerir_busqueda('televisor samsung') s`))!.s.map(x => x.id),
          ficha: (await base.uno(`select public.ficha_producto($1) f`, [tvId]))!.f,
          destacados: (await base.q<{ id: string }>(`select id from public.productos_destacados(48)`)).map(p => p.id),
        }));
        expect(r.busqueda).not.toContain(tvId);
        expect(r.busqueda.length).toBeGreaterThan(0); // el otro televisor sí sale
        expect(r.categoria).not.toContain(tvId);
        expect(r.antigua).not.toContain(tvId);
        expect(r.sugerencias).not.toContain(tvId);
        expect(r.ficha).toBeNull();
        expect(r.destacados).not.toContain(tvId);
      });

      it('/ir no redirige a sus ofertas', async () => {
        const ofertaId = (await base.uno<{ id: string }>(`select id from public.oferta where producto_id = $1 limit 1`, [tvId]))!.id;
        expect(await anon(() => base.uno(`select public.registrar_salida($1) url`, [ofertaId]))).toEqual({ url: null });
      });

      it('caducar_ofertas no lo vuelve a mostrar', async () => {
        await base.q(`select * from ingesta.caducar_ofertas(null, 1000)`);
        expect(await base.uno(`select num_tiendas from public.producto where id = $1`, [tvId])).toEqual({ num_tiendas: 0 });
      });

      it('el panel sí lo encuentra', async () => {
        const p = await comoAdmin(() => base.q<{ id: string; oculto: boolean }>(`select id, oculto from admin.buscar_productos($1)`, [tvId]));
        expect(p).toEqual([{ id: tvId, oculto: true }]);
      });

      it('mostrarlo de nuevo lo devuelve a la web', async () => {
        await comoAdmin(() => base.q(`select admin.ocultar_producto($1, false, null)`, [tvId]));
        expect(await base.uno(`select oculto, motivo_oculto, num_tiendas from public.producto where id = $1`, [tvId]))
          .toEqual({ oculto: false, motivo_oculto: null, num_tiendas: 2 });
      });
    });
  });

  describe('usuarios y roles', () => {
    it('admin.usuarios(): correo, alta, rol y último ingreso', async () => {
      await base.q(`update auth.users set last_sign_in_at = now() where id = $1`, [ana]);
      const u = await comoAdmin(() => base.q<{ id: string; email: string; rol: string; ultimo_ingreso: unknown }>(`select * from admin.usuarios()`));
      expect(u.find(x => x.id === ana)).toMatchObject({ email: 'ana@ejemplo.ec', rol: 'usuario' });
      expect(u.find(x => x.id === ana)!.ultimo_ingreso).not.toBeNull();
      expect(Object.keys(u[0]!)).toEqual(expect.arrayContaining(['id', 'email', 'creado_en', 'rol', 'ultimo_ingreso']));
    });

    it('nadie se quita su propio rol', async () => {
      await expect(comoAdmin(() => base.q(`select admin.cambiar_rol($1, 'usuario')`, [admin]))).rejects.toThrow(/propio rol/);
    });

    it('dar y quitar el rol queda en el registro', async () => {
      await comoAdmin(() => base.q(`select admin.cambiar_rol($1, 'admin')`, [ana]));
      expect(await comoAna(() => base.uno(`select public.es_admin() a`))).toEqual({ a: true });
      await comoAdmin(() => base.q(`select admin.cambiar_rol($1, 'usuario')`, [ana]));
      expect((await registros('perfil', ana)).map(r => [r.antes.rol, r.despues.rol])).toEqual([['usuario', 'admin'], ['admin', 'usuario']]);
    });

    it('no se puede dejar el sitio sin administradores, ni desde el editor SQL ni borrando la cuenta', async () => {
      expect(await base.uno(`select count(*)::int n from public.perfil where rol = 'admin'`)).toEqual({ n: 1 });
      await expect(base.q(`update public.perfil set rol = 'usuario' where id = $1`, [admin])).rejects.toThrow(/sin administradores/);
      await expect(base.q(`delete from auth.users where id = $1`, [admin])).rejects.toMatchObject({ code: 'DA422' });
      expect(await base.uno(`select rol from public.perfil where id = $1`, [admin])).toEqual({ rol: 'admin' });
    });

    it('con dos administradores, uno puede quitarle el rol al otro', async () => {
      const otra = await crearUsuario(base, 'otra@ejemplo.ec');
      await comoAdmin(() => base.q(`select admin.cambiar_rol($1, 'admin')`, [otra]));
      await base.como({ usuario: otra }, () => base.q(`select admin.cambiar_rol($1, 'usuario')`, [admin]));
      expect(await base.uno(`select rol from public.perfil where id = $1`, [admin])).toEqual({ rol: 'usuario' });
      await base.como({ usuario: otra }, () => base.q(`select admin.cambiar_rol($1, 'admin')`, [admin]));
      await comoAdmin(() => base.q(`select admin.cambiar_rol($1, 'usuario')`, [otra]));
    });

    it('un rol que no existe se rechaza', async () => {
      await expect(comoAdmin(() => base.q(`select admin.cambiar_rol($1, 'superadmin')`, [ana]))).rejects.toMatchObject({ code: 'DA422' });
    });
  });

  describe('resumen y registro', () => {
    it('admin.resumen() trae todo el tablero en una llamada', async () => {
      await base.db.exec(`select analitica.refrescar()`);
      const r = (await comoAdmin(() => base.uno<{ r: Record<string, unknown> }>(`select admin.resumen() r`)))!.r;
      expect(Object.keys(r).sort()).toEqual(['busquedas_por_dia', 'competitividad', 'generado_en', 'incidencias', 'por_tienda', 'salidas_por_dia', 'ultimas_corridas', 'usuarios']);
      expect(r.usuarios).toBeGreaterThanOrEqual(3);
      expect((r.por_tienda as { tienda_id: string; ofertas: number }[]).find(t => t.tienda_id === 'comandato')).toMatchObject({ ofertas: 2 });
      expect((r.ultimas_corridas as { tienda_id: string }[]).map(c => c.tienda_id)).toEqual(expect.arrayContaining(['comandato', 'novicompu']));
    });

    it('admin.registro(): lo más reciente primero, con quién lo hizo', async () => {
      const r = await comoAdmin(() => base.q<{ id: number; email: string | null; objeto: string }>(`select * from admin.registro(5)`));
      expect(r).toHaveLength(5);
      expect(r.every((x, i) => i === 0 || x.id < r[i - 1]!.id)).toBe(true);
      expect(r[0]!.email).toBe('jefa@ejemplo.ec');
      const siguientes = await comoAdmin(() => base.q<{ id: number }>(`select * from admin.registro(5, $1)`, [r.at(-1)!.id]));
      expect(siguientes.every(x => x.id < r.at(-1)!.id)).toBe(true);
    });
  });

  describe('permisos', () => {
    it('ninguna tabla nueva se concede a anon ni a authenticated, salvo perfil (con RLS) a authenticated', async () => {
      const g = await base.q<{ t: string; r: string; p: string }>(`select table_schema || '.' || table_name t, grantee r, privilege_type p
        from information_schema.role_table_grants where grantee in ('anon', 'authenticated')
         and (table_schema = 'admin' or table_name = 'perfil') order by 1, 2, 3`);
      expect(g).toEqual([{ t: 'public.perfil', r: 'authenticated', p: 'SELECT' }]);
      expect(await base.uno(`select relrowsecurity rls from pg_class where oid = 'public.perfil'::regclass`)).toEqual({ rls: true });
    });

    type Funcion = { nombre: string; definer: boolean; ruta: string[] | null; anon: boolean; auth: boolean };
    const funcionesAdmin = () => base.q<Funcion>(`
      select p.proname nombre, p.prosecdef definer, p.proconfig ruta,
             has_function_privilege('anon', p.oid, 'execute') anon, has_function_privilege('authenticated', p.oid, 'execute') auth
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'admin'`);

    it('las 12 funciones del panel: security definer, search_path vacío, solo authenticated las ejecuta', async () => {
      const f = (await funcionesAdmin()).filter(x => !x.nombre.startsWith('_'));
      expect(f).toHaveLength(12);
      expect(f.filter(x => !x.definer || !(x.ruta ?? []).includes('search_path=""') || x.anon || !x.auth)).toEqual([]);
    });

    it('las funciones internas (_exigir_admin, _anotar, _mismo_dominio) no las ejecuta nadie más que el dueño', async () => {
      const f = (await funcionesAdmin()).filter(x => x.nombre.startsWith('_'));
      expect(f.map(x => x.nombre).sort()).toEqual(['_anotar', '_exigir_admin', '_mismo_dominio']);
      expect(f.filter(x => x.anon || x.auth)).toEqual([]);
    });

    it('ninguna función nueva de public queda ejecutable por anon salvo las de lectura de antes', async () => {
      expect(await base.uno(`select has_function_privilege('anon', 'public.es_admin()', 'execute') a,
        has_function_privilege('anon', 'public.perfil_conserva_admin()', 'execute') b`)).toEqual({ a: false, b: false });
    });

    it('la función del disparador no se puede llamar por RPC', async () => {
      expect(await base.uno(`select has_function_privilege('authenticated', 'public.crear_perfil()', 'execute') a,
        has_function_privilege('anon', 'public.crear_perfil()', 'execute') b`)).toEqual({ a: false, b: false });
    });
  });
});
