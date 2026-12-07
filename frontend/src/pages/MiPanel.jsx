// Mi Panel (diseno-ui-mockups.jpg), Pasaporte Turístico (RV-09) y Mi Perfil (W05 · RF-06..09) | Autor: Andrés E. Gil B. (Equipo 9)
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Layout from '../components/layout/Layout';
import PanelShell from '../components/panel/PanelShell';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  StatusFeedback,
} from '../components/feedback/StatusFeedback';
import {
  authApi,
  catalogosApi,
  credencialesApi,
  evaluacionesApi,
  fmtDateTime,
  pasaporteApi,
} from '../api/andresApi';
import { useAuth } from '../context/AuthContext';
import {
  translateAuditOp,
  translateDbUser,
  translatePgRole,
  translateRole,
  translateTable,
  translateView,
} from '../utils/traduccionesAndres';
import bgHero from '../assets/bg-hacienda-la-trinidad.jpg';
import bgCascoHatillo from '../assets/bg-casco-historico-hatillo.jpg';
import bgCasco from '../assets/bg-casco-historico.jpg';
import bgGuacamayas from '../assets/bg-guacamayas.jpg';
import bgMapa from '../assets/bg-mapa.jpg';
import bgMaracaibo from '../assets/bg-maracaibo.jpg';
import bgPalmeras from '../assets/bg-palmeras.jpg';
import bgPlaya from '../assets/bg-playa.jpg';
import bgTeatro from '../assets/bg-teatro.jpg';

const BG_HERO_IMAGES = [
  bgHero,
  bgCascoHatillo,
  bgCasco,
  bgGuacamayas,
  bgMapa,
  bgMaracaibo,
  bgPalmeras,
  bgPlaya,
  bgTeatro,
];

function buildInitialPerfil(user) {
  return {
    nombres_visitante: user?.nombres_visitante ?? '',
    apellidos_visitante: user?.apellidos_visitante ?? '',
    telefono_visitante: user?.telefono_visitante ?? '',
    accesibilidad_visitante: user?.accesibilidad_visitante ?? 'ninguna',
    acreditacion: user?.acreditacion ?? user?.nombre ?? '',
    zona: user?.zona ?? '',
    tarifa_horaria: user?.tarifa_horaria ?? '',
    razon_social: user?.razon_social ?? user?.nombre ?? '',
    aforo: user?.aforo ?? '',
    nombre: user?.nombre ?? '',
  };
}

function PerfilTab({ user, token, updateUser, logout, navigate }) {
  const [perfilForm, setPerfilForm] = useState(() => buildInitialPerfil(user));
  const [savingPerfil, setSavingPerfil] = useState(false);
  const [perfilFeedback, setPerfilFeedback] = useState(null);
  const [passForm, setPassForm] = useState({ actual: '', nueva: '', confirmar: '' });
  const [savingPass, setSavingPass] = useState(false);
  const [passFeedback, setPassFeedback] = useState(null);
  const [confirmBaja, setConfirmBaja] = useState(false);
  const [deactivating, setDeactivating] = useState(false);

  const handleGuardarPerfil = async (e) => {
    e.preventDefault();
    setPerfilFeedback(null);

    let patch = {};
    if (user?.rol === 'visitante') {
      if (!perfilForm.nombres_visitante.trim() || !perfilForm.apellidos_visitante.trim()) {
        setPerfilFeedback({ type: 'error', msg: 'Nombres y apellidos son obligatorios.' });
        return;
      }
      patch = {
        nombres_visitante: perfilForm.nombres_visitante.trim(),
        apellidos_visitante: perfilForm.apellidos_visitante.trim(),
        telefono_visitante: perfilForm.telefono_visitante.trim(),
        accesibilidad_visitante: perfilForm.accesibilidad_visitante.trim() || 'ninguna',
      };
    } else if (user?.rol === 'guia') {
      if (!perfilForm.acreditacion.trim()) {
        setPerfilFeedback({ type: 'error', msg: 'La acreditación no puede quedar vacía.' });
        return;
      }
      patch = {
        acreditacion: perfilForm.acreditacion.trim(),
        zona: perfilForm.zona.trim(),
        ...(perfilForm.tarifa_horaria !== '' && {
          tarifa_horaria: Number(perfilForm.tarifa_horaria),
        }),
      };
    } else if (user?.rol === 'comercio_aliado') {
      if (!perfilForm.razon_social.trim()) {
        setPerfilFeedback({ type: 'error', msg: 'La razón social no puede quedar vacía.' });
        return;
      }
      patch = {
        razon_social: perfilForm.razon_social.trim(),
        ...(perfilForm.aforo !== '' && { aforo: Number(perfilForm.aforo) }),
      };
    }

    setSavingPerfil(true);
    try {
      const res = await authApi.updateMe(patch, token);
      updateUser(res.user);
      setPerfilFeedback({
        type: 'success',
        msg: 'Datos del perfil actualizados en PostgreSQL (RF-07).',
      });
    } catch (err) {
      setPerfilFeedback({
        type: 'error',
        msg: err.message || 'No se pudo actualizar el perfil.',
      });
    } finally {
      setSavingPerfil(false);
    }
  };

  const handleCambiarPass = async (e) => {
    e.preventDefault();
    setPassFeedback(null);

    if (!passForm.actual || passForm.nueva.length < 6) {
      setPassFeedback({
        type: 'error',
        msg: 'Ingresa tu contraseña actual y una nueva de al menos 6 caracteres.',
      });
      return;
    }
    if (passForm.nueva !== passForm.confirmar) {
      setPassFeedback({ type: 'error', msg: 'La nueva contraseña y su confirmación no coinciden.' });
      return;
    }

    setSavingPass(true);
    try {
      const res = await authApi.changePassword(
        { actual: passForm.actual, nueva: passForm.nueva },
        token
      );
      setPassForm({ actual: '', nueva: '', confirmar: '' });
      setPassFeedback({
        type: 'success',
        msg: res.mensaje || 'Contraseña actualizada correctamente (RF-08).',
      });
    } catch (err) {
      setPassFeedback({
        type: 'error',
        msg: err.message || 'No se pudo cambiar la contraseña.',
      });
    } finally {
      setSavingPass(false);
    }
  };

  const handleDarDeBaja = async () => {
    setDeactivating(true);
    try {
      await authApi.deactivateMe(token);
      logout();
      navigate('/iniciar-sesion', { replace: true });
    } catch (err) {
      setPerfilFeedback({
        type: 'error',
        msg: err.message || 'No se pudo dar de baja la cuenta.',
      });
      setDeactivating(false);
    }
  };

  return (
    <>
      <div style={{ marginBottom: '1.25rem' }}>
        <h1 style={{ fontSize: '1.7rem', marginBottom: '.25rem' }}>Mi perfil (W05 · RF-06 a RF-09)</h1>
        <p style={{ margin: 0, color: 'rgba(14,20,16,.7)' }}>
          Consulta y actualiza tus datos de cuenta en PostgreSQL. El identificador oficial no es editable (<code>RF-07</code>).
        </p>
      </div>

      {perfilFeedback && (
        <StatusFeedback
          type={perfilFeedback.type}
          title={perfilFeedback.type === 'success' ? 'Perfil actualizado' : 'No se pudo guardar'}
          message={perfilFeedback.msg}
        />
      )}

      <form onSubmit={handleGuardarPerfil} className="filter-panel" style={{ marginBottom: '1.5rem' }}>
        <div className="form-grid">
          <div className="form-field">
            <label>Identificador oficial (no editable)</label>
            <input
              type="text"
              className="input-field"
              value={user?.identificador ?? ''}
              disabled
            />
          </div>
          <div className="form-field">
            <label>Rol en la plataforma / PostgreSQL</label>
            <input
              type="text"
              className="input-field"
              value={`${user?.rolLabel} (${user?.pg_role})`}
              disabled
            />
          </div>
        </div>

        <div className="form-grid">
          {user?.rol === 'visitante' && (
            <>
              <div className="form-field">
                <label>Nombres</label>
                <input
                  type="text"
                  className="input-field"
                  value={perfilForm.nombres_visitante}
                  onChange={(e) =>
                    setPerfilForm({ ...perfilForm, nombres_visitante: e.target.value })
                  }
                />
              </div>
              <div className="form-field">
                <label>Apellidos</label>
                <input
                  type="text"
                  className="input-field"
                  value={perfilForm.apellidos_visitante}
                  onChange={(e) =>
                    setPerfilForm({ ...perfilForm, apellidos_visitante: e.target.value })
                  }
                />
              </div>
              <div className="form-field">
                <label>Teléfono de emergencia</label>
                <input
                  type="text"
                  className="input-field"
                  value={perfilForm.telefono_visitante}
                  onChange={(e) =>
                    setPerfilForm({ ...perfilForm, telefono_visitante: e.target.value })
                  }
                />
              </div>
              <div className="form-field">
                <label>Especificaciones de accesibilidad</label>
                <input
                  type="text"
                  className="input-field"
                  value={perfilForm.accesibilidad_visitante}
                  onChange={(e) =>
                    setPerfilForm({ ...perfilForm, accesibilidad_visitante: e.target.value })
                  }
                />
              </div>
            </>
          )}

          {user?.rol === 'guia' && (
            <>
              <div className="form-field">
                <label>Acreditación oficial</label>
                <input
                  type="text"
                  className="input-field"
                  value={perfilForm.acreditacion}
                  onChange={(e) => setPerfilForm({ ...perfilForm, acreditacion: e.target.value })}
                />
              </div>
              <div className="form-field">
                <label>Zona asignada</label>
                <input
                  type="text"
                  className="input-field"
                  value={perfilForm.zona}
                  onChange={(e) => setPerfilForm({ ...perfilForm, zona: e.target.value })}
                />
              </div>
              <div className="form-field">
                <label>Tarifa horaria (Bs)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  className="input-field"
                  value={perfilForm.tarifa_horaria}
                  onChange={(e) => setPerfilForm({ ...perfilForm, tarifa_horaria: e.target.value })}
                />
              </div>
            </>
          )}

          {user?.rol === 'comercio_aliado' && (
            <>
              <div className="form-field">
                <label>Razón social (RU1)</label>
                <input
                  type="text"
                  className="input-field"
                  value={perfilForm.razon_social}
                  onChange={(e) => setPerfilForm({ ...perfilForm, razon_social: e.target.value })}
                />
              </div>
              <div className="form-field">
                <label>Aforo máximo (RD11)</label>
                <input
                  type="number"
                  min="1"
                  className="input-field"
                  value={perfilForm.aforo}
                  onChange={(e) => setPerfilForm({ ...perfilForm, aforo: e.target.value })}
                />
              </div>
            </>
          )}

          {(user?.rol === 'institucion' || user?.rol === 'administrador') && (
            <div className="form-field">
              <label>Nombre / Denominación oficial</label>
              <input type="text" className="input-field" value={perfilForm.nombre} disabled />
            </div>
          )}
        </div>

        {user?.rol === 'institucion' || user?.rol === 'administrador' ? (
          <p style={{ margin: 0, fontSize: '.86rem', color: 'rgba(14,20,16,.7)' }}>
            <strong>Nota W05:</strong> Este perfil institucional o administrativo es de solo lectura en esta vista; solo permite cambiar su contraseña.
          </p>
        ) : (
          <button type="submit" className="btn btn--forest" disabled={savingPerfil}>
            <span className="icon">save</span>
            {savingPerfil ? 'Guardando...' : 'Guardar cambios (RF-07)'}
          </button>
        )}
      </form>

      <div className="two-col-panel">
        <form onSubmit={handleCambiarPass} className="filter-panel">
          <h2 style={{ fontSize: '1.15rem', marginBottom: '.85rem' }}>Cambiar contraseña (RF-08)</h2>
          {passFeedback && (
            <StatusFeedback
              type={passFeedback.type}
              title={passFeedback.type === 'success' ? 'Actualización exitosa' : 'Error'}
              message={passFeedback.msg}
            />
          )}
          <div className="form-field">
            <label>Contraseña actual *</label>
            <input
              type="password"
              className="input-field"
              value={passForm.actual}
              onChange={(e) => setPassForm({ ...passForm, actual: e.target.value })}
            />
          </div>
          <div className="form-field">
            <label>Nueva contraseña *</label>
            <input
              type="password"
              className="input-field"
              value={passForm.nueva}
              onChange={(e) => setPassForm({ ...passForm, nueva: e.target.value })}
            />
          </div>
          <div className="form-field">
            <label>Confirmar nueva contraseña *</label>
            <input
              type="password"
              className="input-field"
              value={passForm.confirmar}
              onChange={(e) => setPassForm({ ...passForm, confirmar: e.target.value })}
            />
          </div>
          <button type="submit" className="btn btn--forest btn--sm" disabled={savingPass}>
            {savingPass ? 'Actualizando...' : 'Actualizar contraseña'}
          </button>
        </form>

        {['visitante', 'guia', 'comercio_aliado'].includes(user?.rol) && (
          <div className="filter-panel">
            <h2 style={{ fontSize: '1.15rem', marginBottom: '.65rem', color: '#991b1b' }}>
              Dar de baja mi cuenta (RF-09)
            </h2>
            <p style={{ fontSize: '.88rem', color: 'rgba(14,20,16,.75)' }}>
              Al dar de baja tu cuenta no podrás iniciar sesión nuevamente con este identificador.
            </p>
            {!confirmBaja ? (
              <button
                type="button"
                className="btn btn--outline btn--sm"
                style={{ borderColor: '#991b1b', color: '#991b1b' }}
                onClick={() => setConfirmBaja(true)}
              >
                Dar de baja mi cuenta
              </button>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '.5rem' }}>
                <button
                  type="button"
                  className="btn btn--sm"
                  style={{ background: '#991b1b' }}
                  disabled={deactivating}
                  onClick={handleDarDeBaja}
                >
                  {deactivating ? 'Procesando baja...' : 'Confirmar baja definitiva'}
                </button>
                <button
                  type="button"
                  className="btn btn--outline btn--sm"
                  onClick={() => setConfirmBaja(false)}
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}

const ESTADOS_CUENTA = ['Activa', 'Pendiente', 'Suspendida', 'Rechazada', 'Baja'];
const OPERACIONES_AUDITORIA = [
  '',
  'LOGIN',
  'INSERT',
  'UPDATE',
  'DELETE',
  'PASSWORD',
  'ESTADO_CUENTA',
  'CURSOR_SYNC',
];

function SeguridadAdminTab({ token }) {
  const [operacionFiltro, setOperacionFiltro] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const [state, setState] = useState({
    loading: true,
    error: '',
    cuentas: [],
    auditoria: [],
    vistasInfo: null,
  });
  const [feedback, setFeedback] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [updatingKey, setUpdatingKey] = useState('');

  useEffect(() => {
    if (!token) return undefined;
    let cancelled = false;

    async function load() {
      setState((prev) => ({ ...prev, loading: true, error: '' }));
      try {
        const [cuentasRes, auditRes, vistasRes] = await Promise.all([
          authApi.listCuentas({ limit: 50, sort: 'rol', dir: 'ASC' }, token),
          authApi.listAuditoria(
            {
              limit: 30,
              ...(operacionFiltro ? { operacion: operacionFiltro } : {}),
            },
            token
          ),
          authApi.vistasSeguridad(token),
        ]);
        if (cancelled) return;
        setState({
          loading: false,
          error: '',
          cuentas: cuentasRes?.data ?? [],
          auditoria: auditRes?.data ?? [],
          vistasInfo: vistasRes ?? null,
        });
      } catch (err) {
        if (cancelled) return;
        setState((prev) => ({
          ...prev,
          loading: false,
          error: err.message || 'No se pudo cargar el módulo de seguridad y auditoría.',
        }));
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [token, operacionFiltro, reloadTick]);

  const handleSincronizarCursor = async () => {
    setSyncing(true);
    setFeedback(null);
    try {
      const res = await authApi.sincronizarVigencias(token);
      setFeedback({ type: 'success', msg: res.mensaje });
      setReloadTick((t) => t + 1);
    } catch (err) {
      setFeedback({
        type: 'error',
        msg: err.message || 'No se pudo ejecutar sp_andres_sincronizar_vigencias_cursor.',
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleEstadoCuenta = async (cuenta, nuevoEstado) => {
    if (!nuevoEstado || nuevoEstado === cuenta.estado) return;
    const key = `${cuenta.rol}::${cuenta.identificador}`;
    setUpdatingKey(key);
    setFeedback(null);
    try {
      await authApi.updateEstadoCuenta(cuenta.rol, cuenta.identificador, nuevoEstado, token);
      setFeedback({
        type: 'success',
        msg: `Estado de ${cuenta.identificador} actualizado a ${nuevoEstado} en seguridad.cuenta_usuario.`,
      });
      setReloadTick((t) => t + 1);
    } catch (err) {
      setFeedback({
        type: 'error',
        msg: err.message || 'No se pudo actualizar el estado de la cuenta.',
      });
    } finally {
      setUpdatingKey('');
    }
  };

  if (state.loading) {
    return (
      <LoadingState message="Consultando cuentas cifradas, vistas de seguridad y Audit Trail en PostgreSQL..." />
    );
  }

  if (state.error) {
    return (
      <ErrorState
        title="No se pudo cargar Seguridad y Auditoría BD"
        message={state.error}
        onRetry={() => setReloadTick((t) => t + 1)}
      />
    );
  }

  return (
    <>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '1rem',
          marginBottom: '1rem',
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.65rem', marginBottom: '.25rem' }}>
            Seguridad y Auditoría del Sistema
          </h1>
          <p style={{ margin: 0, color: 'rgba(14,20,16,.7)' }}>
            Conexión segura:{' '}
            <strong>{translateDbUser(state.vistasInfo?.sessionUser ?? 'usr_app_rv')}</strong> · Rol
            activo:{' '}
            <strong>
              {translatePgRole(state.vistasInfo?.activePgRole ?? 'rol_administrador')}
            </strong>
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '.5rem' }}>
          <button
            type="button"
            className="btn btn--forest btn--sm"
            disabled={syncing}
            onClick={handleSincronizarCursor}
          >
            <span className="icon">sync</span>
            {syncing ? 'Ejecutando cursor...' : 'Sincronizar vigencias con Cursor PL/pgSQL'}
          </button>
          <button
            type="button"
            className="btn btn--outline btn--sm"
            onClick={() => setReloadTick((t) => t + 1)}
          >
            <span className="icon">refresh</span> Actualizar
          </button>
        </div>
      </div>

      {feedback && (
        <StatusFeedback
          type={feedback.type}
          title={feedback.type === 'success' ? 'Operación verificada en PostgreSQL' : 'Error'}
          message={feedback.msg}
        />
      )}

      {/* Vistas de seguridad habilitadas para el rol activo */}
      <h2 style={{ fontSize: '1.15rem', marginBottom: '.65rem' }}>
        Vistas de seguridad por rol
      </h2>
      <div className="table-card" style={{ marginBottom: '1.5rem' }}>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Vista</th>
                <th>Propósito</th>
                <th>Acceso para rol activo</th>
                <th>Filas visibles</th>
              </tr>
            </thead>
            <tbody>
              {(state.vistasInfo?.views ?? []).map((v) => (
                <tr key={v.nombre}>
                  <td>
                    <strong>{translateView(v.nombre)}</strong>
                  </td>
                  <td>{v.descripcion}</td>
                  <td>
                    <span className={`badge ${v.autorizada ? 'badge--ok' : 'badge--warn'}`}>
                      {v.autorizada ? 'Autorizada' : 'Bloqueada'}
                    </span>
                  </td>
                  <td>{v.autorizada ? v.registros : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Cuentas protegidas */}
      <h2 style={{ fontSize: '1.15rem', marginBottom: '.65rem' }}>
        Cuentas protegidas (claves cifradas)
      </h2>
      <div className="table-card" style={{ marginBottom: '1.5rem' }}>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Usuario</th>
                <th>Nombre</th>
                <th>Rol</th>
                <th>Estado</th>
                <th>Último acceso</th>
              </tr>
            </thead>
            <tbody>
              {state.cuentas.map((c) => {
                const key = `${c.rol}::${c.identificador}`;
                return (
                  <tr key={key}>
                    <td>
                      <strong>{c.identificador}</strong>
                    </td>
                    <td>{c.nombre}</td>
                    <td>{translateRole(c.rol)}</td>
                    <td>
                      <select
                        className="input-field"
                        style={{ minWidth: '130px', padding: '.3rem .5rem' }}
                        aria-label={`Estado de ${c.identificador}`}
                        value={c.estado}
                        disabled={updatingKey === key}
                        onChange={(e) => handleEstadoCuenta(c, e.target.value)}
                      >
                        {ESTADOS_CUENTA.map((est) => (
                          <option key={est} value={est}>
                            {est}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>{c.ultimoAcceso ? fmtDateTime(c.ultimoAcceso) : 'Sin registro'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Trail */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '.75rem',
          marginBottom: '.65rem',
        }}
      >
        <h2 style={{ fontSize: '1.15rem', margin: 0 }}>
          Bitácora de auditoría en vivo
        </h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: '.5rem' }}>
          <label htmlFor="audit-op-filter" style={{ fontSize: '.88rem' }}>
            Operación:
          </label>
          <select
            id="audit-op-filter"
            className="input-field"
            style={{ width: 'auto', padding: '.3rem .65rem' }}
            value={operacionFiltro}
            onChange={(e) => setOperacionFiltro(e.target.value)}
          >
            <option value="">Todas</option>
            {OPERACIONES_AUDITORIA.filter(Boolean).map((op) => (
              <option key={op} value={op}>
                {translateAuditOp(op)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {state.auditoria.length === 0 ? (
        <EmptyState
          title="Sin eventos en el filtro seleccionado"
          message="Cambia el filtro de operación o ejecuta una acción sobre cuentas, incidencias o credenciales."
        />
      ) : (
        <div className="table-card">
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Fecha / Hora</th>
                  <th>Operación</th>
                  <th>Módulo</th>
                  <th>Registro</th>
                  <th>Usuario</th>
                  <th>Resumen</th>
                </tr>
              </thead>
              <tbody>
                {state.auditoria.map((ev) => (
                  <tr key={ev.id_evento}>
                    <td>{fmtDateTime(ev.fecha_hora)}</td>
                    <td>
                      <span className="badge badge--ok">{translateAuditOp(ev.operacion)}</span>
                    </td>
                    <td>{translateTable(ev.esquema_tabla)}</td>
                    <td>{ev.clave_registro}</td>
                    <td>
                      {ev.usuario_app ?? translateDbUser(ev.usuario_bd)} ·{' '}
                      {translatePgRole(ev.rol_ejecucion)}
                    </td>
                    <td>{ev.resumen_cambio}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}

const EMPTY_PASAPORTE = {
  kpis: { rutasCompletadas: 0, hitosVisitados: 0, estadosVisitados: 0 },
  recorridos: [],
  pasos: [],
};

export default function MiPanel({ initialTab = 'resumen' }) {
  const { user, token, updateUser, logout } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState(initialTab);
  const [welcomeImg] = useState(
    () => BG_HERO_IMAGES[Math.floor(Math.random() * BG_HERO_IMAGES.length)]
  );
  const [desde, setDesde] = useState('2026-01-01');
  const [hasta, setHasta] = useState('2026-12-31');
  const [reloadTick, setReloadTick] = useState(0);

  const reqKey = `${user?.rol ?? ''}|${user?.identificador ?? ''}|${desde}|${hasta}|${reloadTick}`;
  const [panelState, setPanelState] = useState({
    loadedKey: '',
    error: '',
    pasaporte: EMPTY_PASAPORTE,
    credenciales: [],
    evaluacionesCount: 0,
    proximaRuta: null,
  });

  useEffect(() => {
    if (!token || !user) return undefined;
    let cancelled = false;

    async function load() {
      try {
        const puedePasaporte = user.rol === 'visitante' || user.rol === 'administrador';
        const pasaportePromise = puedePasaporte
          ? pasaporteApi.get(
              {
                desde,
                hasta,
                ...(user.rol !== 'visitante' && { id_visitante: 1 }),
              },
              token
            )
          : Promise.resolve(EMPTY_PASAPORTE);

        const credencialesPromise =
          user.rol === 'institucion'
            ? Promise.resolve({ data: [] })
            : credencialesApi.list({ limit: 50 }, token);

        const evalsPromise = evaluacionesApi.list(
          user.rol === 'visitante' ? { solo_mias: 'true', limit: 50 } : { limit: 50 },
          token
        );

        const rutasPromise = catalogosApi.rutas().catch(() => []);

        const [pasRes, credRes, evalRes, rutasList] = await Promise.all([
          pasaportePromise,
          credencialesPromise,
          evalsPromise,
          rutasPromise,
        ]);

        if (cancelled) return;

        setPanelState({
          loadedKey: reqKey,
          error: '',
          pasaporte: pasRes ?? EMPTY_PASAPORTE,
          credenciales: credRes?.data ?? [],
          evaluacionesCount: evalRes?.pagination?.total ?? (evalRes?.data?.length ?? 0),
          proximaRuta: rutasList?.[0] ?? null,
        });
      } catch (err) {
        if (cancelled) return;
        setPanelState((prev) => ({
          ...prev,
          loadedKey: reqKey,
          error: err.message || 'No se pudieron cargar los datos de tu panel.',
        }));
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [reqKey, token, user, desde, hasta]);

  const loading = panelState.loadedKey !== reqKey;
  const { error, pasaporte, credenciales, evaluacionesCount, proximaRuta } = panelState;
  const statsPasaporte = pasaporte.kpis ?? EMPTY_PASAPORTE.kpis;
  const recorridosUsuario = pasaporte.recorridos ?? [];
  const pasosUsuario = pasaporte.pasos ?? [];
  const primerNombre = (user?.nombre ?? 'Viajero').split(' ')[0];

  const credencialActiva =
    credenciales.find((c) => c.estado_credencial === 'emitido') ?? credenciales[0] ?? null;

  const handleRetry = () => {
    setPanelState((prev) => ({ ...prev, error: '' }));
    setReloadTick((t) => t + 1);
  };

  return (
    <Layout>
      <div className="wrap">
        <PanelShell>
          {/* Pestañas superiores sincronizadas */}
          <div className="tabs-bar" role="tablist" aria-label="Secciones de Mi Panel">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'resumen'}
              className={`tab-btn${tab === 'resumen' ? ' is-active' : ''}`}
              onClick={() => setTab('resumen')}
            >
              Mi panel
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'pasaporte'}
              className={`tab-btn${tab === 'pasaporte' ? ' is-active' : ''}`}
              onClick={() => setTab('pasaporte')}
            >
              Pasaporte turístico (RV-09)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'perfil'}
              className={`tab-btn${tab === 'perfil' ? ' is-active' : ''}`}
              onClick={() => setTab('perfil')}
            >
              Mi perfil (W05)
            </button>
            {user?.rol === 'administrador' && (
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'seguridad'}
                className={`tab-btn${tab === 'seguridad' ? ' is-active' : ''}`}
                onClick={() => setTab('seguridad')}
              >
                Seguridad y Auditoría BD
              </button>
            )}
          </div>

          {tab !== 'perfil' && tab !== 'seguridad' && loading && (
            <LoadingState message="Consultando tu resumen, pasaporte y credenciales en PostgreSQL..." />
          )}

          {tab !== 'perfil' && tab !== 'seguridad' && !loading && error && (
            <ErrorState title="No se pudo cargar Mi Panel" message={error} onRetry={handleRetry} />
          )}

          {/* SUBVISTA 1: MI PANEL */}
          {tab === 'resumen' && !loading && !error && (
            <>
              <div className="welcome-hero">
                <div>
                  <span className="badge badge--ok" style={{ marginBottom: '.55rem' }}>
                    {user?.rolLabel} · {user?.pg_role}
                  </span>
                  <h1 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.15rem)', marginBottom: '.35rem' }}>
                    ¡Bienvenido, {primerNombre}!
                  </h1>
                  <p style={{ margin: '0 0 1rem', color: 'rgba(14,20,16,.72)' }}>
                    Continúa explorando Venezuela, gestiona tus credenciales QR y consulta tu historial verificado en vivo.
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '.55rem' }}>
                    <Link to="/reportar-incidencia" className="btn btn--sm">
                      <span className="icon">report_problem</span> Reportar incidencia
                    </Link>
                    <Link to="/resenas" className="btn btn--forest btn--sm">
                      <span className="icon">rate_review</span> Escribir reseña
                    </Link>
                    <Link to="/pasaporte" className="btn btn--outline btn--sm">
                      <span className="icon">explore</span> Ver pasaporte
                    </Link>
                  </div>
                </div>
                <img
                  src={welcomeImg}
                  alt="Patrimonio venezolano"
                  className="welcome-hero__img"
                />
              </div>

              <div className="kpi-grid">
                <div className="kpi-card">
                  <span className="kpi-card__label">Rutas completadas</span>
                  <span className="kpi-card__value">{statsPasaporte.rutasCompletadas}</span>
                </div>
                <div className="kpi-card">
                  <span className="kpi-card__label">Hitos visitados</span>
                  <span className="kpi-card__value">{statsPasaporte.hitosVisitados}</span>
                </div>
                <div className="kpi-card">
                  <span className="kpi-card__label">Credenciales</span>
                  <span className="kpi-card__value">{credenciales.length}</span>
                </div>
                <div className="kpi-card">
                  <span className="kpi-card__label">Evaluaciones</span>
                  <span className="kpi-card__value">{evaluacionesCount}</span>
                </div>
              </div>

              <div style={{ display: 'grid', gap: '1.25rem' }}>
                <section aria-labelledby="planes-heading">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '.75rem' }}>
                    <h2 id="planes-heading" style={{ fontSize: '1.2rem' }}>Mis próximos planes</h2>
                    <Link to="/rutas" className="auth-link" style={{ fontSize: '.88rem' }}>
                      Ver todas →
                    </Link>
                  </div>
                  {proximaRuta ? (
                    <div className="plan-row">
                      <img src={proximaRuta.imagen || bgHero} alt={proximaRuta.nombre_ruta} />
                      <div>
                        <strong style={{ fontSize: '1.05rem' }}>{proximaRuta.nombre_ruta}</strong>
                        <p style={{ margin: '.2rem 0 0', fontSize: '.88rem', color: 'rgba(14,20,16,.68)' }}>
                          {proximaRuta.nombre_municipio}, {proximaRuta.nombre_estado} · {proximaRuta.duracion_estimada} min · Inicio {proximaRuta.mejor_horario_inicio}
                        </p>
                      </div>
                      <Link to="/rutas" className="btn btn--forest btn--sm">
                        Ver detalles
                      </Link>
                    </div>
                  ) : (
                    <EmptyState
                      title="Sin rutas sugeridas aún"
                      message="Explora el catálogo completo de rutas para armar tu próximo itinerario."
                      actionLabel="Ir a Rutas"
                      onAction={() => navigate('/rutas')}
                    />
                  )}
                </section>

                <section aria-labelledby="creds-heading">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '.75rem' }}>
                    <h2 id="creds-heading" style={{ fontSize: '1.2rem' }}>Tus credenciales</h2>
                    <Link to="/credenciales" className="auth-link" style={{ fontSize: '.88rem' }}>
                      Ir a credenciales →
                    </Link>
                  </div>
                  {credencialActiva ? (
                    <div className="qr-ticket">
                      <div>
                        <span className="badge badge--ok" style={{ marginBottom: '.4rem' }}>
                          {credencialActiva.estado_credencial}
                        </span>
                        <h3 style={{ fontSize: '1.1rem', marginBottom: '.2rem' }}>
                          {credencialActiva.experiencia_titulo ??
                            (credencialActiva.hitos ?? []).map((h) => h.nombre_hito).join(', ')}
                        </h3>
                        <p style={{ margin: 0, fontSize: '.88rem', color: 'rgba(14,20,16,.68)' }}>
                          Código: <strong>{credencialActiva.codigo_verificacion}</strong> · Visita:{' '}
                          {fmtDateTime(credencialActiva.fecha_hora_visita)} ·{' '}
                          {credencialActiva.nro_beneficiarios} beneficiarios
                        </p>
                      </div>
                      <div className="qr-box" title={`QR ${credencialActiva.codigo_verificacion}`} />
                    </div>
                  ) : (
                    <EmptyState
                      title="Sin credenciales registradas"
                      message={
                        user?.rol === 'institucion'
                          ? 'Las credenciales digitales aplican a visitantes, guías y comercios aliados.'
                          : 'Adquiere una credencial de acceso digital para visitar hitos o experiencias.'
                      }
                      actionLabel={user?.rol === 'visitante' ? 'Adquirir credencial' : undefined}
                      onAction={user?.rol === 'visitante' ? () => navigate('/credenciales') : undefined}
                    />
                  )}
                </section>
              </div>
            </>
          )}

          {/* SUBVISTA 2: EL PASAPORTE TURÍSTICO (RV-09) */}
          {tab === 'pasaporte' && !loading && !error && (
            <>
              <div style={{ marginBottom: '1.25rem' }}>
                <h1 style={{ fontSize: '1.7rem', marginBottom: '.25rem' }}>El pasaporte turístico (RV-09)</h1>
                <p style={{ margin: 0, color: 'rgba(14,20,16,.7)' }}>
                  Historial real de rutas completadas (<code>R13 COMPLETA</code>), pasos por hitos (<code>R32 PASA_POR</code>) y estado de evaluación.
                </p>
              </div>

              {user?.rol !== 'visitante' && user?.rol !== 'administrador' && (
                <StatusFeedback
                  type="empty"
                  title="Pasaporte disponible para Visitantes"
                  message={`Tu sesión actual es de «${user?.rolLabel}». El pasaporte registra recorridos de visitantes.`}
                />
              )}

              <div className="toolbar">
                <div className="toolbar__controls">
                  <label style={{ fontSize: '.85rem', fontWeight: 700 }}>
                    Desde:{' '}
                    <input
                      type="date"
                      className="select-pill"
                      value={desde}
                      onChange={(e) => setDesde(e.target.value)}
                    />
                  </label>
                  <label style={{ fontSize: '.85rem', fontWeight: 700 }}>
                    Hasta:{' '}
                    <input
                      type="date"
                      className="select-pill"
                      value={hasta}
                      onChange={(e) => setHasta(e.target.value)}
                    />
                  </label>
                </div>
                <button
                  type="button"
                  className="btn btn--outline btn--sm"
                  onClick={() => {
                    setDesde('2026-01-01');
                    setHasta('2026-12-31');
                  }}
                >
                  Restablecer rango
                </button>
              </div>

              <div className="kpi-grid">
                <div className="kpi-card">
                  <span className="kpi-card__label">Rutas completadas</span>
                  <span className="kpi-card__value">{statsPasaporte.rutasCompletadas}</span>
                </div>
                <div className="kpi-card">
                  <span className="kpi-card__label">Hitos visitados</span>
                  <span className="kpi-card__value">{statsPasaporte.hitosVisitados}</span>
                </div>
                <div className="kpi-card">
                  <span className="kpi-card__label">Estados visitados</span>
                  <span className="kpi-card__value">{statsPasaporte.estadosVisitados}</span>
                </div>
              </div>

              {recorridosUsuario.length === 0 ? (
                <EmptyState
                  title="No hay recorridos en ese rango de fechas"
                  message="Ajusta las fechas o inicia un recorrido en el módulo de Rutas."
                  actionLabel="Restablecer fechas"
                  onAction={() => {
                    setDesde('2026-01-01');
                    setHasta('2026-12-31');
                  }}
                />
              ) : (
                <div className="table-card" style={{ marginBottom: '1.5rem' }}>
                  <div className="table-scroll">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Ruta</th>
                          <th>Inicio</th>
                          <th>Fin</th>
                          <th>Duración real vs. estimada</th>
                          <th>Hitos</th>
                          <th>Evaluada</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recorridosUsuario.map((r) => (
                          <tr key={`${r.id_estado}-${r.id_municipio}-${r.id_ruta}-${r.fecha_hora_inicio}`}>
                            <td>
                              <strong>{r.nombre_ruta}</strong>
                              <div style={{ fontSize: '.8rem', color: 'rgba(14,20,16,.62)' }}>
                                {r.nombre_municipio}, {r.nombre_estado}
                              </div>
                            </td>
                            <td>{fmtDateTime(r.fecha_hora_inicio)}</td>
                            <td>
                              {r.fecha_hora_fin ? (
                                fmtDateTime(r.fecha_hora_fin)
                              ) : (
                                <span className="badge badge--warn">En curso</span>
                              )}
                            </td>
                            <td>
                              {r.duracion_real ? `${r.duracion_real} min` : '—'} / {r.duracion_estimada} min
                            </td>
                            <td>
                              {r.hitos_visitados} / {r.hitos_total}
                            </td>
                            <td>
                              {r.evaluada ? (
                                <span className="badge badge--ok">Sí</span>
                              ) : r.fecha_hora_fin ? (
                                <Link to="/resenas" className="auth-link">
                                  No · Evaluar
                                </Link>
                              ) : (
                                <span style={{ color: 'rgba(14,20,16,.5)' }}>Pendiente fin</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <h2 style={{ fontSize: '1.15rem', marginBottom: '.75rem' }}>
                Últimos pasos registrados por hitos (R32 PASA_POR)
              </h2>
              {pasosUsuario.length === 0 ? (
                <EmptyState
                  title="Sin pasos registrados en el rango"
                  message="No se encontraron registros en PASA_POR para este período."
                />
              ) : (
                <div className="table-card">
                  <div className="table-scroll">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Hito</th>
                          <th>Territorio</th>
                          <th>Fecha y hora de paso</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pasosUsuario.map((p) => (
                          <tr
                            key={`${p.id_estado}-${p.id_municipio}-${p.id_parroquia}-${p.id_hito}-${p.fecha_hora_paso}`}
                          >
                            <td><strong>{p.nombre_hito}</strong></td>
                            <td>{p.nombre_parroquia} · {p.nombre_municipio}, {p.nombre_estado}</td>
                            <td>{fmtDateTime(p.fecha_hora_paso)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}

          {/* SUBVISTA 3: MI PERFIL (W05 · RF-06, RF-07, RF-08, RF-09) */}
          {tab === 'perfil' && (
            <PerfilTab
              key={`${user?.rol ?? 'anon'}-${user?.identificador ?? ''}`}
              user={user}
              token={token}
              updateUser={updateUser}
              logout={logout}
              navigate={navigate}
            />
          )}

          {/* SUBVISTA 4: SEGURIDAD Y AUDITORÍA BD (Solo Administrador) */}
          {tab === 'seguridad' && user?.rol === 'administrador' && (
            <SeguridadAdminTab token={token} />
          )}
        </PanelShell>
      </div>
    </Layout>
  );
}
