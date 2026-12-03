// Ficha técnica de cada tienda para /admin/tiendas: cómo la lee hoy la ingesta (packages/ingesta/src/fuentes).
// Si cambia una fuente, se actualiza aquí. Los datos que cambian solos (estado, corridas, ofertas) salen de la base.
import type { Tienda } from './admin-datos';

const SECTOR: Record<string, string> = {
  artefacta: 'Electrodomésticos', boyaca: 'Hogar', colineal: 'Muebles', comandato: 'Electrodomésticos',
  computron: 'Tecnología', coral: 'General', crecos: 'Electrodomésticos', deprati: 'Moda y hogar',
  ekustore: 'Tecnología', elbarbaro: 'General', frecuento: 'General', fybeca: 'Farmacia', japon: 'Electrodomésticos',
  kywi: 'Ferretería', laganga: 'Electrodomésticos', marcimex: 'Electrodomésticos', newstore: 'Tecnología',
  novicompu: 'Tecnología', pintulac: 'Ferretería', pycca: 'Hogar', randall: 'Tecnología', smarthome: 'Tecnología',
  steren: 'Electrónica', sukasa: 'Hogar', superpaco: 'Papelería', tia: 'Supermercado', tventas: 'Hogar',
};

type Fuente = {
  nombre: string; recorrido: string; limite: string; documentacion: string | null;
  ejemplo: (t: Tienda) => string | null;
};

const api = (t: Tienda) => t.origen_api ?? t.origen;

const FUENTES: Record<string, Fuente> = {
  vtex: {
    nombre: 'API de catálogo VTEX',
    recorrido: 'Por categorías, en bloques de 50 productos (_from / _to).',
    limite: 'VTEX no pasa de 2500 por búsqueda; una categoría muy grande puede quedar incompleta (corrida «parcial»).',
    documentacion: 'https://developers.vtex.com/docs/api-reference/search-api',
    ejemplo: t => `${t.origen}/api/catalog_system/pub/products/search?_from=0&_to=49`,
  },
  woocommerce: {
    nombre: 'API de tienda WooCommerce',
    recorrido: 'Páginas de 100 productos (page / per_page).',
    limite: 'El precio llega sin decimales aplicados; se convierte según la moneda declarada.',
    documentacion: 'https://developer.woocommerce.com/docs/apis/store-api/resources-endpoints/products/',
    ejemplo: t => `${t.origen}/wp-json/wc/store/v1/products?page=1&per_page=100`,
  },
  shopify: {
    nombre: 'Listado público de Shopify (products.json)',
    recorrido: 'Páginas de 250 productos hasta una página vacía; una oferta por variante.',
    limite: 'No trae código de barras ni total. La moneda se comprueba en /meta.json.',
    documentacion: 'https://shopify.dev/docs/api/ajax/reference/product',
    ejemplo: t => `${t.origen}/products.json?limit=250&page=1`,
  },
  magento: {
    nombre: 'GraphQL de Magento',
    recorrido: 'Páginas de 100 productos (currentPage / pageSize), pedidas por GET.',
    limite: 'Algunas tiendas responden 403 a los servidores de la ingesta.',
    documentacion: 'https://developer.adobe.com/commerce/webapi/graphql/schema/products/queries/products/',
    ejemplo: t => `${t.origen}/graphql?query={products(search:"",pageSize:1){total_count}}`,
  },
  frecuento: {
    nombre: 'API REST propia de Frecuento',
    recorrido: 'Páginas de 500 productos (page / limit).',
    limite: 'No trae moneda (se asume USD) ni variantes: una oferta por producto.',
    documentacion: null,
    ejemplo: t => `${api(t)}/products/?limit=500&page=1`,
  },
  sitemap: {
    nombre: 'Sitemap y datos estructurados de cada ficha',
    recorrido: 'Se leen las URLs del sitemap y el JSON-LD u Open Graph de cada página de producto, con un tope por corrida.',
    limite: 'Con catálogos grandes cada precio puede tener varios días.',
    documentacion: null,
    ejemplo: t => t.url_sitemap ?? `${t.origen}/sitemap.xml`,
  },
  feed: {
    nombre: 'Archivo de precios enviado por la tienda',
    recorrido: 'Se descarga el archivo completo que publica la tienda.',
    limite: 'Depende de que la tienda lo mantenga al día.',
    documentacion: null,
    ejemplo: () => null,
  },
};

export function fichaTienda(t: Tienda) {
  const fuente = FUENTES[t.plataforma];
  return {
    sector: SECTOR[t.id] ?? 'Sin clasificar',
    fuente: fuente?.nombre ?? t.plataforma,
    recorrido: fuente?.recorrido ?? null,
    limite: fuente?.limite ?? null,
    documentacion: fuente?.documentacion ?? null,
    ejemplo: fuente?.ejemplo(t) ?? null,
  };
}
