import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import './Header.css';

export const NAV = [
  { to: '/', label: 'Inicio', icon: 'home' },
  { to: '/territorio', label: 'Territorio', icon: 'map' },
  { to: '/rutas', label: 'Rutas', icon: 'route' },
  { to: '/hitos', label: 'Hitos', icon: 'location_on' },
  { to: '/recorridos', label: 'Recorridos', icon: 'directions_walk' },
  { to: '/reportes', label: 'Reportes', icon: 'assessment' },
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

export default function Header({ profileTo = '/iniciar-sesion' }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const bar = useRef(null);
  const btn = useRef(null);
  const items = useRef([]);

  useEffect(() => {
    const onScroll = () => {
      const isScrolled = window.scrollY > 24;
      setScrolled(isScrolled);
      if (!isScrolled && window.innerWidth > 900) {
        setOpen(false);
      }
    };
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', onKey);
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
            onClick={() => setOpen((o) => !o)}
          >
            <span className="icon icon--menu">menu</span>
            <span className="icon icon--close">close</span>
          </button>
        </div>

        <nav className="site-nav" aria-label="Principal">
          <ul>
            {NAV.map((n, i) => (
              <li key={n.to} ref={(el) => (items.current[i] = el)} style={{ '--i': i }}>
                <NavLink to={n.to} end={n.to === '/'}>
                  {n.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="site-header__actions">
          <Link to={profileTo} className="icon-btn" aria-label="Mi cuenta">
            <span className="icon">account_circle</span>
          </Link>
        </div>
      </div>

      <nav id="menu-panel" className="menu-panel" aria-label="Menú" aria-hidden={!open}>
        <ul>
          {NAV.map((n) => (
            <li key={n.to}>
              <NavLink to={n.to} end={n.to === '/'} onClick={() => setOpen(false)}>
                <span className="icon">{n.icon}</span>
                {n.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
