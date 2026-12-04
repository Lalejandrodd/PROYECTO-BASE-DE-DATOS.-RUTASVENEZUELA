import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import './Header.css';

/* Menú de Reportes por rol/audiencia.
   Dentro de cada página de Reportes se eligen los RV individuales. */
export const REPORTES_SUBMENU = [
  {
    to: '/reportes?rol=visitante',
    label: 'Reportes del Visitante',
    icon: 'person',
    roles: ['invitado', 'visitante', 'guia', 'comercio_aliado', 'institucion', 'administrador'],
  },
  {
    to: '/mis-reportes',
    label: 'Reportes del Comercio',
    icon: 'storefront',
    roles: ['comercio_aliado'],
  },
  {
    to: '/reportes?rol=institucion',
    label: 'Reportes de Institución',
    icon: 'account_balance',
    roles: ['institucion', 'administrador'],
  },
  {
    to: '/reportes?rol=guia',
    label: 'Reportes del Guía',
    icon: 'hiking',
    roles: ['guia', 'administrador'],
  },
  {
    to: '/mis-reportes',
    label: 'Reportes Operativos (RG/RC)',
    icon: 'assessment',
    roles: ['guia', 'administrador'],
  },
  {
    to: '/reportes?rol=administrador',
    label: 'Reportes del Administrador',
    icon: 'admin_panel_settings',
    roles: ['administrador'],
  },
];

export const NAV = [
  { to: '/', label: 'Inicio', icon: 'home' },
  { to: '/territorio', label: 'Territorio', icon: 'map' },
  { to: '/rutas', label: 'Rutas', icon: 'route' },
  { to: '/hitos', label: 'Hitos', icon: 'location_on' },
  { to: '/recorridos', label: 'Recorridos', icon: 'directions_walk' },
  { to: '/reportes', label: 'Reportes', icon: 'assessment', subitems: REPORTES_SUBMENU },
  { to: '/transporte', label: 'Transporte', icon: 'directions_bus' },
  { to: '/experiencias', label: 'Experiencias', icon: 'local_activity' },
];

// Distancia horizontal de un elemento respecto a la barra (offsetLeft no se ve afectado por transform).
const leftIn = (el, root) => {
  let x = 0;
  while (el && el !== root) {
    x += el.offsetLeft;
    el = el.offsetParent;
  }
  return x;
};

export default function Header() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  /* dropdown Reportes en la barra top */
  const [repOpen, setRepOpen] = useState(false);
  /* acordeón Reportes dentro del menu-panel (scroll/mobile) */
  const [repPanelOpen, setRepPanelOpen] = useState(false);
  /* menú desplegable del icono de perfil */
  const [profileOpen, setProfileOpen] = useState(false);
  const bar = useRef(null);
  const btn = useRef(null);
  const items = useRef([]);
  const profileRef = useRef(null);

  useEffect(() => {
    const onScroll = () => {
      const isScrolled = window.scrollY > 24;
      setScrolled(isScrolled);
      /* cerrar el dropdown top al pasar a scroll */
      if (isScrolled) setRepOpen(false);
      if (!isScrolled && window.innerWidth > 900) {
        setOpen(false);
        setRepPanelOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setRepOpen(false);
        setRepPanelOpen(false);
        setProfileOpen(false);
      }
    };
    const onOutsideClick = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onOutsideClick);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onOutsideClick);
    };
  }, []);

  // Los enlaces viajan hacia el botón de menú en scroll
  const measure = useCallback(() => {
    if (!bar.current || !btn.current) return;
    const target = leftIn(btn.current, bar.current) + btn.current.offsetWidth / 2;
    items.current.forEach((li) => {
      if (!li) return;
      const x = leftIn(li, bar.current) + li.offsetWidth / 2;
      li.style.setProperty('--dx', `${target - x}px`);
    });
  }, []);

  useLayoutEffect(() => {
    measure();
    window.addEventListener('resize', measure);
    document.fonts?.ready?.then(measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure]);

  const rolActual = isAuthenticated && user?.rol ? user.rol : 'invitado';
  const reportesVisibles = REPORTES_SUBMENU.filter((sub) => sub.roles.includes(rolActual));
  const navItems = NAV.map((item) => {
    if (!item.subitems) return item;
    return reportesVisibles.length > 1
      ? { ...item, subitems: reportesVisibles }
      : { ...item, to: reportesVisibles[0]?.to ?? '/reportes?rol=visitante', subitems: undefined };
  });

  const cls = `site-header${scrolled ? ' is-scrolled' : ''}${open ? ' is-open' : ''}`;
  return (
    <header className={cls}>
      <div className="site-header__bar" ref={bar}>
        <div className="site-header__left">
          <button
            ref={btn}
            type="button"
            className="menu-btn"
            aria-label={open ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={open}
            aria-controls="menu-panel"
            onClick={() => { setOpen((o) => !o); setRepPanelOpen(false); setProfileOpen(false); }}
          >
            <span className="icon icon--menu">menu</span>
            <span className="icon icon--close">close</span>
          </button>
        </div>

        {/* ── Barra superior (> 900 px y sin scroll) ── */}
        <nav className="site-nav" aria-label="Principal">
          <ul>
            {navItems.map((n, i) => (
              <li
                key={n.to}
                ref={(el) => (items.current[i] = el)}
                style={{ '--i': i }}
                className={n.subitems ? `nav-dropdown${repOpen ? ' is-open' : ''}` : undefined}
                onMouseEnter={n.subitems ? () => setRepOpen(true) : undefined}
                onMouseLeave={n.subitems ? () => setRepOpen(false) : undefined}
              >
                {n.subitems ? (
                  <>
                    <NavLink
                      to={n.to}
                      onClick={(e) => {
                        e.preventDefault();
                        setRepOpen((v) => !v);
                      }}
                    >
                      {n.label}
                      <span className="icon nav-dropdown__chev">expand_more</span>
                    </NavLink>
                    <div className="nav-dropdown__menu" role="menu">
                      {n.subitems.map((sub) => (
                        <Link
                          key={sub.to}
                          to={sub.to}
                          role="menuitem"
                          onClick={() => setRepOpen(false)}
                        >
                          <span className="icon" style={{ fontSize: 16, opacity: 0.7 }}>{sub.icon}</span>
                          {sub.label}
                        </Link>
                      ))}
                    </div>
                  </>
                ) : (
                  <NavLink to={n.to} end={n.to === '/'}>{n.label}</NavLink>
                )}
              </li>
            ))}
          </ul>
        </nav>

        <div className="site-header__actions">
          <div className="profile-menu-wrap" ref={profileRef}>
            <button
              type="button"
              className="icon-btn"
              aria-label={isAuthenticated ? 'Menú de cuenta' : 'Mi cuenta'}
              aria-expanded={profileOpen}
              aria-haspopup="menu"
              onClick={() => setProfileOpen((v) => !v)}
            >
              <span className="icon">account_circle</span>
            </button>

            <div
              className={`profile-dropdown__menu${profileOpen ? ' is-open' : ''}`}
              role="menu"
              aria-label="Opciones de cuenta"
            >
              {!isAuthenticated ? (
                <>
                  <Link to="/iniciar-sesion" role="menuitem" onClick={() => setProfileOpen(false)}>
                    <span className="icon">login</span>
                    Iniciar sesión
                  </Link>
                  <Link to="/crear-cuenta" role="menuitem" onClick={() => setProfileOpen(false)}>
                    <span className="icon">person_add</span>
                    Registrarse
                  </Link>
                </>
              ) : (
                <>
                  <div className="profile-dropdown__head">
                    <strong>{user?.nombre}</strong>
                    <span>{user?.rolLabel}</span>
                  </div>
                  <Link to="/panel" role="menuitem" onClick={() => setProfileOpen(false)}>
                    <span className="icon">dashboard</span>
                    Mi panel
                  </Link>
                  <Link to="/mi-perfil" role="menuitem" onClick={() => setProfileOpen(false)}>
                    <span className="icon">manage_accounts</span>
                    Configuración de la cuenta
                  </Link>
                  <div className="profile-dropdown__divider" />
                  <button
                    type="button"
                    role="menuitem"
                    className="profile-dropdown__logout"
                    onClick={() => {
                      setProfileOpen(false);
                      logout();
                      navigate('/iniciar-sesion');
                    }}
                  >
                    <span className="icon">logout</span>
                    Cerrar sesión
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── Menu-panel: scroll / mobile ── */}
      <nav id="menu-panel" className="menu-panel" aria-label="Menú" aria-hidden={!open}>
        <ul>
          {navItems.map((n) => (
            <li key={n.to} className={n.subitems ? 'menu-panel__accordion' : undefined}>
              {n.subitems ? (
                <>
                  {/* Cabecera del acordeón */}
                  <button
                    type="button"
                    className={`menu-panel__acc-btn${repPanelOpen ? ' is-open' : ''}`}
                    onClick={() => setRepPanelOpen((v) => !v)}
                    aria-expanded={repPanelOpen}
                  >
                    <span className="icon">{n.icon}</span>
                    {n.label}
                    <span className="icon menu-panel__acc-chev">expand_more</span>
                  </button>
                  {/* Sub-ítems desplegables */}
                  <ul className={`menu-panel__sub${repPanelOpen ? ' is-open' : ''}`}>
                    {n.subitems.map((sub) => (
                      <li key={sub.to}>
                        <NavLink
                          to={sub.to}
                          className="menu-panel__sub-link"
                          onClick={() => { setOpen(false); setRepPanelOpen(false); }}
                        >
                          <span className="icon" style={{ fontSize: 15, opacity: 0.6 }}>{sub.icon}</span>
                          {sub.label}
                        </NavLink>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <NavLink to={n.to} end={n.to === '/'} onClick={() => setOpen(false)}>
                  <span className="icon">{n.icon}</span>
                  {n.label}
                </NavLink>
              )}
            </li>
          ))}
          {!isAuthenticated && (
            <>
              <li className="menu-panel__auth-sep">
                <NavLink to="/iniciar-sesion" onClick={() => setOpen(false)}>
                  <span className="icon">login</span>
                  Iniciar sesión
                </NavLink>
              </li>
              <li>
                <NavLink to="/crear-cuenta" onClick={() => setOpen(false)}>
                  <span className="icon">person_add</span>
                  Registrarse
                </NavLink>
              </li>
            </>
          )}
        </ul>
      </nav>
    </header>
  );
}
