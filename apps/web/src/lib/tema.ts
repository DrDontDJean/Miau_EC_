// Apariencia elegida en este navegador. Sin elección, manda el ajuste del teléfono o la computadora.

export type Tema = 'auto' | 'claro' | 'oscuro';

const CLAVE = 'tema';

export function leerTema(): Tema {
  try {
    const valor = localStorage.getItem(CLAVE);
    return valor === 'claro' || valor === 'oscuro' ? valor : 'auto';
  } catch { return 'auto'; }
}

export function aplicarTema(tema: Tema): void {
  if (tema === 'auto') delete document.documentElement.dataset.tema;
  else document.documentElement.dataset.tema = tema;
  try {
    if (tema === 'auto') localStorage.removeItem(CLAVE);
    else localStorage.setItem(CLAVE, tema);
  } catch { /* Sin almacenamiento (modo privado): vale hasta recargar. */ }
}

/** Va en el <head>: pone el tema elegido antes de pintar, para que no parpadee. */
export const GUION_TEMA = `try{var t=localStorage.getItem('${CLAVE}');if(t==='claro'||t==='oscuro')document.documentElement.dataset.tema=t}catch(e){}`;
