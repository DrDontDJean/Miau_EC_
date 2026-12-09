import { exigirSesion } from '@/lib/cuenta';
import { misDeseos } from '@/lib/deseos';
import { clienteServidor } from '@/lib/supabase-servidor';

/** «Descargar mis datos»: lo que la cuenta guarda, tal como lo dice /privacidad. Solo para su dueño. */
export async function GET() {
  const usuario = await exigirSesion('/cuenta');
  const lista = await misDeseos(await clienteServidor());
  const datos = {
    correo: usuario.correo,
    nombre: usuario.nombre ?? null,
    cuentaCreada: usuario.creada ?? null,
    ultimoIngreso: usuario.ultimoIngreso ?? null,
    listaDeDeseos: lista.map(d => ({ producto: d.titulo, marca: d.marca, precioAlGuardar: d.precioAlGuardar, guardadoEn: d.guardadoEn })),
  };
  return new Response(JSON.stringify(datos, null, 2), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'content-disposition': 'attachment; filename="mis-datos-decideaqui.json"',
      'cache-control': 'private, no-store',
    },
  });
}
