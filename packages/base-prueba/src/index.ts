// Base de prueba tipo Supabase: Postgres real en WebAssembly (PGlite) con las migraciones del repositorio.
// Es el único lugar con el arranque: roles, esquema extensions, sustituto de unaccent y el esquema auth simulado.
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export type Fila = Record<string, unknown>;
/** Quién ejecuta: anon (la web sin sesión), un usuario con sesión o el administrador (dueño de las tablas). */
export type Quien = 'anon' | 'admin' | { usuario: string };

export type Base = {
  db: PGlite;
  q<T = Fila>(sql: string, params?: unknown[]): Promise<T[]>;
  /** La primera fila, o undefined. */
  uno<T = Fila>(sql: string, params?: unknown[]): Promise<T | undefined>;
  /**
   * Ejecuta fn con el rol de quien y vuelve al dueño al terminar, aunque fn falle. No se anida ni se usa en paralelo
   * (es una sola conexión): un como() dentro de otro lanza un error en vez de devolver al dueño en silencio.
   */
  como<T>(quien: Quien, fn: () => Promise<T>): Promise<T>;
};

export type OpcionesBase = {
  /** false: solo el entorno de Supabase, sin migraciones (para aplicarlas una a una). */
  migraciones?: boolean;
  /** Carga supabase/seed.sql (por defecto sí, si hay migraciones). */
  semilla?: boolean;
  /** Carpeta raíz del repositorio (por defecto, este repositorio). */
  raiz?: string;
};

const RAIZ = fileURLToPath(new URL('../../../', import.meta.url));
const carpeta = (raiz: string) => `${raiz}/supabase/migrations`;

// unaccent no existe en PGlite: diccionario y función con el mismo nombre y firma. auth: lo mínimo de Supabase Auth
// que usan las políticas (auth.users, auth.uid(), auth.role()), leyendo los mismos ajustes que PostgREST.
const ENTORNO = `
  create role anon; create role authenticated; create role service_role;
  create schema extensions; grant usage on schema extensions to anon, authenticated, service_role;
  create text search dictionary extensions.unaccent (template = simple, accept = false);
  create function extensions.unaccent(regdictionary, text) returns text language sql immutable as
    $$ select translate($2, 'áéíóúÁÉÍÓÚñÑüÜ', 'aeiouAEIOUnNuU') $$;

  create schema auth; grant usage on schema auth to anon, authenticated, service_role;
  create table auth.users (
    id                 uuid primary key default gen_random_uuid(),
    email              text unique,
    raw_user_meta_data jsonb not null default '{}',
    created_at         timestamptz not null default now(),
    last_sign_in_at    timestamptz
  );
  create function auth.uid() returns uuid language sql stable as $$
    select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''),
                    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid
  $$;
  create function auth.role() returns text language sql stable as $$
    select coalesce(nullif(current_setting('request.jwt.claim.role', true), ''),
                    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role')
  $$;
`;

export function listaMigraciones(raiz = RAIZ): string[] {
  return readdirSync(carpeta(raiz)).filter(f => f.endsWith('.sql')).sort();
}

/** Aplica una migración por nombre de archivo (o por una parte del nombre, para volver a ejecutar una ya aplicada). */
export async function aplicarMigracion(base: Base, nombre: string, raiz = RAIZ): Promise<void> {
  const archivo = listaMigraciones(raiz).find(f => f === nombre || f.includes(nombre));
  if (!archivo) throw new Error(`No hay ninguna migración que se llame ${nombre}`);
  const sql = readFileSync(`${carpeta(raiz)}/${archivo}`, 'utf8')
    .replace(/create extension if not exists unaccent[^;]*;/i, '-- unaccent sustituido');
  await base.db.exec(sql);
}

export async function cargarSemilla(base: Base, raiz = RAIZ): Promise<void> {
  await base.db.exec(readFileSync(`${raiz}/supabase/seed.sql`, 'utf8'));
}

export async function crearBase(o: OpcionesBase = {}): Promise<Base> {
  const raiz = o.raiz ?? RAIZ;
  const db = new PGlite({ extensions: { pg_trgm } });
  await db.exec(ENTORNO);
  const q = async <T = Fila>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
  let activo = false;
  const base: Base = {
    db,
    q,
    uno: async <T = Fila>(sql: string, params: unknown[] = []) => (await q<T>(sql, params))[0],
    async como(quien, fn) {
      if (activo) throw new Error('como() no se anida: termina el anterior antes de cambiar de rol');
      activo = true;
      try {
        if (quien === 'anon') {
          await db.exec(`set role anon`);
        } else if (typeof quien === 'object') {
          await db.query(`select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claim.role', 'authenticated', false)`,
            [quien.usuario]);
          await db.exec(`set role authenticated`);
        }
        return await fn();
      } finally {
        await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claim.role', '', false)`);
        activo = false;
      }
    },
  };
  if (o.migraciones !== false) {
    for (const f of listaMigraciones(raiz)) await aplicarMigracion(base, f, raiz);
    if (o.semilla !== false) await cargarSemilla(base, raiz);
  }
  return base;
}

/** Crea un usuario de Supabase Auth simulado y devuelve su id. */
export async function crearUsuario(base: Base, email: string, metadatos: Fila = {}): Promise<string> {
  const fila = await base.uno<{ id: string }>(
    `insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id::text`, [email, JSON.stringify(metadatos)]);
  return fila!.id;
}
