import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Avatar } from '@/components/cuenta-piezas';
import { exigirSesion } from '@/lib/cuenta';
import { primerNombre } from '@/lib/datos-cuenta';
import { misDeseos } from '@/lib/deseos';
import { fechaLarga, leido } from '@/lib/fechas';
import { clienteServidor } from '@/lib/supabase-servidor';
import { cerrarSesion } from './acciones';
import { FilaApariencia } from './apariencia';
import { Cuerpo, FILA, FilaDato, FilaDesplegable, FilaEnlace, Flecha } from './filas';
import { BotonBorrarCuenta, FilaOtrosDispositivos, FormularioCambiarClave, FormularioCorreo, FormularioNombre } from './formulario';
import { PestanasCuenta } from './pestanas-cuenta';

export const metadata: Metadata = { title: 'Mi cuenta' };

const BLOQUE = 'divide-y divide-borde overflow-hidden rounded-2xl bg-superficie';
const AVISOS: Record<string, string> = {
  'correo-falta-otro': 'Anotado. Falta confirmar en el otro correo para que el cambio quede hecho.',
};

async function productosGuardados(): Promise<string> {
  try {
    const n = (await misDeseos(await clienteServidor())).length;
    return n === 0 ? 'Todavía no hay productos' : n === 1 ? '1 producto' : `${n} productos`;
  } catch {
    return 'Ver los productos guardados';
  }
}

async function Contenido({ searchParams }: { searchParams: PageProps<'/cuenta'>['searchParams'] }) {
  const usuario = await exigirSesion('/cuenta');
  const { aviso } = await searchParams;
  return (
    <>
      <PestanasCuenta />
      <header id="inicio" className="flex flex-col items-center gap-2 py-2 text-center wrap-anywhere">
        <Avatar nombre={usuario.nombre} correo={usuario.correo} className="size-20 text-3xl" />
        <h1 className="text-2xl font-extrabold tracking-tight">{usuario.nombre ? `Hola, ${primerNombre(usuario.nombre)}` : 'Hola'}</h1>
        {/* Si no cabe, que corte antes de la arroba y no a media palabra. */}
        <p className="max-w-full text-suave">{usuario.correo.split('@')[0]}<wbr />@{usuario.correo.split('@')[1]}</p>
      </header>
      {typeof aviso === 'string' && Object.hasOwn(AVISOS, aviso) && (
        <p role="alert" className="rounded-lg bg-resalte p-4 text-sm font-semibold">{AVISOS[aviso]}</p>
      )}

      <section id="datos" aria-labelledby="titulo-datos" className="flex flex-col gap-2">
        <h2 id="titulo-datos" className="px-2 font-bold">Sus datos</h2>
        <div className={BLOQUE}>
          <FilaDesplegable titulo="Nombre" detalle={usuario.nombre ?? 'Agregar su nombre'} icono="persona">
            <FormularioNombre nombre={usuario.nombre} />
          </FilaDesplegable>
          <FilaDesplegable titulo="Correo" detalle={usuario.correo} icono="correo">
            <FormularioCorreo />
          </FilaDesplegable>
          <FilaEnlace href="/cuenta/lista" titulo="Mi lista de deseos" detalle={await productosGuardados()} icono="corazon" />
          {usuario.creada && <FilaDato titulo="Cuenta creada" detalle={fechaLarga(usuario.creada)} icono="calendario" />}
        </div>
      </section>

      <section id="seguridad" aria-labelledby="titulo-seguridad" className="overflow-hidden rounded-2xl bg-superficie pb-2">
        <h2 id="titulo-seguridad" className="px-4 pt-5 pb-2 text-lg font-bold sm:px-6">Seguridad</h2>
        <div className="divide-y divide-borde">
          <FilaDesplegable titulo="Contraseña" detalle="••••••••••">
            <FormularioCambiarClave correo={usuario.correo} />
          </FilaDesplegable>
          {usuario.ultimoIngreso && <FilaDato titulo="Último ingreso" detalle={leido(usuario.ultimoIngreso)} />}
          <FilaOtrosDispositivos />
        </div>
      </section>

      <section id="privacidad" aria-labelledby="titulo-privacidad" className="flex flex-col gap-2">
        <h2 id="titulo-privacidad" className="px-2 font-bold">Privacidad y apariencia</h2>
        <div className={BLOQUE}>
          <FilaApariencia />
          {/* Descarga un archivo: enlace normal, para que Next no lo pida de antemano. */}
          <a href="/cuenta/mis-datos" download className={`${FILA} hover:bg-seccion focus-visible:-outline-offset-2`}>
            <Cuerpo titulo="Descargar mis datos" detalle="Su correo, sus fechas y su lista" icono="bajar" />
            <Flecha />
          </a>
          <FilaEnlace href="/privacidad" titulo="Privacidad" detalle="Qué guardamos y para qué" icono="escudo" />
        </div>
      </section>

      <form action={cerrarSesion} className={BLOQUE}>
        <button type="submit" className={`${FILA} cursor-pointer hover:bg-seccion focus-visible:-outline-offset-2`}>
          <Cuerpo titulo="Cerrar sesión" icono="salir" />
          <Flecha />
        </button>
      </form>
      <BotonBorrarCuenta />
    </>
  );
}

export default function Cuenta(props: PageProps<'/cuenta'>) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5">
      <Suspense fallback={<p role="status" className="min-h-96 text-center text-suave">Cargando su cuenta…</p>}>
        <Contenido searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}
