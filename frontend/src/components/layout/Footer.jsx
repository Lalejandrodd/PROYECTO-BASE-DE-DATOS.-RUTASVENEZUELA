import { Link } from 'react-router-dom';
import logo from '../../assets/rv-logo-hueso.svg';
import { useAuth } from '../../context/AuthContext';
import { NAV } from './Header';
import './Footer.css';

const CUENTA_GUEST = [
  { to: '/iniciar-sesion', label: 'Iniciar sesión' },
  { to: '/crear-cuenta', label: 'Crear cuenta' },
  { to: '/reportar-incidencia', label: 'Reportar incidencia' },
];

const CUENTA_AUTH = [
  { to: '/panel', label: 'Mi panel' },
  { to: '/mi-perfil', label: 'Mi cuenta' },
  { to: '/reportar-incidencia', label: 'Reportar incidencia' },
];

// Integrantes del equipo ordenados por orden alfabético de apellidos (Díaz, Gil, Morales)
const AUTORES = [
  { nombre: 'Luis Díaz' },
  { nombre: 'Andrés Gil' },
  { nombre: 'Lilian Morales' },
];

export default function Footer() {
  const { isAuthenticated } = useAuth();
  const cuentaLinks = isAuthenticated ? CUENTA_AUTH : CUENTA_GUEST;

  return (
    <footer className="site-footer">
      <div className="wrap site-footer__grid">
        <div className="site-footer__brand">
          <img src={logo} alt="RutasVenezuela" height="42" />
          <p className="site-footer__desc">
            Plataforma de Rutas Turísticas y Culturales de Venezuela.
          </p>
          <Link to="/reportar-incidencia" className="btn">
            <span className="icon">report</span>Reportar incidencia
          </Link>
        </div>

        <nav aria-label="Explorar">
          <h2>Explorar</h2>
          <ul>
            {NAV.slice(1).map((n) => (
              <li key={n.to}>
                <Link to={n.to}>{n.label}</Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Cuenta">
          <h2>Cuenta</h2>
          <ul>
            {cuentaLinks.map((n) => (
              <li key={n.to}>
                <Link to={n.to}>{n.label}</Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="site-footer__team">
          <h2>Equipo de Desarrollo</h2>
          <ul className="team-list">
            {AUTORES.map((a) => (
              <li key={a.nombre}>
                <span className="team-name">{a.nombre}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="wrap site-footer__legal">
        <div className="site-footer__legal-content">
          <small>© {new Date().getFullYear()} RutasVenezuela — Universidad Católica Andrés Bello</small>
          <small className="site-footer__credits">
            Desarrollado por: <strong>Luis Díaz</strong>, <strong>Andrés Gil</strong> y <strong>Lilian Morales</strong>
          </small>
        </div>
      </div>
    </footer>
  );
}
