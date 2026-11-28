// Panel de administración: única puerta de la web hacia el esquema admin. Cada función de admin.* ya comprueba el
// rol por su cuenta (admin._exigir_admin, migración 3200): esto solo arma las llamadas y limpia los errores.
// Sin 'use cache': el panel siempre lee datos al día (regla del proyecto, sección 2.2 del prompt de cuentas).

/** Lo mínimo de supabase-js que necesitamos, ya en el esquema admin; permite un cliente simulado en pruebas. */
export type ClienteAdmin = {
  rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>;
};

/** Las funciones admin.* usan códigos DAxxx para errores que el administrador debe ver tal cual (ya en español,
 *  sin texto de Postgres). Cualquier otro código es un fallo inesperado: se esconde el detalle. */
function errorAdmin(error: { message: string; code?: string }): Error {
  if (error.code?.startsWith('DA')) return new Error(error.message);
  console.error('Fallo inesperado de admin.*:', error.message);
  return new Error('No se pudo completar la acción. Intente de nuevo.', { cause: new Error(error.message) });
}

async function llamar<T>(cliente: ClienteAdmin, fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await cliente.rpc(fn, args);
  if (error) throw errorAdmin(error);
  return data as T;
}

export type FilaResumenTienda = { tienda_id: string; nombre: string; estado: string; ofertas: number; productos: number };
export type FilaSalidaDia = { fecha: string; tienda_id: string; salidas: number };
export type FilaBusquedaDia = { fecha: string; busquedas: number };
export type FilaCompetitividad = { tienda_id: string; [k: string]: unknown };
export type FilaUltimaCorrida = {
  tienda_id: string; id: number; estado: string; iniciada_en: string; terminada_en: string | null;
  duracion_s: number | null; leidas: number; validas: number; en_cuarentena: number; error: string | null;
};
export type FilaIncidencia = { regla_id: string; n: number };
export type Resumen = {
  generado_en: string; usuarios: number; por_tienda: FilaResumenTienda[]; salidas_por_dia: FilaSalidaDia[];
  busquedas_por_dia: FilaBusquedaDia[]; competitividad: FilaCompetitividad[]; ultimas_corridas: FilaUltimaCorrida[];
  incidencias: FilaIncidencia[];
};

export type Tienda = {
  id: string; nombre: string; estado: string; motivo_estado: string | null; plataforma: string; origen: string;
  origen_api: string | null; url_sitemap: string | null; patron_producto: string | null;
  peticiones_por_segundo: number; paginas_por_corrida: number;
  ultima_corrida_ok: string | null; ultima_lectura_ok: string | null;
};

export type Corrida = {
  id: number; estado: string; iniciada_en: string; terminada_en: string | null; leidas: number; validas: number;
  en_cuarentena: number; desactivadas: number; falla_persistente: boolean; error: string | null;
};

export type ProductoAdmin = {
  id: string; titulo: string; imagen_url: string | null; categoria: string | null; categoria_manual: boolean;
  num_tiendas: number; precio_desde: number | null; oculto: boolean; motivo_oculto: string | null;
  ofertas: { id: number; tienda_id: string; titulo: string; url: string; precio: number; disponible: boolean; visto_ultima_vez: string }[];
};

export type UsuarioAdmin = { id: string; email: string; creado_en: string; rol: string; ultimo_ingreso: string | null };

export type FilaRegistro = {
  id: number; cuando: string; quien: string | null; email: string | null; objeto: string; objeto_id: string;
  antes: unknown; despues: unknown;
};

export function crearAdministracion(cliente: ClienteAdmin) {
  return {
    resumen: () => llamar<Resumen>(cliente, 'resumen'),
    tiendas: () => llamar<Tienda[]>(cliente, 'tiendas'),
    corridas: (tienda: string, limite = 14) => llamar<Corrida[]>(cliente, 'corridas', { p_tienda: tienda, p_limite: limite }),
    buscarProductos: (texto: string, limite = 20) => llamar<ProductoAdmin[]>(cliente, 'buscar_productos', { p_texto: texto, p_limite: limite }),
    usuarios: (limite = 100, desde = 0) => llamar<UsuarioAdmin[]>(cliente, 'usuarios', { p_limite: limite, p_desde: desde }),
    registro: (limite = 100, antes: number | null = null) => llamar<FilaRegistro[]>(cliente, 'registro', { p_limite: limite, p_antes: antes }),

    actualizarTienda: (id: string, nombre: string, peticionesPorSegundo: number, paginasPorCorrida: number) =>
      llamar<void>(cliente, 'actualizar_tienda', {
        p_id: id, p_nombre: nombre, p_peticiones_por_segundo: peticionesPorSegundo, p_paginas_por_corrida: paginasPorCorrida,
      }),
    cambiarEstadoTienda: (id: string, estado: 'activa' | 'pausada', motivo: string) =>
      llamar<void>(cliente, 'cambiar_estado_tienda', { p_id: id, p_estado: estado, p_motivo: motivo }),
    actualizarFuente: (id: string, origenApi: string, urlSitemap: string, patronProducto: string) =>
      llamar<void>(cliente, 'actualizar_fuente', { p_id: id, p_origen_api: origenApi, p_url_sitemap: urlSitemap, p_patron_producto: patronProducto }),
    corregirProducto: (id: string, titulo: string, imagenUrl: string, categoria: string) =>
      llamar<void>(cliente, 'corregir_producto', { p_id: id, p_titulo: titulo, p_imagen_url: imagenUrl, p_categoria: categoria }),
    ocultarProducto: (id: string, oculto: boolean, motivo: string) =>
      llamar<void>(cliente, 'ocultar_producto', { p_id: id, p_oculto: oculto, p_motivo: motivo }),
    cambiarRol: (usuario: string, rol: 'usuario' | 'admin') =>
      llamar<void>(cliente, 'cambiar_rol', { p_usuario: usuario, p_rol: rol }),
  };
}
