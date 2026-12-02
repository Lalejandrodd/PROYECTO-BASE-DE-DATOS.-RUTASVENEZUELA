// Vista de Inicio de Sesión por Rol (W01 - RF-05) | Autor: Andrés Gil (Equipo 9)
// Combina el diseño dividido de RESOURCES/diseno-ui-mockups.jpg con el selector
// de actores y validaciones de formato de la Primera Entrega (RU6, RU7, RU8, R28, R23, R31).

import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Layout from '../components/layout/Layout';
import { authApi } from '../api/andresApi';
import { useAuth } from '../context/AuthContext';
import { StatusFeedback } from '../components/auth/ProtectedRoute';
import logoPrincipal from '../assets/rv-logo-principal.svg';
import '../styles/auth.css';

const ROLES_LOGIN = [
  { id: 'visitante', label: 'Visitante', pgRole: 'rol_visitante' },
  { id: 'guia', label: 'Guía', pgRole: 'rol_guia' },
  { id: 'comercio_aliado', label: 'Comercio aliado', pgRole: 'rol_comercio' },
  { id: 'institucion', label: 'Institución', pgRole: 'rol_institucion' },
  { id: 'administrador', label: 'Administrador', pgRole: 'rol_administrador' },
];

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated, login, logout } = useAuth();

  const [rol, setRol] = useState('visitante');

  // Campos de identificación dinámicos según el actor seleccionado (W01 / RF-05)
  const [tipoDoc, setTipoDoc] = useState('cédula');
  const [nroDoc, setNroDoc] = useState('18456321');
  const [nroRtn, setNroRtn] = useState('RTN-0012345');
  const [licencia, setLicencia] = useState('LIC-2019-0456');
  const [rif, setRif] = useState('J-30123456-7');
  const [adminUser, setAdminUser] = useState('ADMIN-RV-01');

  const [password, setPassword] = useState('demo1234');
  const [showPass, setShowPass] = useState(false);
  const [recordarme, setRecordarme] = useState(true);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleRolChange = (nuevoRol) => {
    setRol(nuevoRol);
    setErrorMsg('');
    setSuccessMsg('');
    if (nuevoRol === 'comercio_aliado') setRif('J-30123456-7');
    if (nuevoRol === 'institucion') setRif('G-20000001-0');
    setPassword(nuevoRol === 'administrador' ? 'admin1234' : 'demo1234');
  };

  const validarIdentificador = () => {
    if (rol === 'visitante') {
      if (!nroDoc.trim()) return 'Ingresa el número de documento del visitante.';
      // RU7: una cédula solo contiene dígitos y su valor es mayor que cero
      if (tipoDoc === 'cédula' && !/^[0-9]*[1-9][0-9]*$/.test(nroDoc.trim())) {
        return 'Restricción RU7: Si el tipo de documento es «cédula», el número solo debe contener dígitos y ser mayor que cero.';
      }
    } else if (rol === 'guia') {
      if (!nroRtn.trim() || !licencia.trim()) {
        return 'Ingresa tanto el número de Registro Turístico Nacional (RTN) como el código de licencia del guía.';
      }
    } else if (rol === 'comercio_aliado' || rol === 'institucion') {
      if (!rif.trim()) return 'Ingresa el RIF oficial (ej. J-30123456-7 o G-20000002-5).';
    } else if (rol === 'administrador') {
      if (!adminUser.trim()) return 'Ingresa el identificador de administrador.';
    }

    if (!password || password.length < 4) {
      return 'Ingresa tu contraseña para autenticar la sesión.';
    }
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const err = validarIdentificador();
    if (err) {
      setErrorMsg(err);
      return;
    }

    const payload = {
      rol,
      password,
      ...(rol === 'visitante' && {
        tipo_doc_visitante: tipoDoc,
        nro_doc_visitante: nroDoc.trim(),
      }),
      ...(rol === 'guia' && {
        nro_rtn: nroRtn.trim(),
        licencia: licencia.trim(),
      }),
      ...(rol === 'comercio_aliado' && {
        rif_comercio_aliado: rif.trim(),
      }),
      ...(rol === 'institucion' && {
        rif_institucion: rif.trim(),
      }),
      ...(rol === 'administrador' && {
        codigo_admin: adminUser.trim(),
      }),
    };

    setLoading(true);
    try {
      const res = await authApi.login(payload);
      login(res.user, res.token);
      setSuccessMsg(
        `Sesión iniciada como ${res.user.nombre} (${res.user.rolLabel} → Rol BD: ${res.user.pg_role}).`
      );
      const dest = location.state?.from || '/panel';
      navigate(dest, { replace: true });
    } catch (apiErr) {
      setErrorMsg(apiErr.message || 'Credenciales inválidas o error de conexión con el backend.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout>
      <div className="auth-wrap">
        {isAuthenticated && (
          <div className="session-banner">
            <div>
              <strong>Sesión activa:</strong> {user.nombre} ·{' '}
              <span className="badge badge--warn">{user.rolLabel}</span>{' '}
              <small style={{ opacity: 0.85 }}>({user.identificador} · {user.pg_role})</small>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '.5rem' }}>
              <button
                type="button"
                className="btn btn--sm"
                onClick={() => navigate('/panel')}
              >
                Ir a Mi Panel
              </button>
              <Link to="/credenciales" className="btn btn--ghost btn--sm">
                Credenciales
              </Link>
              <Link to="/incidencias" className="btn btn--ghost btn--sm">
                Incidencias
              </Link>
              <Link to="/resenas" className="btn btn--ghost btn--sm">
                Reseñas
              </Link>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => {
                  logout();
                  setSuccessMsg('');
                }}
              >
                Cerrar sesión
              </button>
            </div>
          </div>
        )}

        <section className="auth-card" aria-labelledby="login-heading">
          {/* Columna izquierda fotográfica igual al mockup de Iniciar sesión */}
          <div className="auth-card__hero">
            <span className="auth-card__hero-badge">
              Patrimonio Cultural y Natural
            </span>

            <div className="auth-card__hero-footer">
              <h2>Bienvenido de vuelta</h2>
              <p>
                Accede con tu identificador oficial (Cédula, Pasaporte, RTN +
                Licencia o RIF) para gestionar tus rutas, credenciales digitales
                QR, evaluaciones y reportes en tiempo real.
              </p>
            </div>
          </div>

          {/* Columna derecha con el formulario de inicio de sesión */}
          <div className="auth-card__panel">
            <div className="auth-brand">
              <img
                src={logoPrincipal}
                alt="RutasVenezuela"
                className="auth-brand__logo"
              />
              <h1 id="login-heading" className="auth-brand__title">
                Iniciar sesión
              </h1>
              <p className="auth-brand__sub">
                Accede a tu cuenta para continuar
              </p>
            </div>

            {/* Selector de Rol (W01 de Primera Entrega) */}
            <div className="role-tabs" role="tablist" aria-label="Ingresar como">
              {ROLES_LOGIN.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  role="tab"
                  aria-selected={rol === r.id}
                  className={`role-tab${rol === r.id ? ' is-active' : ''}`}
                  onClick={() => handleRolChange(r.id)}
                >
                  {r.label}
                </button>
              ))}
            </div>

            {errorMsg && (
              <StatusFeedback
                type="error"
                title="No se pudo iniciar sesión"
                message={errorMsg}
              />
            )}

            {successMsg && (
              <StatusFeedback
                type="success"
                title="Autenticación correcta (RF-05)"
                message={successMsg}
              />
            )}

            <form onSubmit={handleSubmit} noValidate>
              {/* Campos según el rol elegido */}
              {rol === 'visitante' && (
                <div className="auth-row-2">
                  <div className="auth-input-group">
                    <label htmlFor="login-tipo-doc">Tipo de documento *</label>
                    <div className="auth-input-wrap">
                      <span className="icon">badge</span>
                      <select
                        id="login-tipo-doc"
                        value={tipoDoc}
                        onChange={(e) => setTipoDoc(e.target.value)}
                      >
                        <option value="cédula">Cédula</option>
                        <option value="pasaporte">Pasaporte</option>
                      </select>
                    </div>
                  </div>

                  <div className="auth-input-group">
                    <label htmlFor="login-nro-doc">Número de documento *</label>
                    <div className="auth-input-wrap">
                      <span className="icon">person</span>
                      <input
                        id="login-nro-doc"
                        type="text"
                        value={nroDoc}
                        onChange={(e) => setNroDoc(e.target.value)}
                        placeholder={
                          tipoDoc === 'cédula' ? '18456321' : 'XK987654'
                        }
                        required
                      />
                    </div>
                  </div>
                </div>
              )}

              {rol === 'guia' && (
                <div className="auth-row-2">
                  <div className="auth-input-group">
                    <label htmlFor="login-rtn">Número RTN *</label>
                    <div className="auth-input-wrap">
                      <span className="icon">card_membership</span>
                      <input
                        id="login-rtn"
                        type="text"
                        value={nroRtn}
                        onChange={(e) => setNroRtn(e.target.value)}
                        placeholder="RTN-0012345"
                        required
                      />
                    </div>
                  </div>

                  <div className="auth-input-group">
                    <label htmlFor="login-licencia">Código de licencia *</label>
                    <div className="auth-input-wrap">
                      <span className="icon">verified_user</span>
                      <input
                        id="login-licencia"
                        type="text"
                        value={licencia}
                        onChange={(e) => setLicencia(e.target.value)}
                        placeholder="LIC-2019-0456"
                        required
                      />
                    </div>
                  </div>
                </div>
              )}

              {(rol === 'comercio_aliado' || rol === 'institucion') && (
                <div className="auth-input-group">
                  <label htmlFor="login-rif">
                    {rol === 'comercio_aliado'
                      ? 'RIF del comercio aliado *'
                      : 'RIF institucional *'}
                  </label>
                  <div className="auth-input-wrap">
                    <span className="icon">
                      {rol === 'comercio_aliado' ? 'storefront' : 'account_balance'}
                    </span>
                    <input
                      id="login-rif"
                      type="text"
                      value={rif}
                      onChange={(e) => setRif(e.target.value)}
                      placeholder={
                        rol === 'comercio_aliado'
                          ? 'J-30123456-7'
                          : 'G-20000002-5'
                      }
                      required
                    />
                  </div>
                </div>
              )}

              {rol === 'administrador' && (
                <div className="auth-input-group">
                  <label htmlFor="login-admin">
                    Identificador de administrador *
                  </label>
                  <div className="auth-input-wrap">
                    <span className="icon">admin_panel_settings</span>
                    <input
                      id="login-admin"
                      type="text"
                      value={adminUser}
                      onChange={(e) => setAdminUser(e.target.value)}
                      placeholder="ADMIN-RV-01"
                      required
                    />
                  </div>
                </div>
              )}

              {/* Campo de contraseña con toggle de visibilidad como en el mockup */}
              <div className="auth-input-group">
                <label htmlFor="login-password">Contraseña *</label>
                <div className="auth-input-wrap">
                  <span className="icon">lock</span>
                  <input
                    id="login-password"
                    type={showPass ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Ingresa tu contraseña"
                    required
                  />
                  <button
                    type="button"
                    className="auth-eye-btn"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label={
                      showPass ? 'Ocultar contraseña' : 'Mostrar contraseña'
                    }
                  >
                    <span className="icon">
                      {showPass ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </div>

              <div className="auth-meta-row">
                <label className="filter-check" style={{ padding: 0 }}>
                  <input
                    type="checkbox"
                    checked={recordarme}
                    onChange={(e) => setRecordarme(e.target.checked)}
                  />
                  <span>Recordarme</span>
                </label>

                <span style={{ fontSize: '.82rem', color: 'rgba(14,20,16,.6)' }}>
                  Rol PostgreSQL: <code>{ROLES_LOGIN.find((r) => r.id === rol)?.pgRole}</code>
                </span>
              </div>

              <button
                type="submit"
                className="btn auth-submit-btn"
                disabled={loading}
              >
                {loading ? 'Verificando credenciales...' : 'Iniciar sesión'}
              </button>
            </form>

            <div className="auth-rule-note">
              <strong>Regla del sistema (RF-05 / RU6–RU8):</strong> El
              identificador cambia según el rol elegido: Visitante (tipo y
              número de documento), Guía (número RTN y código de licencia),
              Comercio aliado e Institución (RIF). Cuentas demo en BD:{' '}
              <code>demo1234</code> (actores) y <code>admin1234</code> (<code>ADMIN-RV-01</code>).
            </div>

            <div className="auth-footer-links">
              <div>
                ¿No tienes una cuenta?{' '}
                <Link to="/crear-cuenta" className="auth-link">
                  Regístrate
                </Link>
              </div>
              <div>
                <Link
                  to="/rutas"
                  className="btn btn--outline btn--sm"
                  style={{ width: '100%', justifyContent: 'center' }}
                >
                  Explorar como invitado
                </Link>
              </div>
            </div>
          </div>
        </section>
      </div>
    </Layout>
  );
}
