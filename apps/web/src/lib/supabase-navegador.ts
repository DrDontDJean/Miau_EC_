import { createBrowserClient } from '@supabase/ssr';

/** Cliente de Supabase para Client Components: misma clave publicable, sesión en cookies no-httpOnly del navegador. */
export function clienteNavegador() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !clave) {
    throw new Error('Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (ver .env.example).');
  }
  return createBrowserClient(url, clave);
}
