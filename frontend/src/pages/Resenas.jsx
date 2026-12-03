// Módulo de Evaluaciones de Experiencia y Moderación (W24, W25 · RF-75 a RF-79 · RV1..RV3) | Autor: Andrés E. Gil B. (Equipo 9)
import { useEffect, useMemo, useState } from 'react';
import Layout from '../components/layout/Layout';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  StatusFeedback,
} from '../components/feedback/StatusFeedback';
import { evaluacionesApi, fmtDate, fmtDateTime } from '../api/andresApi';
import { useAuth } from '../context/AuthContext';
import '../styles/views.css';
import '../styles/andres-modules.css';

function rutaToKey(r) {
  return `${r.id_estado}|${r.id_municipio}|${r.id_ruta}`;
}

function parseRutaKey(key) {
  const [id_estado_ruta, id_municipio_ruta, id_ruta] = String(key)
    .split('|')
    .map(Number);
  return { id_estado_ruta, id_municipio_ruta, id_ruta };
}

function hitoToKey(h) {
  return `${h.id_estado}|${h.id_municipio}|${h.id_parroquia}|${h.id_hito}`;
}

function parseHitoKey(key) {
  const [id_estado_hito, id_municipio_hito, id_parroquia, id_hito] = String(key)
    .split('|')
    .map(Number);
  return { id_estado_hito, id_municipio_hito, id_parroquia, id_hito };
}

function normalizeEvaluacion(ev) {
  return {
    ...ev,
    tipo_objeto: ev.tipo_objetivo === 'ruta' ? 'Ruta' : 'Hito',
    objeto: ev.nombre_objetivo ?? ev.nombre_ruta ?? ev.nombre_hito ?? 'Sin especificar',
    visitante: ev.autor_nombre ?? 'Visitante',
    pais_de_origen: ev.autor_pais ?? 'Venezuela',
    fecha_emision: fmtDate(ev.fecha_emision),
  };
}

function StarPicker({ value, onChange, label }) {
  return (
    <div className="star-picker" role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          className={`star-btn${n <= value ? ' is-on' : ''}`}
          onClick={() => onChange(n)}
          aria-label={`${n} estrellas`}
        >
          <span className="icon">star</span>
        </button>
      ))}
    </div>
  );
}

export default function Resenas() {
  const { user, token, loginDemoRole } = useAuth();
  const [tab, setTab] = useState('emitir');
  const [reloadTick, setReloadTick] = useState(0);

  const reqKey = `${user?.rol ?? 'anon'}|${user?.id_visitante ?? ''}|${token ?? ''}|${reloadTick}`;
  const [loadState, setLoadState] = useState({
    loadedKey: '',
    error: '',
    evaluaciones: [],
    rutasElegibles: [],
    hitosElegibles: [],
  });

  const [feedback, setFeedback] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Formulario W24 (RF-75 / RF-77)
  const [editCodigo, setEditCodigo] = useState(null);
  const [tipoObjeto, setTipoObjeto] = useState('Ruta');
  const [rutaKeySel, setRutaKeySel] = useState('');
  const [hitoKeySel, setHitoKeySel] = useState('');
  const [calificacion, setCalificacion] = useState(5);
  const [seguridad, setSeguridad] = useState(4);
  const [opinion, setOpinion] = useState('');

  // Explorador comunidad (RF-76)
  const [busqueda, setBusqueda] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('todos');
  const [filtroMinEstrellas, setFiltroMinEstrellas] = useState(1);

  // Moderación Admin (W25 · RF-79)
  const [modFiltroTipo, setModFiltroTipo] = useState('todos');

  useEffect(() => {
    let cancelled = false;

    async function loadAll() {
      try {
        const [evalRes, elegRes] = await Promise.all([
          evaluacionesApi.list({ limit: 100 }, token),
          user?.rol === 'visitante' && token
            ? evaluacionesApi.elegibles(token)
            : Promise.resolve({ rutas: [], hitos: [] }),
        ]);

        if (cancelled) return;

        setLoadState({
          loadedKey: reqKey,
          error: '',
          evaluaciones: (evalRes?.data ?? []).map(normalizeEvaluacion),
          rutasElegibles: elegRes?.rutas ?? [],
          hitosElegibles: elegRes?.hitos ?? [],
        });
      } catch (err) {
        if (cancelled) return;
        setLoadState((prev) => ({
          ...prev,
          loadedKey: reqKey,
          error: err.message || 'No se pudieron cargar las evaluaciones desde PostgreSQL.',
        }));
      }
    }

    loadAll();
    return () => {
      cancelled = true;
    };
  }, [reqKey, token, user]);

  const loading = loadState.loadedKey !== reqKey;
  const { error, evaluaciones, rutasElegibles, hitosElegibles } = loadState;

  const effectiveRutaKey = rutaKeySel || (rutasElegibles[0] ? rutaToKey(rutasElegibles[0]) : '');
  const effectiveHitoKey = hitoKeySel || (hitosElegibles[0] ? hitoToKey(hitosElegibles[0]) : '');

  const recargar = () => {
    setLoadState((prev) => ({ ...prev, error: '' }));
    setReloadTick((t) => t + 1);
  };

  const esVisitante = user?.rol === 'visitante';
  const esAdmin = user?.rol === 'administrador';

  const misEvaluaciones = useMemo(() => {
    if (!user?.id_visitante) return [];
    return evaluaciones.filter((ev) => ev.id_visitante === user.id_visitante);
  }, [evaluaciones, user]);

  const tieneElegibleActual =
    tipoObjeto === 'Ruta' ? Boolean(effectiveRutaKey) : Boolean(effectiveHitoKey);

  const handleCambiarTipo = (nuevoTipo) => {
    setTipoObjeto(nuevoTipo);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);

    if (!esVisitante || !token) {
      setFeedback({
        type: 'error',
        title: 'Rol Visitante requerido (RF-75)',
        message: 'Solo los Visitantes con sesión iniciada pueden emitir o editar evaluaciones.',
      });
      return;
    }

    if (!editCodigo && !tieneElegibleActual) {
      setFeedback({
        type: 'error',
        title: 'Violación de RV2 / RV2b',
        message:
          'Solo puedes evaluar rutas finalizadas en COMPLETA o hitos con paso registrado en PASA_POR.',
      });
      return;
    }

    if (!opinion.trim()) {
      setFeedback({
        type: 'error',
        title: 'Opinión requerida',
        message: 'Escribe tu experiencia detallada antes de publicar.',
      });
      return;
    }

    setSubmitting(true);
    try {
      if (editCodigo) {
        await evaluacionesApi.update(
          editCodigo,
          {
            calificacion,
            seguridad_percibida: seguridad,
            opinion: opinion.trim(),
          },
          token
        );
        setFeedback({
          type: 'success',
          title: `Reseña ${editCodigo} actualizada en PostgreSQL (RF-77)`,
          message: 'Cambios guardados manteniendo marca_verificada_recorr = TRUE.',
        });
        setEditCodigo(null);
      } else {
        const objetivo =
          tipoObjeto === 'Ruta'
            ? parseRutaKey(effectiveRutaKey)
            : parseHitoKey(effectiveHitoKey);
        const res = await evaluacionesApi.create(
          {
            ...objetivo,
            calificacion,
            seguridad_percibida: seguridad,
            opinion: opinion.trim(),
          },
          token
        );
        const cod = res?.evaluacion?.codigo_resena ?? '';
        setFeedback({
          type: 'success',
          title: `Evaluación ${cod} publicada en PostgreSQL (RF-75 · RV2/RV3)`,
          message: 'Recorrido efectivo verificado por trigger en BD. Ya es visible para la comunidad.',
        });
      }
      setOpinion('');
      recargar();
    } catch (err) {
      setFeedback({
        type: 'error',
        title: 'No se pudo guardar la evaluación',
        message: err.message || 'Error validando reglas RV1–RV3 en PostgreSQL.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const cargarEdicion = (ev) => {
    setEditCodigo(ev.codigo_resena);
    setTipoObjeto(ev.tipo_objeto);
    if (ev.tipo_objetivo === 'ruta' && ev.id_ruta) {
      setRutaKeySel(`${ev.id_estado_ruta}|${ev.id_municipio_ruta}|${ev.id_ruta}`);
    } else if (ev.id_hito) {
      setHitoKeySel(`${ev.id_estado_hito}|${ev.id_municipio_hito}|${ev.id_parroquia}|${ev.id_hito}`);
    }
    setCalificacion(ev.calificacion);
    setSeguridad(ev.seguridad_percibida);
    setOpinion(ev.opinion);
    setTab('emitir');
  };

  const eliminarResena = async (codigo, modoAdmin = false) => {
    setFeedback(null);
    setSubmitting(true);
    try {
      await evaluacionesApi.remove(codigo, token);
      if (editCodigo === codigo) {
        setEditCodigo(null);
        setOpinion('');
      }
      setFeedback({
        type: 'success',
        title: `Evaluación ${codigo} eliminada (${modoAdmin ? 'RF-79 Moderación' : 'RF-78'})`,
        message: 'La reseña fue eliminada de PostgreSQL.',
      });
      recargar();
    } catch (err) {
      setFeedback({
        type: 'error',
        title: 'No se pudo eliminar la evaluación',
        message: err.message || 'Verifica tus permisos sobre esta reseña.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const resenasVisibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return evaluaciones.filter((e) => {
      const matchTipo = filtroTipo === 'todos' || e.tipo_objeto === filtroTipo;
      const matchMin = e.calificacion >= filtroMinEstrellas;
      const matchQ =
        !q ||
        e.objeto.toLowerCase().includes(q) ||
        e.opinion.toLowerCase().includes(q) ||
        e.visitante.toLowerCase().includes(q);
      return matchTipo && matchMin && matchQ;
    });
  }, [evaluaciones, busqueda, filtroTipo, filtroMinEstrellas]);

  const promCalif = resenasVisibles.length
    ? (resenasVisibles.reduce((a, b) => a + b.calificacion, 0) / resenasVisibles.length).toFixed(1)
    : '—';
  const promSeg = resenasVisibles.length
    ? (
        resenasVisibles.reduce((a, b) => a + b.seguridad_percibida, 0) /
        resenasVisibles.length
      ).toFixed(1)
    : '—';

  const listaModeracion = useMemo(
    () =>
      evaluaciones.filter(
        (e) => modFiltroTipo === 'todos' || e.tipo_objeto === modFiltroTipo
      ),
    [evaluaciones, modFiltroTipo]
  );

  const activarAdminDemo = async () => {
    try {
      await loginDemoRole('administrador');
      setFeedback({
        type: 'success',
        title: 'Sesión administrativa activada',
        message: 'Autenticado contra PostgreSQL como ADMIN-RV-01.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        title: 'Error de autenticación',
        message: err.message,
      });
    }
  };

  return (
    <Layout>
      <div className="wrap">
        <section className="page-banner" aria-labelledby="resenas-heading">
          <div className="page-banner__content">
            <h1 id="resenas-heading" className="page-banner__title">
              Reseñas y evaluaciones
            </h1>
            <p className="page-banner__sub">
              Opiniones verificadas por recorrido o paso registrado en PostgreSQL (R34 · RV1, RV2, RV3)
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
            className={`tab-btn${tab === 'emitir' ? ' is-active' : ''}`}
            onClick={() => setTab('emitir')}
          >
            Registrar evaluación (W24)
          </button>
          <button
            type="button"
            className={`tab-btn${tab === 'comunidad' ? ' is-active' : ''}`}
            onClick={() => setTab('comunidad')}
          >
            Explorar reseñas ({evaluaciones.length})
          </button>
          <button
            type="button"
            className={`tab-btn${tab === 'moderacion' ? ' is-active' : ''}`}
            onClick={() => setTab('moderacion')}
          >
            Moderación Admin (W25)
          </button>
        </div>

        {feedback && (
          <StatusFeedback type={feedback.type} title={feedback.title} message={feedback.message} />
        )}

        {loading && <LoadingState message="Consultando evaluaciones y elegibles en PostgreSQL..." />}
        {!loading && error && (
          <ErrorState title="Error al cargar evaluaciones" message={error} onRetry={recargar} />
        )}

        {/* TAB 1: W24 REGISTRAR EVALUACIÓN */}
        {!loading && !error && tab === 'emitir' && (
          <div className="two-col-panel">
            <form onSubmit={handleSubmit} className="filter-panel" noValidate>
              <h2 style={{ fontSize: '1.3rem', marginBottom: '.75rem' }}>
                {editCodigo ? `Editar evaluación ${editCodigo}` : 'Registrar evaluación (RF-75)'}
              </h2>

              {!esVisitante && (
                <StatusFeedback
                  type="empty"
                  title="Exclusivo para Visitantes (RF-75)"
                  message={`Tu sesión actual es «${user?.rolLabel ?? 'Invitado'}». Inicia sesión como Visitante para evaluar rutas o hitos visitados.`}
                />
              )}

              <div className="form-field">
                <label>Objeto evaluado * (uno solo — RV1)</label>
                <div className="role-tabs" style={{ marginBottom: '.25rem' }}>
                  {['Ruta', 'Hito'].map((t) => (
                    <button
                      key={t}
                      type="button"
                      disabled={Boolean(editCodigo)}
                      className={`role-tab${tipoObjeto === t ? ' is-active' : ''}`}
                      onClick={() => handleCambiarTipo(t)}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {!editCodigo && (
                <div className="form-field">
                  <label>
                    {tipoObjeto === 'Ruta'
                      ? 'Ruta realizada (finalizada en COMPLETA · RV2) *'
                      : 'Hito visitado (registrado en PASA_POR · RV2b) *'}
                  </label>

                  {esVisitante && !tieneElegibleActual ? (
                    <EmptyState
                      title={
                        tipoObjeto === 'Ruta'
                          ? 'Sin rutas finalizadas elegibles (RV2)'
                          : 'Sin hitos con paso registrado (RV2b)'
                      }
                      message={
                        tipoObjeto === 'Ruta'
                          ? 'Completa una ruta en el módulo de Recorridos para habilitar su evaluación.'
                          : 'Registra tu paso por un hito en Pasaporte antes de evaluarlo.'
                      }
                    />
                  ) : (
                    <select
                      className="input-field"
                      disabled={!esVisitante}
                      value={tipoObjeto === 'Ruta' ? effectiveRutaKey : effectiveHitoKey}
                      onChange={(e) =>
                        tipoObjeto === 'Ruta'
                          ? setRutaKeySel(e.target.value)
                          : setHitoKeySel(e.target.value)
                      }
                    >
                      {tipoObjeto === 'Ruta'
                        ? rutasElegibles.map((r) => (
                            <option key={rutaToKey(r)} value={rutaToKey(r)}>
                              {r.nombre_ruta} (finalizado {fmtDateTime(r.ultima_finalizacion)})
                            </option>
                          ))
                        : hitosElegibles.map((h) => (
                            <option key={hitoToKey(h)} value={hitoToKey(h)}>
                              {h.nombre_hito} (paso {fmtDateTime(h.ultimo_paso)})
                            </option>
                          ))}
                    </select>
                  )}
                </div>
              )}

              <div className="form-grid">
                <div className="form-field">
                  <label>Calificación * (1 a 5 · RD9)</label>
                  <StarPicker value={calificacion} onChange={setCalificacion} label="Calificación" />
                </div>
                <div className="form-field">
                  <label>Seguridad percibida * (1 a 5 · RD9)</label>
                  <StarPicker value={seguridad} onChange={setSeguridad} label="Seguridad percibida" />
                </div>
              </div>

              <div className="form-field">
                <label>Opinión textual *</label>
                <textarea
                  rows="4"
                  className="input-field"
                  value={opinion}
                  onChange={(e) => setOpinion(e.target.value)}
                  placeholder="Cuéntanos tu experiencia y percepción de seguridad..."
                  required
                />
              </div>

              <div className="auth-rule-note" style={{ margin: '0 0 1rem' }}>
                <strong>Reglas RV1–RV3:</strong> Se evalúa una ruta o un hito, no ambos. Solo se permite evaluar si completaste la ruta o registraste tu paso; toda evaluación almacenada lleva <code>marca_verificada_recorr = TRUE</code>.
              </div>

              <div style={{ display: 'flex', gap: '.65rem' }}>
                {editCodigo && (
                  <button
                    type="button"
                    className="btn btn--outline"
                    onClick={() => {
                      setEditCodigo(null);
                      setOpinion('');
                    }}
                  >
                    Cancelar edición
                  </button>
                )}
                <button
                  type="submit"
                  className="btn btn--forest"
                  disabled={submitting || !esVisitante || (!editCodigo && !tieneElegibleActual)}
                >
                  <span className="icon">publish</span>
                  {submitting
                    ? 'Guardando...'
                    : editCodigo
                      ? 'Guardar evaluación'
                      : 'Publicar evaluación'}
                </button>
              </div>
            </form>

            <aside className="filter-panel">
              <h2 style={{ fontSize: '1.2rem', marginBottom: '.85rem' }}>
                Mis evaluaciones (RF-77 / RF-78)
              </h2>
              {misEvaluaciones.length === 0 ? (
                <EmptyState
                  title="Sin evaluaciones propias"
                  message={
                    esVisitante
                      ? 'Cuando publiques una reseña aparecerá aquí para editar o eliminar.'
                      : 'Inicia sesión como Visitante para gestionar tus reseñas.'
                  }
                />
              ) : (
                <div style={{ display: 'grid', gap: '.75rem' }}>
                  {misEvaluaciones.map((ev) => (
                    <div
                      key={ev.codigo_resena}
                      style={{
                        padding: '.9rem 1rem',
                        background: '#fff',
                        borderRadius: '14px',
                        border: '1px solid rgba(14,20,16,.1)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '.3rem' }}>
                        <strong>{ev.tipo_objeto} · {ev.objeto}</strong>
                        <span style={{ color: 'var(--c-orange)', fontWeight: 700 }}>
                          {ev.calificacion} ★
                        </span>
                      </div>
                      <p style={{ margin: '0 0 .45rem', fontSize: '.86rem' }}>«{ev.opinion}»</p>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <small style={{ color: 'rgba(14,20,16,.6)' }}>
                          Seguridad: {ev.seguridad_percibida}/5 · {ev.fecha_emision}
                        </small>
                        <div style={{ display: 'flex', gap: '.4rem' }}>
                          <button
                            type="button"
                            className="btn btn--outline btn--sm"
                            onClick={() => cargarEdicion(ev)}
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            className="btn btn--outline btn--sm"
                            style={{ color: '#991b1b', borderColor: '#991b1b' }}
                            disabled={submitting}
                            onClick={() => eliminarResena(ev.codigo_resena, false)}
                          >
                            Eliminar
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </aside>
          </div>
        )}

        {/* TAB 2: EXPLORAR RESEÑAS */}
        {!loading && !error && tab === 'comunidad' && (
          <>
            <div className="kpi-grid">
              <div className="kpi-card">
                <span className="kpi-card__label">Calificación promedio</span>
                <span className="kpi-card__value">{promCalif} ★</span>
              </div>
              <div className="kpi-card">
                <span className="kpi-card__label">Seguridad percibida</span>
                <span className="kpi-card__value">{promSeg} / 5</span>
              </div>
              <div className="kpi-card">
                <span className="kpi-card__label">Reseñas verificadas</span>
                <span className="kpi-card__value">{resenasVisibles.length}</span>
              </div>
            </div>

            <div className="toolbar">
              <div className="toolbar__search">
                <span className="icon">search</span>
                <input
                  type="search"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar por ruta, hito, opinión o autor..."
                />
              </div>
              <div className="toolbar__controls">
                <select
                  className="select-pill"
                  value={filtroTipo}
                  onChange={(e) => setFiltroTipo(e.target.value)}
                >
                  <option value="todos">Objeto: Todos</option>
                  <option value="Ruta">Rutas</option>
                  <option value="Hito">Hitos</option>
                </select>
                <select
                  className="select-pill"
                  value={filtroMinEstrellas}
                  onChange={(e) => setFiltroMinEstrellas(Number(e.target.value))}
                >
                  <option value={1}>Mínimo: 1 ★</option>
                  <option value={3}>Mínimo: 3 ★</option>
                  <option value={4}>Mínimo: 4 ★</option>
                  <option value={5}>Solo 5 ★</option>
                </select>
              </div>
            </div>

            {resenasVisibles.length === 0 ? (
              <EmptyState title="Sin reseñas para ese filtro" message="Prueba bajando la calificación mínima." />
            ) : (
              <div style={{ display: 'grid', gap: '.9rem' }}>
                {resenasVisibles.map((ev) => (
                  <article key={ev.codigo_resena} className="filter-panel">
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '.5rem', marginBottom: '.4rem' }}>
                      <div>
                        <span className="badge badge--dark" style={{ marginRight: '.5rem' }}>{ev.tipo_objeto}</span>
                        <strong>{ev.objeto}</strong>
                      </div>
                      <span className="badge badge--ok">
                        <span className="icon" style={{ fontSize: '14px' }}>verified</span> Verificada (RV3)
                      </span>
                    </div>
                    <p style={{ margin: '0 0 .5rem', fontSize: '.96rem' }}>«{ev.opinion}»</p>
                    <small style={{ color: 'rgba(14,20,16,.66)' }}>
                      {ev.visitante} ({ev.pais_de_origen}) · {ev.calificacion} ★ · Seguridad: {ev.seguridad_percibida}/5 · {ev.fecha_emision}
                    </small>
                  </article>
                ))}
              </div>
            )}
          </>
        )}

        {/* TAB 3: MODERACIÓN ADMIN (W25 · RF-79) */}
        {!loading && !error && tab === 'moderacion' && (
          <>
            {!esAdmin && (
              <StatusFeedback
                type="empty"
                title="Moderación reservada para Administrador (W25)"
                message="Inicia sesión con rol Administrador (ADMIN-RV-01) para moderar y eliminar evaluaciones inapropiadas en PostgreSQL."
                actionLabel="Activar Administrador (BD real)"
                onAction={activarAdminDemo}
              />
            )}

            <div className="toolbar">
              <div className="role-tabs" style={{ marginBottom: 0 }}>
                {[
                  { id: 'todos', label: 'TODOS' },
                  { id: 'Ruta', label: 'RUTAS' },
                  { id: 'Hito', label: 'HITOS' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`role-tab${modFiltroTipo === f.id ? ' is-active' : ''}`}
                    onClick={() => setModFiltroTipo(f.id)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {listaModeracion.length === 0 ? (
              <EmptyState title="No hay evaluaciones registradas" message="Cambia el filtro superior." />
            ) : (
              <div className="table-card">
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Código</th>
                        <th>Objeto evaluado</th>
                        <th>Autor</th>
                        <th>Calif. / Seg.</th>
                        <th>Opinión</th>
                        <th>Fecha</th>
                        <th>Moderación (RF-79)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {listaModeracion.map((ev) => (
                        <tr key={ev.codigo_resena}>
                          <td><code>{ev.codigo_resena}</code></td>
                          <td>{ev.tipo_objeto} · {ev.objeto}</td>
                          <td>{ev.visitante}</td>
                          <td>{ev.calificacion} ★ / {ev.seguridad_percibida}</td>
                          <td>{ev.opinion}</td>
                          <td>{ev.fecha_emision}</td>
                          <td>
                            <button
                              type="button"
                              className="btn btn--outline btn--sm"
                              style={{ color: '#991b1b', borderColor: '#991b1b' }}
                              disabled={submitting || !esAdmin}
                              onClick={() => eliminarResena(ev.codigo_resena, true)}
                            >
                              Eliminar (RF-79)
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </Layout>
  );
}
