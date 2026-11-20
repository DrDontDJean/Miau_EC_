// Postgres real (PGlite) con las migraciones de Supabase; el arranque vive en @comparador/base-prueba.
import { crearBase } from '@comparador/base-prueba';
import type { Ejecutar } from '../src/almacen/postgres.ts';

export async function baseDePrueba() {
  const base = await crearBase();
  const ejecutar: Ejecutar = (sql, params = []) => base.q(sql, params);
  return { db: base.db, base, ejecutar };
}
