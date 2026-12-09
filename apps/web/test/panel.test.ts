// Reglas que el panel aplica sobre los datos de admin.*: salud de cada tienda, tiempos y cambios en palabras.
import { describe, expect, it } from 'vitest';
import type { Corrida, Tienda } from '../src/lib/admin-datos';
import { cambiosEnPalabras, causaCorrida, duracion, fallanTiendas, hace, mismoDia, nombreRegla, ordenarPorSalud, saludTienda } from '../src/lib/panel';

const AHORA = '2026-12-12T18:00:00Z';
const atras = (horas: number) => new Date(Date.parse(AHORA) - horas * 3_600_000).toISOString();
const tienda = (x: Partial<Tienda> = {}): Tienda => ({
  id: 't', nombre: 'Tienda', estado: 'activa', motivo_estado: null, plataforma: 'vtex', origen: 'https://t.com',
  origen_api: null, url_sitemap: null, patron_producto: null, peticiones_por_segundo: 1, paginas_por_corrida: 10,
  ultima_corrida_ok: atras(3), ultima_lectura_ok: atras(3), ...x,
});
const corrida = (x: Partial<Corrida> = {}): Corrida => ({
  id: 1, estado: 'ok', iniciada_en: atras(3), terminada_en: atras(2), leidas: 100, validas: 100, en_cuarentena: 0,
  desactivadas: 0, falla_persistente: false, error: null, ...x,
});

describe('saludTienda', () => {
  it('leída hace poco y sin apartadas: bien', () => {
    expect(saludTienda(tienda(), [corrida()], AHORA)).toMatchObject({ grupo: 'bien', hace: 'hace 3 h', error: null });
  });
  it('la última falló: falla, con su error', () => {
    const s = saludTienda(tienda({ ultima_lectura_ok: atras(72) }), [corrida({ estado: 'fallida', error: 'HTTP 403' })], AHORA);
    expect(s).toMatchObject({ grupo: 'falla', error: 'HTTP 403', frase: 'La última lectura falló. La última buena fue hace 3 días.' });
  });
  it('sin permiso en la corrida también es falla', () => {
    expect(saludTienda(tienda(), [corrida({ estado: 'sin_permiso' })], AHORA).grupo).toBe('falla');
  });
  it('una corrida en curso no tapa el resultado de la anterior', () => {
    expect(saludTienda(tienda(), [corrida({ estado: 'en_curso' }), corrida({ estado: 'parcial' })], AHORA).grupo).toBe('revisar');
  });
  it('más de 48 h sin lectura buena o más del 20 % apartado: revisar', () => {
    expect(saludTienda(tienda({ ultima_lectura_ok: atras(49) }), [corrida()], AHORA).frase).toBe('Sin una lectura buena desde hace 2 días.');
    expect(saludTienda(tienda(), [corrida({ leidas: 100, en_cuarentena: 21 })], AHORA).frase).toBe('21 % de lo leído quedó apartado.');
    expect(saludTienda(tienda(), [corrida({ leidas: 100, en_cuarentena: 20 })], AHORA).grupo).toBe('bien');
  });
  it('activa que nunca se leyó: revisar', () => {
    expect(saludTienda(tienda({ ultima_lectura_ok: null }), [], AHORA)).toMatchObject({ grupo: 'revisar', hace: 'nunca' });
  });
  it('pausada y sin permiso no cuentan como problema', () => {
    const falla = [corrida({ estado: 'fallida', error: 'x' })];
    expect(saludTienda(tienda({ estado: 'pausada', motivo_estado: 'Cambió su catálogo.' }), falla, AHORA))
      .toMatchObject({ grupo: 'pausada', etiqueta: 'Pausada', frase: 'Cambió su catálogo.', error: null });
    expect(saludTienda(tienda({ estado: 'sin_permiso' }), falla, AHORA)).toMatchObject({ grupo: 'pausada', etiqueta: 'Sin permiso' });
  });
});

describe('orden y tiempos', () => {
  it('primero las que fallan, luego las que revisar, las que van bien y las pausadas; por nombre dentro', () => {
    const f = (nombre: string, grupo: 'falla' | 'revisar' | 'bien' | 'pausada') => ({ tienda: { nombre }, salud: { grupo } });
    expect(ordenarPorSalud([f('b', 'bien'), f('z', 'falla'), f('p', 'pausada'), f('a', 'bien'), f('r', 'revisar')]).map(x => x.tienda.nombre))
      .toEqual(['z', 'r', 'a', 'b', 'p']);
  });
  it('hace y duración', () => {
    expect(hace(atras(0.2), AHORA)).toBe('hace menos de 1 h');
    expect(hace(atras(47), AHORA)).toBe('hace 47 h');
    expect(hace(atras(216), AHORA)).toBe('hace 9 días');
    expect(duracion(atras(3), atras(2))).toBe('60 min');
    expect(duracion(atras(3), null)).toBe('—');
  });
});

describe('cambios en palabras', () => {
  it('pausar una tienda: estado y motivo, una sola vez', () => {
    expect(cambiosEnPalabras({ estado: 'activa', motivo_estado: null }, { estado: 'pausada', motivo_estado: 'Cambió', motivo: 'Cambió' }))
      .toEqual([{ campo: 'Estado', antes: 'Activa', despues: 'Pausada' }, { campo: 'Motivo', antes: null, despues: 'Cambió' }]);
  });
  it('solo muestra lo que cambió; lo vacío se lee «(vacío)»', () => {
    expect(cambiosEnPalabras({ nombre: 'A', paginas_por_corrida: 10, url_sitemap: null }, { nombre: 'A', paginas_por_corrida: 20, url_sitemap: 'https://a.com/s.xml' }))
      .toEqual([
        { campo: 'Páginas por lectura', antes: '10', despues: '20' },
        { campo: 'Sitemap', antes: '(vacío)', despues: 'https://a.com/s.xml' },
      ]);
  });
  it('ocultar un producto y cambiar un rol', () => {
    expect(cambiosEnPalabras({ oculto: false, motivo_oculto: null }, { oculto: true, motivo_oculto: 'Repetido' }))
      .toEqual([{ campo: 'Visibilidad', antes: 'Visible', despues: 'Oculto' }, { campo: 'Motivo', antes: null, despues: 'Repetido' }]);
    expect(cambiosEnPalabras({ rol: 'usuario' }, { rol: 'admin' })).toEqual([{ campo: 'Rol', antes: 'Usuario', despues: 'Administrador' }]);
  });
  it('reglas de calidad con nombre; una desconocida se muestra sin guiones bajos', () => {
    expect(nombreRegla('salto_precio')).toBe('Precio que cambió más del 70 %');
    expect(nombreRegla('regla_nueva')).toBe('Regla nueva');
  });
});

describe('causaCorrida', () => {
  it.each([
    ['HTTP 403 en https://tienda.ec/api', 'La tienda bloqueó la lectura (error 403).'],
    ['HTTP 500 en https://tienda.ec/api', 'La tienda respondió con un error (500).'],
    ['The operation was aborted due to timeout', 'La tienda no respondió a tiempo.'],
    ['fetch failed', 'No se pudo conectar con la tienda.'],
    ['se acabó el tiempo de la corrida tras 120 páginas', 'Se acabó el tiempo y quedó a medias.'],
    ['La tienda pide esperar 3600 s (HTTP 429): se detiene la lectura', 'La tienda pidió esperar y se detuvo la lectura.'],
    ['12 de 40 páginas de x no trajeron datos de producto: puede haber cambiado su formato', 'Puede que la tienda haya cambiado su página.'],
    ['30 de 40 páginas de x no respondieron', 'Varias páginas de la tienda no respondieron.'],
    ['El robots.txt de x prohíbe el sitemap /s.xml', 'Su robots.txt no permite leerla.'],
  ])('%s', (error, frase) => expect(causaCorrida(error)).toBe(frase));

  it('lo que no reconoce no lo adivina', () => {
    expect(causaCorrida('algo raro')).toBeNull();
    expect(causaCorrida(null)).toBeNull();
  });
});

describe('fallanTiendas', () => {
  const ahora = '2026-12-13T12:00:00Z';
  const tienda = (id: string, nombre: string) =>
    ({ id, nombre, estado: 'activa', motivo_estado: null, ultima_lectura_ok: '2026-12-13T10:00:00Z' }) as Tienda;
  const corrida = (tienda_id: string, estado: string) =>
    ({ tienda_id, id: 1, estado, iniciada_en: ahora, terminada_en: ahora, duracion_s: 1, leidas: 10, validas: 10, en_cuarentena: 0, error: null });

  it('deja solo las que fallan o hay que revisar, con las que fallan primero', () => {
    const lista = fallanTiendas([tienda('a', 'Ana'), tienda('b', 'Beto'), tienda('c', 'Caro')],
      [corrida('a', 'parcial'), corrida('b', 'fallida'), corrida('c', 'ok')], ahora);
    expect(lista.map(x => x.tienda.id)).toEqual(['b', 'a']);
  });
});

describe('mismoDia', () => {
  it('cuenta el día de Ecuador, no el de UTC', () => {
    expect(mismoDia('2026-12-13T03:00:00Z', '2026-12-12T20:00:00Z')).toBe(true);
    expect(mismoDia('2026-12-13T06:00:00Z', '2026-12-12T20:00:00Z')).toBe(false);
  });
});
