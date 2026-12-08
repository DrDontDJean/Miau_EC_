'use client';

import { useState } from 'react';
import type { UsuarioAdmin } from '@/lib/admin-datos';
import { sinTildes } from '@/lib/panel';
import { CAMPO, Filtros } from '../piezas';
import { COLUMNAS, FilaUsuario } from './fila-usuario';

export function TablaUsuarios({ usuarios }: { usuarios: UsuarioAdmin[] }) {
  const [q, setQ] = useState('');
  const [filtro, setFiltro] = useState<'todas' | 'admin'>('todas');
  const admins = usuarios.filter(u => u.rol === 'admin').length;
  const lista = usuarios.filter(u => (filtro === 'todas' || u.rol === 'admin') && sinTildes(u.email).includes(sinTildes(q.trim())));
  return (
    <section className="rounded-2xl bg-superficie p-3 sm:p-5">
      <h2 className="sr-only">Usuarios</h2>
      <div className="flex flex-col gap-2 md:flex-row md:items-center">
        <input type="search" aria-label="Buscar por correo" placeholder="Buscar por correo" value={q} onChange={e => setQ(e.target.value)} className={`${CAMPO} md:max-w-72`} />
        <Filtros activo={filtro} elegir={setFiltro} opciones={[['todas', 'Todas', usuarios.length], ['admin', 'Administradores', admins]]} />
      </div>
      <div aria-hidden="true" className={`mt-4 hidden border-b border-borde px-2 pb-2 text-sm text-suave ${COLUMNAS}`}>
        <span>Correo</span><span>Alta</span><span>Último ingreso</span><span>Rol</span>
      </div>
      <ul className="mt-2 divide-y divide-borde md:mt-0">
        {lista.map(u => <FilaUsuario key={u.id} usuario={u} />)}
      </ul>
      {lista.length === 0 && <p className="py-6 text-center text-suave">Ningún correo coincide con «{q.trim()}».</p>}
      {/* admin.usuarios trae como mucho 100: decirlo evita creer que no existe una cuenta antigua. */}
      {usuarios.length === 100 && <p className="pt-3 text-sm text-suave">Se muestran las 100 cuentas más recientes.</p>}
      <p className="pt-3 text-sm text-suave">Nadie puede quitarse su propio rol de administrador, ni el sitio puede quedarse sin ninguno.</p>
    </section>
  );
}
