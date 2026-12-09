/** El título y el contenido de una pestaña. El menú lo pone el layout del panel. */
export function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <h1 className="text-2xl font-extrabold tracking-tight">{titulo}</h1>
      {children}
    </div>
  );
}

/** Del alto de una pantalla: así nada salta al llegar los datos. */
export function PanelCargando() {
  return <div role="status" aria-label="Cargando" className="esqueleto h-[80vh]" />;
}
