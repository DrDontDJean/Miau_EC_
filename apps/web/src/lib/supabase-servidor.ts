import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

/**
 * Cliente de Supabase para Server Components, Server Actions y Route Handlers: lee y escribe la sesión en
 * cookies httpOnly. Usa la clave publicable (igual que `lib/supabase.ts`): las escrituras pasan por funciones
 * `admin.*` que comprueban el rol, nunca por la clave `service_role`.
 */
export async function clienteServidor() {
  const almacen = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !clave) {
    throw new Error('Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (ver .env.example).');
  }
  return createServerClient(url, clave, {
    cookies: {
      getAll: () => almacen.getAll(),
      setAll: (cookiesParaFijar) => {
        try {
          for (const { name, value, options } of cookiesParaFijar) almacen.set(name, value, options);
        } catch {
          // Un Server Component no puede escribir cookies: el proxy renueva la sesión en cada visita a /cuenta, /admin o una ficha.
        }
      },
    },
  });
}
