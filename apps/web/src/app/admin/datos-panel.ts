// Lecturas que comparten el menú del panel y la pestaña abierta: `cache` las pide una sola vez por petición.
import { cache } from 'react';
import { clienteAdministracion } from '@/lib/admin-sesion';

export const resumenPanel = cache(async () => (await clienteAdministracion()).resumen());
export const tiendasPanel = cache(async () => (await clienteAdministracion()).tiendas());
export const registroPanel = cache(async () => (await clienteAdministracion()).registro());
