import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

/**
 * Renueva la cookie de sesión de Supabase Auth antes de que la pida un Server Component. Corre en las páginas (no en
 * archivos, /api ni /ir): desde la lista de deseos, también la portada, la búsqueda y las fichas leen la sesión. Sin
 * cookie de sesión no hace ninguna petición a Supabase.
 */
export async function proxy(request: NextRequest) {
  const respuesta = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !clave) return respuesta;

  const supabase = createServerClient(url, clave, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesParaFijar) => {
        for (const { name, value } of cookiesParaFijar) request.cookies.set(name, value);
        for (const { name, value, options } of cookiesParaFijar) respuesta.cookies.set(name, value, options);
      },
    },
  });

  // No usar getSession() aquí: getUser() revalida el token contra el servidor de Supabase.
  await supabase.auth.getUser();
  return respuesta;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|api/|ir/|.*\\.(?:png|jpg|jpeg|svg|webp|ico|txt|xml)$).*)'],
};
