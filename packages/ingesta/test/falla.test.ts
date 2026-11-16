import { describe, expect, it } from 'vitest';
import { crearHttp } from '../src/http.ts';
import { FallaPersistente, errorHttp, esFallaPersistente } from '../src/falla.ts';
import { fetchFalso, sinEspera } from './apoyo.ts';

describe('falla persistente', () => {
  it('un 401 o un 403 es un bloqueo de la tienda: no se arregla al reintentar', () => {
    for (const status of [401, 403]) {
      const e = errorHttp(status, `HTTP ${status} en https://t.ec/x`);
      expect(e).toBeInstanceOf(FallaPersistente);
      expect(e).toMatchObject({ tipo: 'bloqueo', message: `HTTP ${status} en https://t.ec/x` });
    }
  });

  it('un 404 o un 503 no es persistente', () => {
    expect(esFallaPersistente(errorHttp(404, 'HTTP 404'))).toBe(false);
    expect(esFallaPersistente(errorHttp(503, 'HTTP 503'))).toBe(false);
    expect(esFallaPersistente(new Error('cualquier cosa'))).toBe(false);
  });

  it('el cliente HTTP lanza un bloqueo cuando la API responde 403', async () => {
    const { fetch } = fetchFalso(() => ({ status: 403, texto: 'Forbidden' }));
    const http = crearHttp({ fetch, esperar: sinEspera.esperar, peticionesPorSegundo: 1000 });
    await expect(http.json('https://t.ec/api')).rejects.toMatchObject({ tipo: 'bloqueo', message: 'HTTP 403 en https://t.ec/api' });
  });

  it('una respuesta con forma inesperada es un cambio de formato', () => {
    const e = new FallaPersistente('formato', 'Forma inesperada en VTEX (x): falta items');
    expect(esFallaPersistente(e)).toBe(true);
    expect(e.tipo).toBe('formato');
  });
});
