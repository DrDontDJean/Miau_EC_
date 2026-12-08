// Lista de deseos (migración 3700): cada cuenta ve y cambia solo la suya; la tabla no se toca desde fuera.
import { beforeAll, describe, expect, it } from 'vitest';
import { crearBase, crearUsuario, type Base } from '../../src/index.ts';
import { escenarioBase } from './escenario.ts';

type Fila = {
  producto_id: string; precio_desde: string | null; precio_al_guardar: string | null; num_tiendas: number;
  oferta_id: number | string | null; tienda: string | null; guardado_en: Date;
};

describe('lista de deseos', () => {
  let base: Base;
  let tvId = '';
  let sinOfertas = ''; // la lámpara: ninguna oferta activa
  let ana = '';
  let beto = '';
  beforeAll(async () => {
    base = await crearBase();
    tvId = await escenarioBase(base);
    sinOfertas = (await base.uno<{ id: string }>(`select id::text from public.producto where num_tiendas = 0 limit 1`))!.id;
    ana = await crearUsuario(base, 'ana@ejemplo.ec');
    beto = await crearUsuario(base, 'beto@ejemplo.ec');
  });
  const como = <T>(usuario: string, fn: () => Promise<T>) => base.como({ usuario }, fn);
  const guardar = (usuario: string, id: string) => como(usuario, () => base.q(`select public.guardar_deseo($1)`, [id]));
  const lista = (usuario: string) => como(usuario, () => base.q<Fila>(`select producto_id::text, * from public.mis_deseos()`));
  const esta = (usuario: string, id: string) =>
    como(usuario, async () => (await base.uno<{ e: boolean }>(`select public.es_deseo($1) e`, [id]))!.e);

  it.each([
    `select public.restaurar_deseo(gen_random_uuid(), 1, now())`,
    `select public.guardar_deseo(gen_random_uuid())`, `select public.quitar_deseo(gen_random_uuid())`,
    `select public.es_deseo(gen_random_uuid())`, `select * from public.mis_deseos()`, `select * from public.deseo`,
  ])('anon no puede: %s', async sql => {
    await expect(base.como('anon', () => base.q(sql))).rejects.toThrow(/permission denied/);
  });

  it('con sesión tampoco se toca la tabla directamente', async () => {
    await expect(como(ana, () => base.q(`select * from public.deseo`))).rejects.toThrow(/permission denied/);
    await expect(como(ana, () => base.q(`delete from public.deseo`))).rejects.toThrow(/permission denied/);
  });

  it('guarda con el precio del momento, y guardar otra vez no lo cambia', async () => {
    await guardar(ana, tvId);
    await base.q(`update public.producto set precio_desde = 40 where id = $1`, [tvId]);
    await guardar(ana, tvId);
    const filas = await lista(ana);
    expect(filas).toHaveLength(1);
    expect(filas[0]!.producto_id).toBe(tvId);
    expect(Number(filas[0]!.precio_al_guardar)).toBe(45.13);
    expect(await esta(ana, tvId)).toBe(true);
  });

  it('cada cuenta ve solo lo suyo y no quita lo ajeno', async () => {
    expect(await lista(beto)).toEqual([]);
    expect(await esta(beto, tvId)).toBe(false);
    await como(beto, () => base.q(`select public.quitar_deseo($1)`, [tvId]));
    expect(await esta(ana, tvId)).toBe(true);
  });

  it('un producto sin ofertas o inexistente no se puede guardar', async () => {
    await expect(guardar(ana, sinOfertas)).rejects.toThrow(/ya no está disponible/);
    await expect(guardar(ana, '00000000-0000-0000-0000-000000000000')).rejects.toThrow(/ya no está disponible/);
  });

  it('un producto oculto en el panel no se muestra en la lista', async () => {
    await base.q(`update public.producto set oculto = true, motivo_oculto = 'prueba' where id = $1`, [tvId]);
    expect(await lista(ana)).toEqual([]);
    await base.q(`update public.producto set oculto = false where id = $1`, [tvId]);
    expect(await lista(ana)).toHaveLength(1);
  });

  it('dice dónde está el precio más bajo, y ese es el precio que muestra', async () => {
    await base.q(`update public.producto set precio_desde = 40 where id = $1`, [tvId]); // desactualizado a propósito
    const [fila] = await lista(ana);
    expect(fila!.tienda).toBe('Comandato');
    expect(Number(fila!.precio_desde)).toBe(45.13);
    expect(await base.uno(`select tienda_id from public.oferta where id = $1`, [fila!.oferta_id])).toEqual({ tienda_id: 'comandato' });
  });

  it('sin ninguna oferta disponible no hay tienda a la que ir', async () => {
    const vacia = await crearUsuario(base, 'vacia@ejemplo.ec');
    await base.q(`insert into public.deseo (usuario_id, producto_id) values ($1, $2)`, [vacia, sinOfertas]);
    const [fila] = await lista(vacia);
    expect(fila).toMatchObject({ oferta_id: null, tienda: null });
  });

  it('deshacer devuelve el precio y la fecha de antes, solo en la cuenta propia', async () => {
    const [antes] = await lista(ana);
    await como(ana, () => base.q(`select public.quitar_deseo($1)`, [tvId]));
    const restaurar = (usuario: string, precio: unknown, fecha: unknown) =>
      como(usuario, () => base.q(`select public.restaurar_deseo($1, $2, $3)`, [tvId, precio, fecha]));
    await restaurar(ana, antes!.precio_al_guardar, antes!.guardado_en);
    await restaurar(ana, 1, new Date()); // repetir no cambia nada
    const [despues] = await lista(ana);
    expect(despues!.precio_al_guardar).toBe(antes!.precio_al_guardar);
    expect(despues!.guardado_en).toEqual(antes!.guardado_en);
    expect(await lista(beto)).toEqual([]);
    await expect(restaurar(ana, -1, new Date())).rejects.toThrow(/No se pudo deshacer/);
    await expect(como(ana, () => base.q(`select public.restaurar_deseo(gen_random_uuid(), 1, now())`)))
      .rejects.toThrow(/ya no está disponible/);
  });

  it('quitar lo saca de la lista', async () => {
    await como(ana, () => base.q(`select public.quitar_deseo($1)`, [tvId]));
    expect(await lista(ana)).toEqual([]);
  });

  it('tope de 200 productos por cuenta', async () => {
    const llena = await crearUsuario(base, 'llena@ejemplo.ec');
    await base.q(`insert into public.producto (titulo, num_tiendas) select 'Relleno ' || g, 1 from generate_series(1, 200) g`);
    await base.q(`insert into public.deseo (usuario_id, producto_id) select $1, id from public.producto where titulo like 'Relleno %'`, [llena]);
    await expect(guardar(llena, tvId)).rejects.toThrow(/lista está llena/);
  });

  it('borrar la cuenta borra su lista', async () => {
    const temporal = await crearUsuario(base, 'se-va@ejemplo.ec');
    await guardar(temporal, tvId);
    await como(temporal, () => base.q(`select public.eliminar_mi_cuenta()`));
    expect(await base.uno(`select count(*)::int n from public.deseo where usuario_id = $1`, [temporal])).toEqual({ n: 0 });
  });
});
