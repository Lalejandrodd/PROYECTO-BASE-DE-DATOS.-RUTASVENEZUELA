// Shell compartido de Mi Panel con sidebar verde bosque (diseno-ui-mockups.jpg) | Autor: Andrés E. Gil B. (Equipo 9)
import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import '../../styles/views.css';
import '../../styles/andres-modules.css';

export default function PanelShell({ children }) {
  const { user, logout, loginDemoRole } = useAuth();
  const navigate = useNavigate();
  const [switching, setSwitching] = useState(false);
  const [switchError, setSwitchError] = useState('');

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

  const handleSwitchDemo = async (nuevoRol) => {
    setSwitchError('');
    setSwitching(true);
    try {
      await loginDemoRole(nuevoRol);
    } catch (err) {
      setSwitchError(err.message || 'No se pudo cambiar de rol.');
    } finally {
      setSwitching(false);
    }
  };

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
          <label htmlFor="demo-role-select">
            {switching ? 'Autenticando rol...' : 'Cambiar rol demo (BD real)'}
          </label>
          <select
            id="demo-role-select"
            value={user?.rol ?? 'visitante'}
            disabled={switching}
            onChange={(e) => handleSwitchDemo(e.target.value)}
          >
            <option value="visitante">Visitante (María)</option>
            <option value="guia">Guía Turístico</option>
            <option value="comercio_aliado">Comercio Aliado</option>
            <option value="institucion">Institución Pública</option>
            <option value="administrador">Administrador</option>
          </select>
          {switchError && (
            <small style={{ color: '#fecaca', display: 'block', marginTop: '.25rem' }}>
              {switchError}
            </small>
          )}

          <button
            type="button"
            className="btn btn--ghost btn--sm"
            style={{ width: '100%', justifyContent: 'center', marginTop: '.35rem' }}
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
