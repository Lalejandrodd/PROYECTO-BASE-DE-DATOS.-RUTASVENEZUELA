// Shell compartido de Mi Panel con sidebar verde bosque (diseno-ui-mockups.jpg) | Autor: Andrés E. Gil B. (Equipo 9)
import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import '../../styles/views.css';
import '../../styles/andres-modules.css';

export default function PanelShell({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const iniciales = (user?.nombre ?? 'RV')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  const puedeValidar =
    user?.rol === 'guia' ||
    user?.rol === 'comercio_aliado' ||
    user?.rol === 'administrador';

  const enlaces = [
    { to: '/panel', icon: 'dashboard', label: 'Mi panel' },
    { to: '/pasaporte', icon: 'explore', label: 'Mi pasaporte' },
    { to: '/credenciales', icon: 'qr_code_2', label: 'Mis credenciales' },
    ...(puedeValidar
      ? [
          { to: '/validar-credencial', icon: 'qr_code_scanner', label: 'Validar credencial' },
          { to: '/mis-reportes', icon: 'assessment', label: 'Mis reportes' },
        ]
      : []),
    { to: '/incidencias', icon: 'report_problem', label: 'Incidencias' },
    { to: '/resenas', icon: 'rate_review', label: 'Mis evaluaciones' },
    { to: '/mi-perfil', icon: 'manage_accounts', label: 'Mi perfil' },
  ];

  const handleLogout = () => {
    logout();
    navigate('/iniciar-sesion');
  };

  return (
    <div className="dashboard-shell">
      <aside className="dashboard-sidebar" aria-label="Menú de usuario">
        <div className="dashboard-profile">
          <div className="dashboard-avatar" aria-hidden="true">
            {iniciales}
          </div>
          <strong style={{ fontSize: '1.02rem' }}>{user?.nombre}</strong>
          <span className="panel-role-pill">{user?.rolLabel}</span>
          <small style={{ opacity: 0.78, fontSize: '.76rem' }}>
            {user?.identificador} · <code>{user?.pg_role}</code>
          </small>
        </div>

        <nav className="dashboard-nav">
          {enlaces.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `panel-nav-link${isActive ? ' active' : ''}`
              }
            >
              <span className="icon">{item.icon}</span>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="panel-switcher">
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            style={{ width: '100%', justifyContent: 'center' }}
            onClick={handleLogout}
          >
            <span className="icon">logout</span> Cerrar sesión
          </button>
        </div>
      </aside>

      <div className="dashboard-main">{children}</div>
    </div>
  );
}
