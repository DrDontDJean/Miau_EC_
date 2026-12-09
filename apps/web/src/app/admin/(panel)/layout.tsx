import { unstable_rethrow } from 'next/navigation';
import { Suspense } from 'react';
import { sesionAdminActual } from '@/lib/admin-sesion';
import { fallanTiendas, mismoDia } from '@/lib/panel';
import { registroPanel, resumenPanel, tiendasPanel } from '../datos-panel';
import { Marco, type EstadoPanel } from '../marco';

async function estadoPanel(): Promise<EstadoPanel | undefined> {
  // Sin rol no se pide nada: la página redirige por su cuenta.
  const sesion = await sesionAdminActual();
  if (!sesion) return undefined;
  const [resumen, tiendas, cambios] = await Promise.all([resumenPanel(), tiendasPanel(), registroPanel()]);
  return {
    correo: sesion.correo,
    fallan: fallanTiendas(tiendas, resumen.ultimas_corridas, resumen.generado_en).length,
    tiendas: tiendas.length,
    usuarios: resumen.usuarios,
    cambiosHoy: cambios.filter(c => mismoDia(c.cuando, resumen.generado_en)).length,
  };
}

async function MarcoConEstado() {
  // Las cifras del menú son un extra: si no llegan, el panel se sigue pudiendo usar.
  const estado = await estadoPanel().catch((e: unknown) => {
    // Los avisos internos de Next (sesión durante el prerender) no son fallos: siguen su camino.
    unstable_rethrow(e);
    console.error('menú del panel', e);
    return undefined;
  });
  return <Marco estado={estado} />;
}

export default function LayoutPanel({ children }: { children: React.ReactNode }) {
  return (
    <div data-panel>
      <Suspense fallback={<Marco />}><MarcoConEstado /></Suspense>
      <div className="px-4 pt-5 pb-24 md:ml-58 md:px-10 md:pt-7 md:pb-16">
        <div className="max-w-5xl">{children}</div>
      </div>
    </div>
  );
}
