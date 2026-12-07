// Módulo de Incidencias en Ruta y Bandeja Institucional (W22, W23 · RF-68 a RF-74 · RI1..RI7) | Autor: Andrés E. Gil B. (Equipo 9)
import { useEffect, useMemo, useState } from 'react';
import Layout from '../components/layout/Layout';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  StatusFeedback,
} from '../components/feedback/StatusFeedback';
import {
  catalogosApi,
  fmtDate,
  fmtTime,
  incidenciasApi,
  todayIso,
} from '../api/andresApi';
import { useAuth } from '../context/AuthContext';
import '../styles/views.css';
import '../styles/andres-modules.css';

const ESTADO_BADGE = {
  preliminar: 'badge--warn',
  activo: 'badge--ok',
  vencido: 'badge--danger',
  resuelto: 'badge--dark',
  rechazado: 'badge--danger',
};

const SEV_BADGE = {
  bajo: 'sev-bajo',
  medio: 'sev-medio',
  'crítico': 'sev-critico',
};

function hitoToKey(h) {
  return `${h.id_estado}|${h.id_municipio}|${h.id_parroquia}|${h.id_hito}`;
}

function parseHitoKey(key) {
  const [id_estado, id_municipio, id_parroquia, id_hito] = String(key)
    .split('|')
    .map(Number);
  return { id_estado, id_municipio, id_parroquia, id_hito };
}

function defaultResolucionIso() {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  return d.toISOString().slice(0, 10);
}

function normalizeIncidencia(row) {
  return {
    ...row,
    fecha_deteccion: fmtDate(row.fecha_deteccion),
    hora_deteccion: fmtTime(row.hora_deteccion),
    fecha_estimada_resolucion: fmtDate(row.fecha_estimada_resolucion),
    fecha_de_verificacion: fmtDate(row.fecha_de_verificacion),
    fecha_prorroga: fmtDate(row.fecha_prorroga),
    fecha_cierre: fmtDate(row.fecha_cierre),
    afectado: row.nombre_afectado ?? row.nombre_hito ?? row.nombre_via ?? 'Sin especificar',
    tipo_afectado_label: row.tipo_afectado === 'hito' ? 'Hito' : 'Vía',
    reportante: row.nombre_reportante ?? 'Autoridad / Usuario',
  };
}

export default function Incidencias({ initialTab = 'reportar' }) {
  const { user, token, loginDemoRole } = useAuth();
  const [tab, setTab] = useState(initialTab);
  const [reloadTick, setReloadTick] = useState(0);

  const reqKey = `${token ?? 'anon'}|${reloadTick}`;
  const [loadState, setLoadState] = useState({
    loadedKey: '',
    error: '',
    incidencias: [],
    hitos: [],
    vias: [],
  });

  const [feedback, setFeedback] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Formulario W22 (RF-68 / RF-70)
  const [editId, setEditId] = useState(null);
  const [tipoAfectado, setTipoAfectado] = useState('Hito');
  const [hitoKeySel, setHitoKeySel] = useState('');
  const [viaIdSel, setViaIdSel] = useState('');
  const [fechaDeteccion, setFechaDeteccion] = useState(() => todayIso());
  const [horaDeteccion, setHoraDeteccion] = useState('10:30');
  const [fechaResolucion, setFechaResolucion] = useState(() => defaultResolucionIso());
  const [severidad, setSeveridad] = useState('medio');
  const [narrativa, setNarrativa] = useState('');

  // Filtros y paginación para Alertas Activas (RF-69)
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('todas');
  const [filtroSev, setFiltroSev] = useState('todas');
  const [filtroTipo, setFiltroTipo] = useState('todos');
  const [sortBy, setSortBy] = useState('nro_de_reporte');
  const [sortDir, setSortDir] = useState('desc');
  const [pagina, setPagina] = useState(1);
  const POR_PAGINA = 6;

  // Bandeja Institucional (W23 · RF-71..73)
  const [bandejaEstado, setBandejaEstado] = useState('preliminar');
  const [seleccionId, setSeleccionId] = useState(null);
  const [sevRatificada, setSevRatificada] = useState('bajo');
  const [fechaVerif, setFechaVerif] = useState(() => todayIso());
  const [fechaProrroga, setFechaProrroga] = useState('');
  const [justProrroga, setJustProrroga] = useState('');
  const [fechaCierre, setFechaCierre] = useState(() => todayIso());

  const esInstitucion = user?.rol === 'institucion';
  const puedeReportar = ['visitante', 'guia', 'institucion'].includes(user?.rol);

  useEffect(() => {
    let cancelled = false;

    async function loadAll() {
      try {
        const [incRes, hitosList, viasList] = await Promise.all([
          incidenciasApi.list({ limit: 100 }, token),
          catalogosApi.hitos(),
          catalogosApi.vias(),
        ]);
        if (cancelled) return;

        const rows = (incRes?.data ?? []).map(normalizeIncidencia);
        setLoadState({
          loadedKey: reqKey,
          error: '',
          incidencias: rows,
          hitos: hitosList,
          vias: viasList,
        });
      } catch (err) {
        if (cancelled) return;
        setLoadState((prev) => ({
          ...prev,
          loadedKey: reqKey,
          error: err.message || 'No se pudieron cargar las incidencias desde PostgreSQL.',
        }));
      }
    }

    loadAll();
    return () => {
      cancelled = true;
    };
  }, [reqKey, token]);

  const loading = loadState.loadedKey !== reqKey;
  const { error, incidencias, hitos, vias } = loadState;

  const effectiveHitoKey =
    hitoKeySel || (hitos[0] ? hitoToKey(hitos[0]) : '');
  const effectiveViaId = viaIdSel || (vias[0] ? String(vias[0].id_via) : '');

  const recargar = () => {
    setLoadState((prev) => ({ ...prev, error: '' }));
    setReloadTick((t) => t + 1);
  };

  const handleTipoAfectado = (nuevoTipo) => {
    setTipoAfectado(nuevoTipo);
  };

  const handleSubmitReporte = async (e) => {
    e.preventDefault();
    setFeedback(null);

    if (!token || !puedeReportar) {
      setFeedback({
        type: 'error',
        title: 'Rol requerido para reportar (RF-68)',
        message:
          'Inicia sesión como Visitante, Guía Turístico o Institución Pública para registrar incidencias.',
      });
      return;
    }

    if (!narrativa.trim()) {
      setFeedback({
        type: 'error',
        title: 'Narrativa requerida',
        message: 'Describe el obstáculo o incidencia detectada.',
      });
      return;
    }
    if (fechaDeteccion > todayIso()) {
      setFeedback({
        type: 'error',
        title: 'Fecha de detección inválida',
        message: 'La fecha de detección no puede ser superior a la fecha de hoy.',
      });
      return;
    }
    if (fechaResolucion < fechaDeteccion) {
      setFeedback({
        type: 'error',
        title: 'Violación de RI3',
        message: 'La fecha estimada de resolución no puede ser anterior a la fecha de detección.',
      });
      return;
    }

    const targetPayload =
      tipoAfectado === 'Hito'
        ? parseHitoKey(effectiveHitoKey)
        : { id_via: Number(effectiveViaId) };

    const body = {
      ...targetPayload,
      fecha_deteccion: fechaDeteccion,
      hora_deteccion: horaDeteccion.length === 5 ? `${horaDeteccion}:00` : horaDeteccion,
      fecha_estimada_resolucion: fechaResolucion,
      nivel_de_severidad: severidad,
      narrativa: narrativa.trim(),
    };

    setSubmitting(true);
    try {
      if (editId) {
        await incidenciasApi.update(editId, body, token);
        setFeedback({
          type: 'success',
          title: `Incidencia #${editId} corregida en PostgreSQL (RF-70)`,
          message: 'Cambios guardados mientras permanece en estado preliminar.',
        });
        setEditId(null);
      } else {
        const res = await incidenciasApi.create(body, token);
        const created = res?.incidencia ?? res;
        const estadoIni = created?.estado_incidencia ?? (esInstitucion ? 'activo' : 'preliminar');
        setFeedback({
          type: 'success',
          title: `Reporte #${created?.nro_de_reporte} registrado (${estadoIni})`,
          message: esInstitucion
            ? 'Registrado directamente como «activo» por ser autoridad institucional (RI2).'
            : 'Registrado en estado «preliminar». Requiere verificación de una institución competente (RI1).',
        });
      }
      setNarrativa('');
      recargar();
    } catch (err) {
      setFeedback({
        type: 'error',
        title: 'No se pudo guardar el reporte',
        message: err.message || 'Error al registrar la incidencia en PostgreSQL.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const iniciarEdicion = (inc) => {
    setEditId(inc.nro_de_reporte);
    setTipoAfectado(inc.tipo_afectado_label);
    if (inc.tipo_afectado === 'hito' && inc.id_hito) {
      setHitoKeySel(hitoToKey(inc));
    } else if (inc.id_via) {
      setViaIdSel(String(inc.id_via));
    }
    setFechaDeteccion(inc.fecha_deteccion || todayIso());
    setHoraDeteccion(inc.hora_deteccion || '10:30');
    setFechaResolucion(inc.fecha_estimada_resolucion || defaultResolucionIso());
    setSeveridad(inc.nivel_de_severidad);
    setNarrativa(inc.narrativa);
    setTab('reportar');
  };

  const retirarPreliminar = async (nro) => {
    setFeedback(null);
    try {
      await incidenciasApi.remove(nro, token);
      if (editId === nro) {
        setEditId(null);
        setNarrativa('');
      }
      setFeedback({
        type: 'success',
        title: `Reporte #${nro} retirado (RF-74)`,
        message: 'La incidencia preliminar fue eliminada de PostgreSQL por su reportante.',
      });
      recargar();
    } catch (err) {
      setFeedback({
        type: 'error',
        title: 'No se pudo retirar el reporte',
        message: err.message || 'Solo el reportante autor puede retirar incidencias preliminares.',
      });
    }
  };

  const misIncidencias = useMemo(() => {
    if (!user?.id_reportante) return [];
    return incidencias.filter((i) => i.id_reportante === user.id_reportante);
  }, [incidencias, user]);

  // Filtrado y ordenamiento de Alertas (RF-69)
  const incidenciasFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return incidencias
      .filter((i) => {
        const matchQ =
          !q ||
          (i.narrativa ?? '').toLowerCase().includes(q) ||
          (i.afectado ?? '').toLowerCase().includes(q) ||
          (i.reportante ?? '').toLowerCase().includes(q) ||
          String(i.nro_de_reporte).includes(q);
        const matchEstado = filtroEstado === 'todas' || i.estado_incidencia === filtroEstado;
        const matchSev = filtroSev === 'todas' || i.nivel_de_severidad === filtroSev;
        const matchTipo = filtroTipo === 'todos' || i.tipo_afectado_label === filtroTipo;
        return matchQ && matchEstado && matchSev && matchTipo;
      })
      .sort((a, b) => {
        const va = a[sortBy];
        const vb = b[sortBy];
        if (typeof va === 'number') return sortDir === 'asc' ? va - vb : vb - va;
        return sortDir === 'asc'
          ? String(va ?? '').localeCompare(String(vb ?? ''))
          : String(vb ?? '').localeCompare(String(va ?? ''));
      });
  }, [incidencias, busqueda, filtroEstado, filtroSev, filtroTipo, sortBy, sortDir]);

  const totalPaginas = Math.max(1, Math.ceil(incidenciasFiltradas.length / POR_PAGINA));
  const paginadas = incidenciasFiltradas.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);

  const toggleSort = (col) => {
    if (sortBy === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(col);
      setSortDir('asc');
    }
  };

  // Bandeja Institucional
  const bandejaLista = useMemo(
    () =>
      incidencias.filter(
        (i) => bandejaEstado === 'todas' || i.estado_incidencia === bandejaEstado
      ),
    [incidencias, bandejaEstado]
  );

  const incidenciaSel =
    bandejaLista.find((i) => i.nro_de_reporte === seleccionId) ?? bandejaLista[0] ?? null;

  const verificarIncidencia = async (nuevoEstado) => {
    if (!incidenciaSel) return;
    setFeedback(null);
    if (fechaVerif < incidenciaSel.fecha_deteccion) {
      setFeedback({
        type: 'error',
        title: 'Violación de RI3',
        message: 'La fecha de verificación no puede ser anterior a la fecha de detección.',
      });
      return;
    }

    setSubmitting(true);
    try {
      await incidenciasApi.verificar(
        incidenciaSel.nro_de_reporte,
        {
          aprobar: nuevoEstado === 'activo',
          nivel_de_severidad: sevRatificada,
          fecha_de_verificacion: fechaVerif,
        },
        token
      );
      setFeedback({
        type: 'success',
        title: `Incidencia #${incidenciaSel.nro_de_reporte} → ${nuevoEstado}`,
        message: 'Verificación institucional ejecutada en PostgreSQL (sp_andres_verificar_incidencia).',
      });
      recargar();
    } catch (err) {
      setFeedback({
        type: 'error',
        title: 'Error de verificación institucional',
        message: err.message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const concederProrroga = async () => {
    if (!incidenciaSel) return;
    setFeedback(null);
    if (!fechaProrroga || !justProrroga.trim()) {
      setFeedback({
        type: 'error',
        title: 'Violación de RI7 / R33.12',
        message: 'La fecha de prórroga y la justificación son obligatorias juntas.',
      });
      return;
    }

    setSubmitting(true);
    try {
      await incidenciasApi.prorrogar(
        incidenciaSel.nro_de_reporte,
        {
          fecha_prorroga: fechaProrroga,
          justificacion_prorroga: justProrroga.trim(),
        },
        token
      );
      setJustProrroga('');
      setFeedback({
        type: 'success',
        title: `Prórroga concedida a #${incidenciaSel.nro_de_reporte} (RF-72)`,
        message: `Nuevo plazo vigente hasta ${fechaProrroga}.`,
      });
      recargar();
    } catch (err) {
      setFeedback({
        type: 'error',
        title: 'No se pudo conceder la prórroga',
        message: err.message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const cerrarIncidencia = async () => {
    if (!incidenciaSel) return;
    setFeedback(null);

    setSubmitting(true);
    try {
      await incidenciasApi.cerrar(
        incidenciaSel.nro_de_reporte,
        { fecha_cierre: fechaCierre },
        token
      );
      setFeedback({
        type: 'success',
        title: `Incidencia #${incidenciaSel.nro_de_reporte} cerrada formalmente (RI5)`,
        message: 'Estado actualizado a «resuelto» mediante sp_andres_cerrar_incidencia.',
      });
      recargar();
    } catch (err) {
      setFeedback({
        type: 'error',
        title: 'No se pudo cerrar la incidencia',
        message: err.message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const ejecutarVencimientos = async () => {
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await incidenciasApi.vencer(token);
      setFeedback({
        type: 'success',
        title: 'Actualización de vencimientos ejecutada (RI4b)',
        message: `Incidencias marcadas como vencidas: ${res.actualizadas ?? 0}.`,
      });
      recargar();
    } catch (err) {
      setFeedback({
        type: 'error',
        title: 'No se pudo actualizar vencimientos',
        message: err.message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const activarInstitucionDemo = async () => {
    try {
      await loginDemoRole('institucion');
      setFeedback({
        type: 'success',
        title: 'Sesión institucional activada',
        message: 'Autenticado contra PostgreSQL como Institución Pública.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        title: 'No se pudo activar la sesión demo',
        message: err.message,
      });
    }
  };

  return (
    <Layout>
      <div className="wrap">
        <section className="page-banner" aria-labelledby="inc-heading">
          <div className="page-banner__content">
            <h1 id="inc-heading" className="page-banner__title">
              Incidencias y alertas en ruta
            </h1>
            <p className="page-banner__sub">
              Ayúdanos a mantener nuestras rutas seguras · Ciclo de vida verificado en PostgreSQL (R33 · RI1–RI7)
            </p>
          </div>
          <svg className="page-banner__wave" viewBox="0 0 360 110" fill="none" aria-hidden="true">
            <path
              d="M10 85 C 75 15, 145 15, 200 75 C 250 120, 300 40, 355 55"
              stroke="#E9C59F"
              strokeWidth="10"
              strokeLinecap="round"
            />
          </svg>
        </section>

        <div className="tabs-bar" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'reportar'}
            className={`tab-btn${tab === 'reportar' ? ' is-active' : ''}`}
            onClick={() => setTab('reportar')}
          >
            Reportar incidencia (W22)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'alertas'}
            className={`tab-btn${tab === 'alertas' ? ' is-active' : ''}`}
            onClick={() => setTab('alertas')}
          >
            Alertas activas y catálogo ({incidencias.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'bandeja'}
            className={`tab-btn${tab === 'bandeja' ? ' is-active' : ''}`}
            onClick={() => setTab('bandeja')}
          >
            Bandeja institucional (W23)
          </button>
        </div>

        {feedback && (
          <StatusFeedback
            type={feedback.type}
            title={feedback.title}
            message={feedback.message}
          />
        )}

        {loading && <LoadingState message="Consultando incidencias, hitos y vías en PostgreSQL..." />}
        {!loading && error && (
          <ErrorState title="Error al cargar incidencias" message={error} onRetry={recargar} />
        )}

        {/* TAB 1: REPORTAR INCIDENCIA (W22) */}
        {!loading && !error && tab === 'reportar' && (
          <div className="two-col-panel">
            <form onSubmit={handleSubmitReporte} className="filter-panel" noValidate>
              <h2 style={{ fontSize: '1.35rem', marginBottom: '.4rem' }}>
                {editId ? `Corregir reporte preliminar #${editId}` : 'Reportar incidencia (RF-68)'}
              </h2>
              <p style={{ margin: '0 0 1.1rem', fontSize: '.88rem', color: 'rgba(14,20,16,.7)' }}>
                Afecta exactamente a un hito o a un tramo de vía (<code>R33.11 / RI6</code>).
              </p>

              {!puedeReportar && (
                <StatusFeedback
                  type="empty"
                  title="Inicia sesión para reportar (RF-68)"
                  message={`Tu sesión actual (${user?.rolLabel ?? 'Invitado'}) es de solo lectura aquí. Requiere rol Visitante, Guía o Institución.`}
                />
              )}

              <div className="form-field">
                <label>Afectado * (uno solo — XOR)</label>
                <div className="role-tabs" style={{ marginBottom: '.25rem' }}>
                  {['Hito', 'Vía'].map((t) => (
                    <button
                      key={t}
                      type="button"
                      className={`role-tab${tipoAfectado === t ? ' is-active' : ''}`}
                      onClick={() => handleTipoAfectado(t)}
                    >
                      {t === 'Hito' ? 'Hito turístico' : 'Tramo de vía'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-field">
                <label>{tipoAfectado === 'Hito' ? 'Hito afectado *' : 'Vía afectada *'}</label>
                {tipoAfectado === 'Hito' ? (
                  <select
                    className="input-field"
                    value={effectiveHitoKey}
                    onChange={(e) => setHitoKeySel(e.target.value)}
                  >
                    {hitos.map((h) => (
                      <option key={hitoToKey(h)} value={hitoToKey(h)}>
                        {h.nombre_hito} ({h.nombre_estado})
                      </option>
                    ))}
                  </select>
                ) : (
                  <select
                    className="input-field"
                    value={effectiveViaId}
                    onChange={(e) => setViaIdSel(e.target.value)}
                  >
                    {vias.map((v) => (
                      <option key={v.id_via} value={String(v.id_via)}>
                        {v.nombre_via} ({v.estado_transitabilidad})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="form-grid">
                <div className="form-field">
                  <label>Fecha de detección *</label>
                  <input
                    type="date"
                    className="input-field"
                    value={fechaDeteccion}
                    max={todayIso()}
                    onChange={(e) => setFechaDeteccion(e.target.value)}
                    required
                  />
                </div>
                <div className="form-field">
                  <label>Hora de detección *</label>
                  <input
                    type="time"
                    className="input-field"
                    value={horaDeteccion}
                    onChange={(e) => setHoraDeteccion(e.target.value)}
                    required
                  />
                </div>
                <div className="form-field">
                  <label>Resolución estimada * (RI3)</label>
                  <input
                    type="date"
                    className="input-field"
                    value={fechaResolucion}
                    onChange={(e) => setFechaResolucion(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-field">
                <label>Nivel de severidad * (RD8)</label>
                <div className="role-tabs" style={{ marginBottom: 0 }}>
                  {['bajo', 'medio', 'crítico'].map((s) => (
                    <button
                      key={s}
                      type="button"
                      className={`role-tab${severidad === s ? ' is-active' : ''}`}
                      onClick={() => setSeveridad(s)}
                    >
                      {s.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-field">
                <label>Narrativa del evento *</label>
                <textarea
                  rows="3"
                  className="input-field"
                  value={narrativa}
                  onChange={(e) => setNarrativa(e.target.value)}
                  placeholder="Describe qué ocurre en el lugar o tramo de vía..."
                  required
                />
              </div>

              <div className="auth-rule-note" style={{ margin: '0 0 1rem' }}>
                <strong>Regla RI1 / RI2:</strong> Si reporta un visitante o guía queda en <strong>preliminar</strong> hasta verificación institucional. Si reporta una institución queda <strong>activo</strong>.
              </div>

              <div style={{ display: 'flex', gap: '.65rem' }}>
                {editId && (
                  <button
                    type="button"
                    className="btn btn--outline"
                    onClick={() => {
                      setEditId(null);
                      setNarrativa('');
                    }}
                  >
                    Cancelar edición
                  </button>
                )}
                <button
                  type="submit"
                  className="btn btn--forest"
                  disabled={submitting || !puedeReportar}
                >
                  <span className="icon">send</span>
                  {submitting ? 'Guardando...' : editId ? 'Guardar corrección' : 'Enviar reporte'}
                </button>
              </div>
            </form>

            {/* Panel lateral: Mis incidencias */}
            <aside className="filter-panel">
              <h2 style={{ fontSize: '1.2rem', marginBottom: '.85rem' }}>
                Mis incidencias recientes (RF-70 / RF-74)
              </h2>
              {misIncidencias.length === 0 ? (
                <EmptyState
                  title="Sin reportes propios aún"
                  message="Los reportes que registres con tu cuenta aparecerán aquí para corregir o retirar mientras estén preliminares."
                />
              ) : (
                <div style={{ display: 'grid', gap: '.75rem' }}>
                  {misIncidencias.slice(0, 6).map((inc) => (
                    <div
                      key={inc.nro_de_reporte}
                      style={{
                        padding: '.85rem 1rem',
                        background: '#fff',
                        borderRadius: '14px',
                        border: '1px solid rgba(14,20,16,.1)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '.5rem', marginBottom: '.35rem' }}>
                        <strong>#{inc.nro_de_reporte} · {inc.afectado}</strong>
                        <span className={`badge ${ESTADO_BADGE[inc.estado_incidencia]}`}>
                          {inc.estado_incidencia}
                        </span>
                      </div>
                      <p style={{ margin: '0 0 .55rem', fontSize: '.86rem', color: 'rgba(14,20,16,.75)' }}>
                        {inc.narrativa}
                      </p>
                      {inc.estado_incidencia === 'preliminar' && user?.rol !== 'institucion' && (
                        <div style={{ display: 'flex', gap: '.5rem' }}>
                          <button
                            type="button"
                            className="btn btn--outline btn--sm"
                            onClick={() => iniciarEdicion(inc)}
                          >
                            Corregir
                          </button>
                          <button
                            type="button"
                            className="btn btn--outline btn--sm"
                            style={{ color: '#991b1b', borderColor: '#991b1b' }}
                            onClick={() => retirarPreliminar(inc.nro_de_reporte)}
                          >
                            Retirar
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </aside>
          </div>
        )}

        {/* TAB 2: ALERTAS ACTIVAS Y CATÁLOGO (RF-69) */}
        {!loading && !error && tab === 'alertas' && (
          <>
            <div className="toolbar">
              <div className="toolbar__search">
                <span className="icon">search</span>
                <input
                  type="search"
                  value={busqueda}
                  onChange={(e) => {
                    setBusqueda(e.target.value);
                    setPagina(1);
                  }}
                  placeholder="Buscar por afectado, narrativa, reportante o # reporte..."
                />
              </div>

              <div className="toolbar__controls">
                <select
                  className="select-pill"
                  value={filtroEstado}
                  onChange={(e) => {
                    setFiltroEstado(e.target.value);
                    setPagina(1);
                  }}
                >
                  <option value="todas">Estado: Todos</option>
                  <option value="activo">Activo</option>
                  <option value="preliminar">Preliminar</option>
                  <option value="vencido">Vencido</option>
                  <option value="resuelto">Resuelto</option>
                  <option value="rechazado">Rechazado</option>
                </select>

                <select
                  className="select-pill"
                  value={filtroSev}
                  onChange={(e) => {
                    setFiltroSev(e.target.value);
                    setPagina(1);
                  }}
                >
                  <option value="todas">Severidad: Todas</option>
                  <option value="crítico">Crítico</option>
                  <option value="medio">Medio</option>
                  <option value="bajo">Bajo</option>
                </select>

                <select
                  className="select-pill"
                  value={filtroTipo}
                  onChange={(e) => {
                    setFiltroTipo(e.target.value);
                    setPagina(1);
                  }}
                >
                  <option value="todos">Tipo: Hito y Vía</option>
                  <option value="Hito">Solo Hitos</option>
                  <option value="Vía">Solo Vías</option>
                </select>
              </div>
            </div>

            {paginadas.length === 0 ? (
              <EmptyState
                title="No hay incidencias que coincidan"
                message="Prueba limpiando los filtros de búsqueda."
                actionLabel="Limpiar filtros"
                onAction={() => {
                  setBusqueda('');
                  setFiltroEstado('todas');
                  setFiltroSev('todas');
                  setFiltroTipo('todos');
                }}
              />
            ) : (
              <div className="table-card">
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th className="is-sortable" onClick={() => toggleSort('nro_de_reporte')}>
                          N.º {sortBy === 'nro_de_reporte' ? (sortDir === 'asc' ? '▲' : '▼') : '↕'}
                        </th>
                        <th>Afectado</th>
                        <th>Narrativa</th>
                        <th className="is-sortable" onClick={() => toggleSort('nivel_de_severidad')}>
                          Severidad {sortBy === 'nivel_de_severidad' ? (sortDir === 'asc' ? '▲' : '▼') : '↕'}
                        </th>
                        <th className="is-sortable" onClick={() => toggleSort('estado_incidencia')}>
                          Estado {sortBy === 'estado_incidencia' ? (sortDir === 'asc' ? '▲' : '▼') : '↕'}
                        </th>
                        <th className="is-sortable" onClick={() => toggleSort('fecha_deteccion')}>
                          Detección / Plazo
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginadas.map((inc) => (
                        <tr key={inc.nro_de_reporte}>
                          <td><strong>#{inc.nro_de_reporte}</strong></td>
                          <td>
                            <span className="badge badge--dark" style={{ marginRight: '.4rem' }}>
                              {inc.tipo_afectado_label}
                            </span>
                            <strong>{inc.afectado}</strong>
                          </td>
                          <td>{inc.narrativa}</td>
                          <td>
                            <span className={`badge ${SEV_BADGE[inc.nivel_de_severidad]}`}>
                              {inc.nivel_de_severidad}
                            </span>
                          </td>
                          <td>
                            <span className={`badge ${ESTADO_BADGE[inc.estado_incidencia]}`}>
                              {inc.estado_incidencia}
                            </span>
                          </td>
                          <td>
                            <div>{inc.fecha_deteccion}</div>
                            <small style={{ color: 'rgba(14,20,16,.62)' }}>
                              Resolución: {inc.fecha_prorroga ? `${inc.fecha_prorroga} (prórroga)` : inc.fecha_estimada_resolucion}
                            </small>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="pagination">
                  <span>
                    Mostrando <strong>{paginadas.length}</strong> de <strong>{incidenciasFiltradas.length}</strong> incidencias
                  </span>
                  <div className="pagination__btns">
                    <button
                      type="button"
                      className="page-btn"
                      disabled={pagina === 1}
                      onClick={() => setPagina((p) => p - 1)}
                    >
                      ‹
                    </button>
                    {Array.from({ length: totalPaginas }, (_, i) => i + 1).map((n) => (
                      <button
                        key={n}
                        type="button"
                        className={`page-btn${pagina === n ? ' is-active' : ''}`}
                        onClick={() => setPagina(n)}
                      >
                        {n}
                      </button>
                    ))}
                    <button
                      type="button"
                      className="page-btn"
                      disabled={pagina === totalPaginas}
                      onClick={() => setPagina((p) => p + 1)}
                    >
                      ›
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* TAB 3: BANDEJA INSTITUCIONAL (W23 · RF-71..73) */}
        {!loading && !error && tab === 'bandeja' && (
          <>
            {!esInstitucion && (
              <StatusFeedback
                type="empty"
                title="Vista exclusiva del rol Institución (W23)"
                message={`Actualmente estás conectado como «${user?.rolLabel ?? 'Invitado'}». Activa una sesión Institución para ejecutar verificación, prórrogas y cierre.`}
                actionLabel="Iniciar como Institución (BD real)"
                onAction={activarInstitucionDemo}
              />
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '.85rem' }}>
              <button
                type="button"
                className="btn btn--outline btn--sm"
                disabled={submitting || (!esInstitucion && user?.rol !== 'administrador')}
                onClick={ejecutarVencimientos}
              >
                <span className="icon">update</span> Actualizar vencimientos (RI4b)
              </button>
            </div>

            <div className="two-col-panel">
              <div className="table-card">
                <div style={{ padding: '.85rem 1rem', background: 'var(--c-sand-soft)' }}>
                  <div className="role-tabs" style={{ marginBottom: 0 }}>
                    {['preliminar', 'activo', 'vencido', 'resuelto', 'todas'].map((est) => (
                      <button
                        key={est}
                        type="button"
                        className={`role-tab${bandejaEstado === est ? ' is-active' : ''}`}
                        onClick={() => setBandejaEstado(est)}
                      >
                        {est}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>N.º</th>
                        <th>Afectado</th>
                        <th>Severidad</th>
                        <th>Reportante</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bandejaLista.map((inc) => (
                        <tr
                          key={inc.nro_de_reporte}
                          onClick={() => {
                            setSeleccionId(inc.nro_de_reporte);
                            setSevRatificada(inc.nivel_de_severidad);
                          }}
                          style={{
                            cursor: 'pointer',
                            background:
                              incidenciaSel?.nro_de_reporte === inc.nro_de_reporte
                                ? 'rgba(30,51,34,.08)'
                                : undefined,
                          }}
                        >
                          <td><strong>#{inc.nro_de_reporte}</strong></td>
                          <td>{inc.tipo_afectado_label}: {inc.afectado}</td>
                          <td>
                            <span className={`badge ${SEV_BADGE[inc.nivel_de_severidad]}`}>
                              {inc.nivel_de_severidad}
                            </span>
                          </td>
                          <td>{inc.reportante}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="filter-panel">
                {!incidenciaSel ? (
                  <EmptyState title="Sin incidencias en ese estado" message="Selecciona otro estado en la bandeja." />
                ) : (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '.65rem' }}>
                      <h2 style={{ fontSize: '1.2rem' }}>
                        N.º {incidenciaSel.nro_de_reporte} · {incidenciaSel.afectado}
                      </h2>
                      <span className={`badge ${ESTADO_BADGE[incidenciaSel.estado_incidencia]}`}>
                        {incidenciaSel.estado_incidencia}
                      </span>
                    </div>
                    <p style={{ margin: '0 0 1rem', fontSize: '.9rem' }}>
                      «{incidenciaSel.narrativa}» · Detección: {incidenciaSel.fecha_deteccion} · Estimada: {incidenciaSel.fecha_estimada_resolucion}
                    </p>

                    <div className="inst-steps">
                      <div
                        className={`inst-step${
                          incidenciaSel.estado_incidencia !== 'preliminar' ? ' is-disabled' : ''
                        }`}
                      >
                        <h4>
                          1 · Verificar (VERIFICA · RF-71)
                          {incidenciaSel.estado_incidencia !== 'preliminar' && (
                            <span style={{ fontWeight: 400, marginLeft: '.45rem', textTransform: 'none' }}>
                              — Solo aplica en estado preliminar
                            </span>
                          )}
                        </h4>
                        <div className="form-grid">
                          <div className="form-field" style={{ marginBottom: '.5rem' }}>
                            <label>Severidad ratificada</label>
                            <select
                              className="input-field"
                              value={sevRatificada}
                              onChange={(e) => setSevRatificada(e.target.value)}
                              disabled={incidenciaSel.estado_incidencia !== 'preliminar'}
                            >
                              <option value="bajo">Bajo</option>
                              <option value="medio">Medio</option>
                              <option value="crítico">Crítico</option>
                            </select>
                          </div>
                          <div className="form-field" style={{ marginBottom: '.5rem' }}>
                            <label>Fecha verificación</label>
                            <input
                              type="date"
                              className="input-field"
                              value={fechaVerif}
                              onChange={(e) => setFechaVerif(e.target.value)}
                              disabled={incidenciaSel.estado_incidencia !== 'preliminar'}
                            />
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: '.5rem' }}>
                          <button
                            type="button"
                            className="btn btn--forest btn--sm"
                            disabled={submitting || !esInstitucion || incidenciaSel.estado_incidencia !== 'preliminar'}
                            onClick={() => verificarIncidencia('activo')}
                          >
                            Confirmar (Activo)
                          </button>
                          <button
                            type="button"
                            className="btn btn--outline btn--sm"
                            disabled={submitting || !esInstitucion || incidenciaSel.estado_incidencia !== 'preliminar'}
                            onClick={() => verificarIncidencia('rechazado')}
                          >
                            Rechazar
                          </button>
                        </div>
                      </div>

                      <div
                        className={`inst-step${
                          !['activo', 'vencido'].includes(incidenciaSel.estado_incidencia)
                            ? ' is-disabled'
                            : ''
                        }`}
                      >
                        <h4>
                          2 · Prórroga (activo o vencido · RF-72 / RI7)
                          {!['activo', 'vencido'].includes(incidenciaSel.estado_incidencia) && (
                            <span style={{ fontWeight: 400, marginLeft: '.45rem', textTransform: 'none' }}>
                              — No disponible en este estado
                            </span>
                          )}
                        </h4>
                        <div className="form-grid">
                          <div className="form-field" style={{ marginBottom: '.5rem' }}>
                            <label>Fecha prórroga</label>
                            <input
                              type="date"
                              className="input-field"
                              value={fechaProrroga}
                              onChange={(e) => setFechaProrroga(e.target.value)}
                              disabled={!['activo', 'vencido'].includes(incidenciaSel.estado_incidencia)}
                            />
                          </div>
                          <div className="form-field" style={{ marginBottom: '.5rem' }}>
                            <label>Justificación *</label>
                            <input
                              type="text"
                              className="input-field"
                              value={justProrroga}
                              onChange={(e) => setJustProrroga(e.target.value)}
                              placeholder="Motivo oficial..."
                              disabled={!['activo', 'vencido'].includes(incidenciaSel.estado_incidencia)}
                            />
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn--outline btn--sm"
                          disabled={
                            submitting ||
                            !esInstitucion ||
                            !['activo', 'vencido'].includes(incidenciaSel.estado_incidencia)
                          }
                          onClick={concederProrroga}
                        >
                          Conceder prórroga
                        </button>
                      </div>

                      <div
                        className={`inst-step${
                          !['activo', 'vencido'].includes(incidenciaSel.estado_incidencia)
                            ? ' is-disabled'
                            : ''
                        }`}
                      >
                        <h4>
                          3 · Cierre formal (CIERRA · RF-73 / RI5)
                          {!['activo', 'vencido'].includes(incidenciaSel.estado_incidencia) && (
                            <span style={{ fontWeight: 400, marginLeft: '.45rem', textTransform: 'none' }}>
                              — No disponible en este estado
                            </span>
                          )}
                        </h4>
                        <div style={{ display: 'flex', gap: '.65rem', alignItems: 'center', flexWrap: 'wrap' }}>
                          <input
                            type="date"
                            className="input-field"
                            value={fechaCierre}
                            onChange={(e) => setFechaCierre(e.target.value)}
                            disabled={!['activo', 'vencido'].includes(incidenciaSel.estado_incidencia)}
                          />
                          <button
                            type="button"
                            className="btn btn--forest btn--sm"
                            disabled={submitting || !esInstitucion || !['activo', 'vencido'].includes(incidenciaSel.estado_incidencia)}
                            onClick={cerrarIncidencia}
                          >
                            Cerrar incidencia (Resuelto)
                          </button>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </Layout>
  );
}
