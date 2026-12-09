'use client';

import { useState } from 'react';
import type { UsuarioAdmin } from '@/lib/admin-datos';
import { sinTildes } from '@/lib/panel';
import { CABEZA, CAMPO, Filtros, SEGUNDO } from '../../piezas';
import { COLUMNAS, FilaUsuario } from './fila-usuario';

const PRIMERAS = 8;

export function TablaUsuarios({ usuarios }: { usuarios: UsuarioAdmin[] }) {
  const [q, setQ] = useState('');
  const [filtro, setFiltro] = useState<'todas' | 'admin'>('todas');
  const [todas, setTodas] = useState(false);
  const admins = usuarios.filter(u => u.rol === 'admin').length;
  const lista = usuarios.filter(u => (filtro === 'todas' || u.rol === 'admin') && sinTildes(u.email).includes(sinTildes(q.trim())));
  // Buscando se ve todo lo que coincide; sin buscar, las primeras y un botón para el resto.
  const visibles = todas || q.trim() ? lista : lista.slice(0, PRIMERAS);
  return (
    <section>
      <h2 className="sr-only">Lista de usuarios</h2>
      <Filtros activo={filtro} elegir={setFiltro} opciones={[['todas', 'Todos', usuarios.length], ['admin', 'Administradores', admins]]} />
      <input type="search" aria-label="Buscar por correo" placeholder="Buscar por correo" value={q} onChange={e => setQ(e.target.value)} className={`${CAMPO} mt-3 max-w-72`} />
      <div aria-hidden="true" className={`mt-4 hidden lg:grid lg:gap-3 ${CABEZA} ${COLUMNAS}`}>
        <span>Correo</span><span>Rol</span><span>Alta</span><span>Último ingreso</span><span />
      </div>
      <ul className="mt-2 lg:mt-0">
        {visibles.map(u => <FilaUsuario key={u.id} usuario={u} />)}
      </ul>
      {lista.length === 0 && <p className="py-6 text-center text-suave">Ningún correo coincide con «{q.trim()}».</p>}
      {visibles.length < lista.length && (
        <button type="button" onClick={() => setTodas(true)} className={`${SEGUNDO} mt-4`}>Ver {lista.length - visibles.length} más</button>
      )}
      {/* admin.usuarios trae como mucho 100: decirlo evita creer que no existe una cuenta antigua. */}
      {usuarios.length === 100 && <p className="pt-3 text-sm text-suave">Se muestran las 100 cuentas más recientes.</p>}
      <p className="pt-4 text-sm text-suave">Nadie puede quitarse su propio rol de administrador, ni el sitio puede quedarse sin ninguno.</p>
    </section>
  );
}
