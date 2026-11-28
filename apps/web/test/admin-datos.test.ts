// admin.*: cada función ya comprueba el rol por su cuenta (migración 3200). Esto solo prueba que armamos bien la
// llamada y que limpiamos el error: DAxxx se muestra tal cual, cualquier otro código se esconde.
import { describe, expect, it } from 'vitest';
import { crearAdministracion, type ClienteAdmin } from '../src/lib/admin-datos';

type Llamada = { fn: string; args?: Record<string, unknown> };
function clienteFalso(respuestas: Record<string, { data?: unknown; error?: { message: string; code?: string } }>) {
  const llamadas: Llamada[] = [];
  const cliente: ClienteAdmin = {
    rpc(fn, args) {
      llamadas.push({ fn, args });
      const r = respuestas[fn] ?? { data: undefined };
      return Promise.resolve({ data: r.data ?? null, error: r.error ?? null });
    },
  };
  return { cliente, llamadas };
}

describe('crearAdministracion', () => {
  it('resumen(): llama a resumen sin argumentos y devuelve los datos', async () => {
    const { cliente, llamadas } = clienteFalso({ resumen: { data: { usuarios: 3 } } });
    expect(await crearAdministracion(cliente).resumen()).toEqual({ usuarios: 3 });
    expect(llamadas).toEqual([{ fn: 'resumen', args: undefined }]);
  });

  it('actualizarTienda(): pasa los nombres de parámetro de la función SQL', async () => {
    const { cliente, llamadas } = clienteFalso({ actualizar_tienda: { data: null } });
    await crearAdministracion(cliente).actualizarTienda('pycca', 'Pycca', 0.5, 50);
    expect(llamadas).toEqual([{ fn: 'actualizar_tienda', args: { p_id: 'pycca', p_nombre: 'Pycca', p_peticiones_por_segundo: 0.5, p_paginas_por_corrida: 50 } }]);
  });

  it('cambiarRol(): pasa usuario y rol', async () => {
    const { cliente, llamadas } = clienteFalso({ cambiar_rol: { data: null } });
    await crearAdministracion(cliente).cambiarRol('u1', 'admin');
    expect(llamadas).toEqual([{ fn: 'cambiar_rol', args: { p_usuario: 'u1', p_rol: 'admin' } }]);
  });

  it('un error con código DA se muestra tal cual: ya está en español, sin texto de Postgres', async () => {
    const { cliente } = clienteFalso({ cambiar_estado_tienda: { error: { message: 'Escriba el motivo del cambio (entre 3 y 300 caracteres).', code: 'DA422' } } });
    await expect(crearAdministracion(cliente).cambiarEstadoTienda('pycca', 'pausada', 'x'))
      .rejects.toThrow('Escriba el motivo del cambio (entre 3 y 300 caracteres).');
  });

  it('un error sin código DA (fallo inesperado) se esconde detrás de un mensaje genérico', async () => {
    const { cliente } = clienteFalso({ resumen: { error: { message: 'permission denied for schema admin' } } });
    const e = await crearAdministracion(cliente).resumen().catch((x: Error) => x);
    expect((e as Error).message).toBe('No se pudo completar la acción. Intente de nuevo.');
    expect(((e as Error).cause as Error).message).toContain('permission denied');
  });
});
