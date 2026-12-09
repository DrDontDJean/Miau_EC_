import { beforeEach, describe, expect, it, vi } from 'vitest';

const refresh = vi.fn();
const auth = {
  signUp: vi.fn(),
  signInWithPassword: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
  getUser: vi.fn(),
};
vi.mock('@/lib/supabase-servidor', () => ({ clienteServidor: async () => ({ auth }) }));
vi.mock('next/headers', () => ({ headers: async () => new Headers({ host: 'sitio.test' }) }));
vi.mock('next/cache', () => ({ refresh: () => refresh() }));
vi.mock('next/navigation', () => ({
  redirect: (destino: string) => {
    throw new Error(`REDIRECT:${destino}`);
  },
}));

const { registrarse, establecerNuevaClave, cambiarClave, cambiarNombre, cambiarCorreo, cerrarSesion, cerrarOtrasSesiones } =
  await import('../src/app/cuenta/acciones');

const formulario = (campos: Record<string, string>) => {
  const datos = new FormData();
  for (const [k, v] of Object.entries(campos)) datos.set(k, v);
  return datos;
};
const CLAVE = 'una-clave-larga';
const registro = { nombre: 'Ana Torres', correo: 'Ana@Ejemplo.ec', clave: CLAVE, confirmacion: CLAVE, acepta_privacidad: 'on' };

beforeEach(() => {
  vi.clearAllMocks();
  auth.signUp.mockResolvedValue({ error: null });
  auth.signInWithPassword.mockResolvedValue({ error: null });
  auth.updateUser.mockResolvedValue({ error: null });
  auth.signOut.mockResolvedValue({ error: null });
  auth.getUser.mockResolvedValue({ data: { user: { id: 'u1', email: 'ana@ejemplo.ec' } } });
});

describe('crear cuenta', () => {
  it('guarda el nombre junto con el correo y la contraseña', async () => {
    const estado = await registrarse({}, formulario({ ...registro, nombre: '  Ana   Torres ' }));
    expect(estado.error).toBeUndefined();
    expect(auth.signUp).toHaveBeenCalledWith(expect.objectContaining({
      email: 'ana@ejemplo.ec',
      password: CLAVE,
      options: expect.objectContaining({ data: { nombre: 'Ana Torres' } }),
    }));
  });

  it('no crea la cuenta si las contraseñas no coinciden', async () => {
    const estado = await registrarse({}, formulario({ ...registro, confirmacion: `${CLAVE}x` }));
    expect(estado.error).toBe('Las dos contraseñas no coinciden.');
    expect(auth.signUp).not.toHaveBeenCalled();
  });

  it.each(['', ' a ', 'x'.repeat(61)])('rechaza el nombre «%s»', async nombre => {
    const estado = await registrarse({}, formulario({ ...registro, nombre }));
    expect(estado.error).toBe('Escriba su nombre (de 2 a 60 caracteres).');
    expect(auth.signUp).not.toHaveBeenCalled();
  });
});

describe('contraseña nueva desde el enlace del correo', () => {
  it('exige que las dos coincidan', async () => {
    const estado = await establecerNuevaClave({}, formulario({ clave: CLAVE, confirmacion: 'otra-distinta-1' }));
    expect(estado.error).toBe('Las dos contraseñas no coinciden.');
    expect(auth.updateUser).not.toHaveBeenCalled();
  });
});

describe('cambiar la contraseña desde la cuenta', () => {
  const cambio = { actual: 'la-de-ahora-123', clave: CLAVE, confirmacion: CLAVE };

  it('comprueba la actual antes de cambiarla', async () => {
    const estado = await cambiarClave({}, formulario(cambio));
    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: 'ana@ejemplo.ec', password: 'la-de-ahora-123' });
    expect(auth.updateUser).toHaveBeenCalledWith({ password: CLAVE });
    expect(estado.mensaje).toBe('Contraseña actualizada.');
  });

  it('dice qué pasa si la nueva es la misma de antes', async () => {
    auth.updateUser.mockResolvedValue({ error: { code: 'same_password' } });
    expect((await cambiarClave({}, formulario(cambio))).error).toBe('La contraseña nueva tiene que ser distinta de la actual.');
  });

  it('no la cambia si la actual está mal', async () => {
    auth.signInWithPassword.mockResolvedValue({ error: { code: 'invalid_credentials' } });
    const estado = await cambiarClave({}, formulario(cambio));
    expect(estado.error).toBe('La contraseña actual no es correcta.');
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it('no la cambia si las nuevas no coinciden', async () => {
    const estado = await cambiarClave({}, formulario({ ...cambio, confirmacion: 'otra-distinta-1' }));
    expect(estado.error).toBe('Las dos contraseñas no coinciden.');
    expect(auth.updateUser).not.toHaveBeenCalled();
  });
});

describe('datos de la cuenta', () => {
  it('cambia el nombre', async () => {
    const estado = await cambiarNombre({}, formulario({ nombre: 'Ana Lucía' }));
    expect(auth.updateUser).toHaveBeenCalledWith({ data: { nombre: 'Ana Lucía' } });
    expect(estado.mensaje).toBe('Nombre guardado.');
    expect(refresh).toHaveBeenCalled();
  });

  it('pide confirmar el correo nuevo por enlace', async () => {
    const estado = await cambiarCorreo({}, formulario({ correo: ' Nueva@Ejemplo.ec ' }));
    expect(auth.updateUser).toHaveBeenCalledWith(
      { email: 'nueva@ejemplo.ec' },
      { emailRedirectTo: 'https://sitio.test/auth/confirm?next=/cuenta' },
    );
    expect(estado.mensaje).toContain('Revise su correo actual y el nuevo');
  });

  it('no revela si el correo nuevo ya tiene cuenta', async () => {
    auth.updateUser.mockResolvedValue({ error: { code: 'email_exists' } });
    const estado = await cambiarCorreo({}, formulario({ correo: 'otra@ejemplo.ec' }));
    expect(estado.error).toBeUndefined();
    expect(estado.mensaje).toContain('Revise su correo actual y el nuevo');
  });

  it('no envía nada si el correo es el mismo o no es un correo', async () => {
    expect((await cambiarCorreo({}, formulario({ correo: 'ANA@ejemplo.ec' }))).error).toBe('Ese ya es su correo.');
    expect((await cambiarCorreo({}, formulario({ correo: 'ana' }))).error).toBe('Escriba un correo válido.');
    expect(auth.updateUser).not.toHaveBeenCalled();
  });
});

describe('sesiones', () => {
  it('«Cerrar sesión» cierra solo este dispositivo', async () => {
    await expect(cerrarSesion()).rejects.toThrow('REDIRECT:/');
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('cierra la sesión en los demás dispositivos sin salir de este', async () => {
    const estado = await cerrarOtrasSesiones({});
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'others' });
    expect(estado.mensaje).toBe('Cerramos su sesión en los demás dispositivos.');
  });
});
