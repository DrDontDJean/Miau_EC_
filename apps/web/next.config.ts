import type { NextConfig } from 'next';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

// En local, las claves viven en el .env de la raíz del monorepo (lo escribe el wizard).
// En Vercel no existe ese archivo: las variables vienen del panel del proyecto.
const envRaiz = resolve(process.cwd(), '../../.env');
if (existsSync(envRaiz)) process.loadEnvFile(envRaiz);

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Catálogo: los precios cambian como mucho una vez al día. Se revalida cada minuto, pero la entrada dura una semana:
  // con el perfil 'minutes' (expira a la hora) una página sin visitas volvía en Vercel a la versión del build.
  cacheLife: {
    catalogo: { stale: 300, revalidate: 60, expire: 7 * 24 * 60 * 60 },
  },
  partialPrefetching: true,
  // «Fuentes» se juntó con «Tiendas» en el panel: los marcadores viejos siguen sirviendo.
  redirects: async () => [{ source: '/admin/fuentes', destination: '/admin/tiendas', permanent: false }],
  turbopack: {
    rules: {
      '*.css': { loaders: ['@tailwindcss/turbopack'], as: '*.css' },
    },
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '*.vteximg.com.br' },
      { protocol: 'https', hostname: '*.vtexassets.com' },
      { protocol: 'https', hostname: 'www.computron.com.ec' },
    ],
  },
};

export default nextConfig;
