import { describe, expect, it } from 'vitest';
import type { Tienda } from '../src/lib/admin-datos';
import { fichaTienda } from '../src/lib/ficha-tienda';

const tienda = (cambios: Partial<Tienda>): Tienda => ({
  id: 'kywi', nombre: 'Kywi', estado: 'activa', motivo_estado: null, plataforma: 'vtex', origen: 'https://www.kywi.com.ec',
  origen_api: null, url_sitemap: null, patron_producto: null, peticiones_por_segundo: 1, paginas_por_corrida: 2500,
  ultima_corrida_ok: null, ultima_lectura_ok: null, ...cambios,
});

describe('fichaTienda', () => {
  it('arma el ejemplo con el origen de la tienda y su sector', () => {
    const f = fichaTienda(tienda({}));
    expect(f.sector).toBe('Ferretería');
    expect(f.ejemplo).toBe('https://www.kywi.com.ec/api/catalog_system/pub/products/search?_from=0&_to=49');
  });

  it('usa el host de la API cuando es distinto del de la tienda', () => {
    const f = fichaTienda(tienda({ id: 'frecuento', plataforma: 'frecuento', origen: 'https://www.frecuento.com', origen_api: 'https://app.frecuento.com' }));
    expect(f.ejemplo).toBe('https://app.frecuento.com/products/?limit=500&page=1');
  });

  it('una tienda o plataforma nueva no rompe la ficha', () => {
    const f = fichaTienda(tienda({ id: 'nueva', plataforma: 'otra' }));
    expect(f).toMatchObject({ sector: 'Sin clasificar', fuente: 'otra', ejemplo: null });
  });
});
