// El arranque tipo Supabase: roles, extensions, auth simulado, migraciones y semilla, y actuar como cada rol.
import { describe, expect, it } from 'vitest';
import { crearBase, crearUsuario, listaMigraciones } from '../../src/index.ts';

describe('crearBase', () => {
  it('aplica todas las migraciones y la semilla', async () => {
    const base = await crearBase();
    expect(listaMigraciones().length).toBeGreaterThanOrEqual(30);
    expect(await base.uno(`select count(*)::int n from public.tienda`)).toEqual({ n: 28 });
  });

  it('sin semilla deja las tablas vacías', async () => {
    expect(await (await crearBase({ semilla: false })).uno(`select count(*)::int n from public.tienda`)).toEqual({ n: 0 });
  });

  it('sin migraciones queda solo el entorno de Supabase', async () => {
    const vacia = await crearBase({ migraciones: false });
    expect(await vacia.uno(`select to_regclass('public.tienda') t, to_regclass('auth.users') u`)).toEqual({ t: null, u: 'auth.users' });
  });

  it('como anon: solo lo que dan los permisos, y vuelve al dueño al terminar, aunque falle', async () => {
    const base = await crearBase();
    expect(await base.como('anon', () => base.uno(`select current_user u`))).toEqual({ u: 'anon' });
    await expect(base.como('anon', () => base.q(`select * from ingesta.corrida`))).rejects.toThrow(/permission denied/);
    expect(await base.uno(`select current_user u`)).toEqual({ u: 'postgres' });
  });

  it('como usuario: rol authenticated y auth.uid() con su id', async () => {
    const base = await crearBase();
    const id = await crearUsuario(base, 'ana@ejemplo.ec');
    const dentro = await base.como({ usuario: id }, () => base.uno(`select current_user u, auth.uid()::text id, auth.role() r`));
    expect(dentro).toEqual({ u: 'authenticated', id, r: 'authenticated' });
    expect(await base.como('anon', () => base.uno(`select auth.uid() id`))).toEqual({ id: null });
    expect(await base.uno(`select email from auth.users where id = $1`, [id])).toEqual({ email: 'ana@ejemplo.ec' });
  });

  it('como administrador: el dueño de las tablas, como el worker y las migraciones', async () => {
    const base = await crearBase();
    expect(await base.como('admin', () => base.uno(`select count(*)::int n from ingesta.parametro`))).toEqual({ n: 2 });
  });

  it('anon y authenticated no tienen permiso sobre auth.users', async () => {
    const base = await crearBase();
    await expect(base.como('anon', () => base.q(`select * from auth.users`))).rejects.toThrow(/permission denied/);
    expect(await base.uno(`select has_table_privilege('anon', 'auth.users', 'select') a, has_table_privilege('authenticated', 'auth.users', 'select') u`))
      .toEqual({ a: false, u: false });
  });

  it('como() no se anida, y tras un error vacía también la sesión del usuario', async () => {
    const base = await crearBase({ migraciones: false });
    await expect(base.como('anon', () => base.como('admin', async () => 1))).rejects.toThrow(/no se anida/);
    await expect(base.como({ usuario: crypto.randomUUID() }, () => base.q(`select 1/0`))).rejects.toThrow();
    expect(await base.uno(`select current_user u, auth.uid() id`)).toEqual({ u: 'postgres', id: null });
  });

  it('auth.uid() también lee request.jwt.claims en JSON', async () => {
    const base = await crearBase({ migraciones: false });
    const id = crypto.randomUUID();
    await base.q(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub: id, role: 'authenticated' })]);
    expect(await base.uno(`select auth.uid()::text id, auth.role() r`)).toEqual({ id, r: 'authenticated' });
  });
});
