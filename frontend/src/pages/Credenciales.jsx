// Módulo de Credenciales Digitales de Acceso: Mis Credenciales (W20), Adquirir (W19) y Validar/Canjear (W21) | Autor: Andrés E. Gil B. (Equipo 9)
import { useEffect, useMemo, useState } from 'react';
import Layout from '../components/layout/Layout';
import PanelShell from '../components/panel/PanelShell';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  StatusFeedback,
} from '../components/feedback/StatusFeedback';
import {
  catalogosApi,
  credencialesApi,
  fmtDateTime,
  todayIso,
} from '../api/andresApi';
import { useAuth } from '../context/AuthContext';

const ESTADO_CRED_BADGE = {
  emitido: 'badge--ok',
  canjeado: 'badge--dark',
  cancelado: 'badge--warn',
  vencido: 'badge--danger',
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

function normalizeCredencial(c) {
  const hitosArr = Array.isArray(c.hitos) ? c.hitos : [];
  const validador = c.guia_nombre
    ? `Guía · ${c.guia_nombre} (${c.guia_rtn ?? ''})`
    : `Comercio · ${c.comercio_nombre ?? c.rif_comercio_aliado ?? 'Sin asignar'}`;

  return {
    ...c,
    monto_abonado: Number(c.monto_abonado ?? 0),
    nro_beneficiarios: Number(c.nro_beneficiarios ?? 1),
    fecha_hora_visita_fmt: fmtDateTime(c.fecha_hora_visita),
    fecha_hora_canje_fmt: c.fecha_hora_canje ? fmtDateTime(c.fecha_hora_canje) : null,
    hitos_nombres: hitosArr.map((h) => h.nombre_hito).filter(Boolean),
    experiencia: c.experiencia_titulo ?? null,
    visitante: c.visitante_nombre ?? 'Visitante',
    validador,
  };
}

export default function Credenciales({ initialTab = 'mis-credenciales' }) {
  const { user, token } = useAuth();
  const [tab, setTab] = useState(initialTab);
  const [reloadTick, setReloadTick] = useState(0);

  const reqKey = `${user?.rol ?? ''}|${user?.identificador ?? ''}|${token ?? ''}|${reloadTick}`;
  const [loadState, setLoadState] = useState({
    loadedKey: '',
    error: '',
    credenciales: [],
    experiencias: [],
    hitos: [],
    comercios: [],
    guias: [],
  });

  const [filtroEstado, setFiltroEstado] = useState('todas');
  const [busqueda, setBusqueda] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Formulario W19: Adquirir credencial (RF-61 / RC1 / RX5)
  const [expId, setExpId] = useState('');
  const [hitoKeysSel, setHitoKeysSel] = useState([]);
  const [fechaVisita, setFechaVisita] = useState(() => todayIso());
  const [horaVisita, setHoraVisita] = useState('10:00');
  const [beneficiarios, setBeneficiarios] = useState(2);
  const [tipoValidador, setTipoValidador] = useState('comercio');
  const [guiaIdSel, setGuiaIdSel] = useState('');
  const [comercioRifSel, setComercioRifSel] = useState('');

  // W21: Validar y canjear credencial (RF-63 / RF-64 / RC2 / RC3)
  const [codigoInput, setCodigoInput] = useState('');
  const [resultadoVerif, setResultadoVerif] = useState(null);

  useEffect(() => {
    if (!token || !user) return undefined;
    let cancelled = false;

    async function loadAll() {
      try {
        const [credRes, expList, hitosList, comerciosList, guiasList] = await Promise.all([
          credencialesApi.list({ limit: 100 }, token),
          catalogosApi.experiencias(),
          catalogosApi.hitos(),
          catalogosApi.comercios(),
          catalogosApi.guias(),
        ]);

        if (cancelled) return;

        setLoadState({
          loadedKey: reqKey,
          error: '',
          credenciales: (credRes?.data ?? []).map(normalizeCredencial),
          experiencias: expList,
          hitos: hitosList,
          comercios: comerciosList,
          guias: guiasList,
        });
      } catch (err) {
        if (cancelled) return;
        setLoadState((prev) => ({
          ...prev,
          loadedKey: reqKey,
          error: err.message || 'No se pudieron cargar las credenciales desde PostgreSQL.',
        }));
      }
    }

    loadAll();
    return () => {
      cancelled = true;
    };
  }, [reqKey, token, user]);

  const loading = loadState.loadedKey !== reqKey;
  const { error, credenciales, experiencias, hitos, comercios, guias } = loadState;

  const recargar = () => {
    setLoadState((prev) => ({ ...prev, error: '' }));
    setReloadTick((t) => t + 1);
  };

  const expSeleccionada = useMemo(
    () => experiencias.find((e) => String(e.id_exper_promo) === expId) ?? null,
    [experiencias, expId]
  );

  const hitosDisponibles = useMemo(() => {
    if (expSeleccionada && Array.isArray(expSeleccionada.hitos) && expSeleccionada.hitos.length > 0) {
      return expSeleccionada.hitos;
    }
    return hitos;
  }, [expSeleccionada, hitos]);

  const effectiveHitoKeys = useMemo(() => {
    if (hitoKeysSel.length > 0) return hitoKeysSel;
    return hitosDisponibles[0] ? [hitoToKey(hitosDisponibles[0])] : [];
  }, [hitoKeysSel, hitosDisponibles]);

  const effectiveGuiaId = guiaIdSel || (guias[0] ? String(guias[0].id_guia) : '');
  const effectiveComercioRif =
    comercioRifSel || (comercios[0] ? comercios[0].rif_comercio_aliado : '');

  const handleSelectExperiencia = (nuevoId) => {
    setExpId(nuevoId);
    const found = experiencias.find((e) => String(e.id_exper_promo) === nuevoId);
    if (found) {
      const keys = (found.hitos ?? []).map(hitoToKey);
      setHitoKeysSel(keys);
      if (found.rif_comercio_aliado) {
        setTipoValidador('comercio');
        setComercioRifSel(found.rif_comercio_aliado);
      }
      if (found.fecha_activacion && fechaVisita < found.fecha_activacion) {
        setFechaVisita(found.fecha_activacion);
      }
    } else {
      setHitoKeysSel(hitos[0] ? [hitoToKey(hitos[0])] : []);
    }
  };

  const toggleHito = (key) => {
    setHitoKeysSel((prev) => {
      const base = prev.length > 0 ? prev : effectiveHitoKeys;
      return base.includes(key) ? base.filter((x) => x !== key) : [...base, key];
    });
  };

  const montoCalculado = useMemo(() => {
    const base = expSeleccionada ? Number(expSeleccionada.precio ?? 0) : 10 * effectiveHitoKeys.length;
    const desc = expSeleccionada ? Number(expSeleccionada.porcentaje_descuento ?? 0) : 0;
    const unitario = base * (1 - desc / 100);
    return (unitario * Number(beneficiarios || 1)).toFixed(2);
  }, [expSeleccionada, effectiveHitoKeys, beneficiarios]);

  const handleEmitirCredencial = async (e) => {
    e.preventDefault();
    setFeedback(null);

    if (user?.rol !== 'visitante') {
      setFeedback({
        type: 'error',
        title: 'Rol Visitante requerido (RF-61)',
        message: 'Solo los Visitantes pueden adquirir y emitir credenciales digitales.',
      });
      return;
    }

    if (effectiveHitoKeys.length === 0) {
      setFeedback({
        type: 'error',
        title: 'Hito requerido (R36 ACCEDE_A)',
        message: 'Debes seleccionar al menos un hito o servicio incluido.',
      });
      return;
    }
    if (Number(beneficiarios) < 1) {
      setFeedback({
        type: 'error',
        title: 'Violación de RD10b',
        message: 'La cantidad de beneficiarios debe ser al menos 1.',
      });
      return;
    }

    const body = {
      fecha_hora_visita: `${fechaVisita} ${horaVisita}:00`,
      monto_abonado: Number(montoCalculado),
      nro_beneficiarios: Number(beneficiarios),
      hitos: effectiveHitoKeys.map(parseHitoKey),
      ...(expId && { id_exper_promo: Number(expId) }),
      ...(tipoValidador === 'guia'
        ? { id_guia: Number(effectiveGuiaId) }
        : { rif_comercio_aliado: effectiveComercioRif }),
    };

    setSubmitting(true);
    try {
      const res = await credencialesApi.create(body, token);
      const codigo = res?.credencial?.codigo_verificacion ?? '';
      if (codigo) setCodigoInput(codigo);
      setTab('mis-credenciales');
      setFeedback({
        type: 'success',
        title: `Credencial ${codigo} emitida en PostgreSQL (RF-61)`,
        message: 'Pase digital generado con éxito y vinculado en ACCEDE_A.',
      });
      recargar();
    } catch (err) {
      setFeedback({
        type: 'error',
        title: 'No se pudo emitir la credencial',
        message: err.message || 'Error validando RX5 / RC1 / cupo en PostgreSQL.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const cancelarCredencial = async (codigo) => {
    setFeedback(null);
    setSubmitting(true);
    try {
      await credencialesApi.cancelar(codigo, token);
      setFeedback({
        type: 'success',
        title: `Credencial ${codigo} cancelada en PostgreSQL (RF-65)`,
        message: 'El registro se conserva en el historial (borrado físico prohibido · RF-67).',
      });
      recargar();
    } catch (err) {
      setFeedback({
        type: 'error',
        title: 'No se pudo cancelar la credencial',
        message: err.message || 'Solo el visitante titular puede cancelar pases en estado emitido.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const vencerExpiradas = async () => {
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await credencialesApi.vencer(token);
      setFeedback({
        type: 'success',
        title: 'Actualización de credenciales vencidas (RF-66)',
        message: `Credenciales expiradas marcadas como vencidas: ${res.actualizadas ?? 0}.`,
      });
      recargar();
    } catch (err) {
      setFeedback({
        type: 'error',
        title: 'Error actualizando vencimientos',
        message: err.message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const verificarCodigo = async (e) => {
    if (e) e.preventDefault();
    setFeedback(null);
    const codigo = (codigoInput || credenciales[0]?.codigo_verificacion || '').trim().toUpperCase();
    if (!codigo) return;

    setSubmitting(true);
    try {
      const res = await credencialesApi.validar(codigo, token);
      setResultadoVerif({
        ok: Boolean(res.valido),
        motivo: res.motivo ?? (res.valido ? 'Válida' : 'Inválida'),
        data: res.credencial ? normalizeCredencial(res.credencial) : null,
      });
    } catch (err) {
      if (err.status === 404) {
        setResultadoVerif({ ok: false, motivo: 'No encontrada', data: null });
      } else {
        setResultadoVerif(null);
        setFeedback({
          type: 'error',
          title: 'Error validando credencial',
          message: err.message,
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const canjearCredencial = async (codigo) => {
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await credencialesApi.canjear(codigo, token);
      const canjeada = res?.credencial ? normalizeCredencial(res.credencial) : null;
      setResultadoVerif((prev) =>
        canjeada
          ? {
              ok: false,
              motivo: 'Estado actual: CANJEADO',
              data: canjeada,
            }
          : prev
      );
      setFeedback({
        type: 'success',
        title: `Credencial ${codigo} canjeada en PostgreSQL (RF-64 · RC2/RC3)`,
        message: `Canje único registrado a las ${canjeada?.fecha_hora_canje_fmt ?? ''}. No podrá volver a canjearse.`,
      });
      recargar();
    } catch (err) {
      setFeedback({
        type: 'error',
        title: 'No se pudo completar el canje (RC2/RC3)',
        message: err.message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const credsFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return credenciales.filter((c) => {
      const matchEstado = filtroEstado === 'todas' || c.estado_credencial === filtroEstado;
      const matchQ =
        !q ||
        c.codigo_verificacion.toLowerCase().includes(q) ||
        (c.experiencia ?? '').toLowerCase().includes(q) ||
        c.hitos_nombres.join(' ').toLowerCase().includes(q);
      return matchEstado && matchQ;
    });
  }, [credenciales, filtroEstado, busqueda]);

  const credDestacada =
    credsFiltradas.find((c) => c.estado_credencial === 'emitido') ?? credsFiltradas[0] ?? null;

  const puedeValidar = ['guia', 'comercio_aliado', 'administrador'].includes(user?.rol);
  const puedeCanjear = ['guia', 'comercio_aliado'].includes(user?.rol);

  const hitosLabelResumen = useMemo(() => {
    const map = new Map(hitosDisponibles.map((h) => [hitoToKey(h), h.nombre_hito]));
    return effectiveHitoKeys.map((k) => map.get(k) ?? k).join(', ');
  }, [hitosDisponibles, effectiveHitoKeys]);

  return (
    <Layout>
      <div className="wrap">
        <PanelShell>
          <div className="tabs-bar" role="tablist">
            <button
              type="button"
              className={`tab-btn${tab === 'mis-credenciales' ? ' is-active' : ''}`}
              onClick={() => setTab('mis-credenciales')}
            >
              Mis credenciales (W20)
            </button>
            <button
              type="button"
              className={`tab-btn${tab === 'adquirir' ? ' is-active' : ''}`}
              onClick={() => setTab('adquirir')}
            >
              Adquirir credencial (W19)
            </button>
            <button
              type="button"
              className={`tab-btn${tab === 'validar' ? ' is-active' : ''}`}
              onClick={() => setTab('validar')}
            >
              Validar y canjear (W21)
            </button>
          </div>

          {feedback && (
            <StatusFeedback type={feedback.type} title={feedback.title} message={feedback.message} />
          )}

          {loading && (
            <LoadingState message="Consultando credenciales, hitos y experiencias en PostgreSQL..." />
          )}
          {!loading && error && (
            <ErrorState title="Error al cargar credenciales" message={error} onRetry={recargar} />
          )}

          {/* TAB 1: MIS CREDENCIALES (W20 · RF-62, RF-65, RF-66, RF-67) */}
          {!loading && !error && tab === 'mis-credenciales' && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '.75rem', marginBottom: '1rem' }}>
                <div>
                  <h1 style={{ fontSize: '1.65rem', marginBottom: '.2rem' }}>Mis credenciales digitales</h1>
                  <p style={{ margin: 0, fontSize: '.9rem', color: 'rgba(14,20,16,.7)' }}>
                    Pases electrónicos en PostgreSQL con código único (<code>R35</code> / <code>R36</code>).
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}>
                  {(user?.rol === 'administrador' || user?.rol === 'institucion') && (
                    <button
                      type="button"
                      className="btn btn--outline btn--sm"
                      disabled={submitting}
                      onClick={vencerExpiradas}
                    >
                      <span className="icon">update</span> Vencer expiradas (RF-66)
                    </button>
                  )}
                  <button type="button" className="btn btn--forest btn--sm" onClick={() => setTab('adquirir')}>
                    <span className="icon">add</span> Adquirir credencial
                  </button>
                </div>
              </div>

              {credDestacada && (
                <div className="pass-hero">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1.1rem' }}>
                    <div className="qr-grid-pattern" aria-hidden="true">
                      <span /><span /><span className="is-light" /><span />
                      <span /><span className="is-light" /><span /><span />
                      <span className="is-light" /><span /><span /><span className="is-light" />
                      <span /><span /><span className="is-light" /><span />
                    </div>
                    <div>
                      <span className={`badge ${ESTADO_CRED_BADGE[credDestacada.estado_credencial]}`}>
                        {credDestacada.estado_credencial}
                      </span>
                      <div className="pass-hero__code" style={{ marginTop: '.35rem' }}>
                        {credDestacada.codigo_verificacion}
                      </div>
                      <div style={{ fontSize: '.9rem', color: 'rgba(14,20,16,.78)' }}>
                        <strong>{credDestacada.experiencia ?? credDestacada.hitos_nombres.join(', ')}</strong> · {credDestacada.fecha_hora_visita_fmt} · {credDestacada.nro_beneficiarios} benef. · {credDestacada.monto_abonado.toFixed(2)} Bs
                      </div>
                      <small style={{ color: 'rgba(14,20,16,.62)' }}>Valida: {credDestacada.validador}</small>
                    </div>
                  </div>
                  {credDestacada.estado_credencial === 'emitido' && user?.rol === 'visitante' && (
                    <button
                      type="button"
                      className="btn btn--outline btn--sm"
                      disabled={submitting}
                      onClick={() => cancelarCredencial(credDestacada.codigo_verificacion)}
                    >
                      Cancelar credencial
                    </button>
                  )}
                </div>
              )}

              <div className="toolbar">
                <div className="toolbar__search">
                  <span className="icon">search</span>
                  <input
                    type="search"
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    placeholder="Buscar por código, experiencia o hito..."
                  />
                </div>
                <div className="role-tabs" style={{ marginBottom: 0 }}>
                  {['todas', 'emitido', 'canjeado', 'cancelado', 'vencido'].map((est) => (
                    <button
                      key={est}
                      type="button"
                      className={`role-tab${filtroEstado === est ? ' is-active' : ''}`}
                      onClick={() => setFiltroEstado(est)}
                    >
                      {est}
                    </button>
                  ))}
                </div>
              </div>

              {credsFiltradas.length === 0 ? (
                <EmptyState title="No hay credenciales" message="No hay pases con ese filtro para tu sesión." />
              ) : (
                <div className="table-card">
                  <div className="table-scroll">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Código</th>
                          <th>Hito / Experiencia</th>
                          <th>Fecha visita</th>
                          <th>Benef.</th>
                          <th>Monto</th>
                          <th>Estado</th>
                          <th>Acción</th>
                        </tr>
                      </thead>
                      <tbody>
                        {credsFiltradas.map((c) => (
                          <tr key={c.codigo_verificacion}>
                            <td><code>{c.codigo_verificacion}</code></td>
                            <td>
                              <strong>{c.experiencia ?? c.hitos_nombres.join(', ')}</strong>
                              <div style={{ fontSize: '.78rem', color: 'rgba(14,20,16,.6)' }}>
                                {c.hitos_nombres.join(' · ')}
                              </div>
                            </td>
                            <td>{c.fecha_hora_visita_fmt}</td>
                            <td>{c.nro_beneficiarios}</td>
                            <td>{c.monto_abonado.toFixed(2)} Bs</td>
                            <td>
                              <span className={`badge ${ESTADO_CRED_BADGE[c.estado_credencial]}`}>
                                {c.estado_credencial}
                              </span>
                            </td>
                            <td>
                              {c.estado_credencial === 'emitido' && user?.rol === 'visitante' ? (
                                <button
                                  type="button"
                                  className="btn btn--outline btn--sm"
                                  disabled={submitting}
                                  onClick={() => cancelarCredencial(c.codigo_verificacion)}
                                >
                                  Cancelar
                                </button>
                              ) : (
                                <small style={{ color: 'rgba(14,20,16,.5)' }}>
                                  {c.fecha_hora_canje_fmt ? `Canje: ${c.fecha_hora_canje_fmt}` : '—'}
                                </small>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="auth-rule-note">
                <strong>Regla RF-65 / RF-66 / RF-67:</strong> Solo se cancelan credenciales en estado <em>emitido</em>. El sistema marca como <em>vencido</em> las emitidas cuya fecha de visita pasó sin canje, y no permite el borrado físico.
              </div>
            </>
          )}

          {/* TAB 2: ADQUIRIR CREDENCIAL (W19 · RF-61) */}
          {!loading && !error && tab === 'adquirir' && (
            <form onSubmit={handleEmitirCredencial} className="two-col-panel" noValidate>
              <div className="filter-panel">
                <h2 style={{ fontSize: '1.3rem', marginBottom: '.85rem' }}>
                  Adquirir credencial digital (W19 · RF-61)
                </h2>

                {user?.rol !== 'visitante' && (
                  <StatusFeedback
                    type="empty"
                    title="Emisión exclusiva para Visitantes (RF-61)"
                    message={`Tu sesión actual es «${user?.rolLabel ?? 'Invitado'}». Cambia al rol Visitante para emitir pases en PostgreSQL.`}
                  />
                )}

                <div className="form-field">
                  <label>Experiencia promocional (opcional · RX5)</label>
                  <select
                    className="input-field"
                    value={expId}
                    onChange={(e) => handleSelectExperiencia(e.target.value)}
                  >
                    <option value="">Sin experiencia (pase individual)</option>
                    {experiencias.map((ex) => (
                      <option key={ex.id_exper_promo} value={String(ex.id_exper_promo)}>
                        {ex.titulo_exper_promo} ({ex.porcentaje_descuento}% desc · vigente {ex.fecha_activacion} al {ex.fecha_vencimiento})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-field">
                  <label>Hitos a los que da acceso * (R36 ACCEDE_A)</label>
                  <div className="chip-selector">
                    {hitosDisponibles.map((h) => {
                      const key = hitoToKey(h);
                      return (
                        <button
                          key={key}
                          type="button"
                          className={`chip-toggle${effectiveHitoKeys.includes(key) ? ' is-selected' : ''}`}
                          onClick={() => toggleHito(key)}
                        >
                          {h.nombre_hito}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="form-grid">
                  <div className="form-field">
                    <label>Fecha de visita *</label>
                    <input
                      type="date"
                      className="input-field"
                      value={fechaVisita}
                      onChange={(e) => setFechaVisita(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label>Hora de visita *</label>
                    <input
                      type="time"
                      className="input-field"
                      value={horaVisita}
                      onChange={(e) => setHoraVisita(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label>Beneficiarios * (≥ 1)</label>
                    <input
                      type="number"
                      min="1"
                      className="input-field"
                      value={beneficiarios}
                      onChange={(e) => setBeneficiarios(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="form-field">
                  <label>Quien validará la entrada * (uno solo — RC1)</label>
                  <div className="role-tabs" style={{ marginBottom: '.55rem' }}>
                    <button
                      type="button"
                      className={`role-tab${tipoValidador === 'guia' ? ' is-active' : ''}`}
                      onClick={() => setTipoValidador('guia')}
                    >
                      Guía acreditado
                    </button>
                    <button
                      type="button"
                      className={`role-tab${tipoValidador === 'comercio' ? ' is-active' : ''}`}
                      onClick={() => setTipoValidador('comercio')}
                    >
                      Comercio aliado
                    </button>
                  </div>

                  {tipoValidador === 'guia' ? (
                    <select
                      className="input-field"
                      value={effectiveGuiaId}
                      onChange={(e) => setGuiaIdSel(e.target.value)}
                    >
                      {guias.map((g) => (
                        <option key={g.id_guia} value={String(g.id_guia)}>
                          {g.acreditacion} · {g.nro_rtn} ({g.zona})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <select
                      className="input-field"
                      value={effectiveComercioRif}
                      onChange={(e) => setComercioRifSel(e.target.value)}
                    >
                      {comercios.map((c) => (
                        <option key={c.rif_comercio_aliado} value={c.rif_comercio_aliado}>
                          {c.razon_social} ({c.hora_apertura_comercio_aliado}–{c.hora_cierre_comercio_aliado})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              <aside className="filter-panel">
                <h2 style={{ fontSize: '1.2rem', marginBottom: '.85rem' }}>Resumen de emisión</h2>
                <div style={{ display: 'grid', gap: '.55rem', marginBottom: '1.2rem', fontSize: '.92rem' }}>
                  <div><strong>Beneficiarios:</strong> {beneficiarios}</div>
                  <div><strong>Hitos:</strong> {hitosLabelResumen || 'Ninguno'}</div>
                  {expSeleccionada && (
                    <div>
                      <strong>Descuento ({expSeleccionada.codigo_promocional ?? 'Promo'}):</strong>{' '}
                      {expSeleccionada.porcentaje_descuento}%
                    </div>
                  )}
                  <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--c-forest)', paddingTop: '.5rem', borderTop: '1px solid rgba(14,20,16,.1)' }}>
                    Total: {montoCalculado} Bs
                  </div>
                </div>

                <button
                  type="submit"
                  className="btn btn--forest"
                  disabled={submitting || user?.rol !== 'visitante'}
                  style={{ width: '100%', justifyContent: 'center' }}
                >
                  <span className="icon">confirmation_number</span>
                  {submitting ? 'Emitiendo...' : 'Confirmar y emitir pase'}
                </button>
              </aside>
            </form>
          )}

          {/* TAB 3: VALIDAR Y CANJEAR (W21 · RF-63, RF-64) */}
          {!loading && !error && tab === 'validar' && (
            <>
              {!puedeValidar && (
                <StatusFeedback
                  type="empty"
                  title="Validación reservada a Guía, Comercio Aliado o Administrador (W21)"
                  message={`Tu sesión actual es «${user?.rolLabel ?? 'Invitado'}». Cambia al rol de Guía o Comercio Aliado para validar y canjear pases.`}
                />
              )}

              <div className="two-col-panel">
                <form onSubmit={verificarCodigo} className="filter-panel">
                  <h2 style={{ fontSize: '1.3rem', marginBottom: '.5rem' }}>
                    Validar credencial (W21 · RF-63)
                  </h2>
                  <p style={{ margin: '0 0 1rem', fontSize: '.88rem', color: 'rgba(14,20,16,.7)' }}>
                    Ingresa el código de verificación o selecciona uno de la BD:
                  </p>

                  <div className="chip-selector" style={{ marginBottom: '1rem' }}>
                    {credenciales.slice(0, 5).map((c) => (
                      <button
                        key={c.codigo_verificacion}
                        type="button"
                        className={`chip-toggle${codigoInput === c.codigo_verificacion ? ' is-selected' : ''}`}
                        onClick={() => setCodigoInput(c.codigo_verificacion)}
                      >
                        {c.codigo_verificacion} ({c.estado_credencial})
                      </button>
                    ))}
                  </div>

                  <div className="form-field">
                    <label>Código de verificación *</label>
                    <div style={{ display: 'flex', gap: '.5rem' }}>
                      <input
                        type="text"
                        className="input-field"
                        style={{ flex: 1 }}
                        value={codigoInput}
                        onChange={(e) => setCodigoInput(e.target.value)}
                        placeholder={credenciales[0]?.codigo_verificacion ?? 'CRD-...'}
                        required
                      />
                      <button
                        type="submit"
                        className="btn btn--forest"
                        disabled={submitting || !puedeValidar}
                      >
                        Verificar
                      </button>
                    </div>
                  </div>

                  <div className="auth-rule-note">
                    <strong>Regla RC2 / RC3:</strong> Una credencial solo puede ser canjeada una única vez, en la fecha programada y dentro del horario operativo autorizado.
                  </div>
                </form>

                <aside className="filter-panel">
                  {!resultadoVerif ? (
                    <EmptyState
                      title="Esperando verificación"
                      message="Ingresa un código y presiona Verificar para comprobar su validez en PostgreSQL."
                    />
                  ) : !resultadoVerif.data ? (
                    <StatusFeedback
                      type="error"
                      title="Credencial no encontrada"
                      message={`No existe ninguna credencial con el código ${codigoInput}.`}
                    />
                  ) : (
                    <div>
                      <span className={`badge ${resultadoVerif.ok ? 'badge--ok' : 'badge--danger'}`} style={{ marginBottom: '.65rem' }}>
                        {resultadoVerif.motivo}
                      </span>
                      <h3 style={{ fontSize: '1.35rem', marginBottom: '.5rem' }}>
                        {resultadoVerif.data.codigo_verificacion}
                      </h3>
                      <div style={{ display: 'grid', gap: '.4rem', fontSize: '.9rem', marginBottom: '1.1rem' }}>
                        <div><strong>Visitante:</strong> {resultadoVerif.data.visitante}</div>
                        <div><strong>Fecha y hora visita:</strong> {resultadoVerif.data.fecha_hora_visita_fmt}</div>
                        <div><strong>Hitos:</strong> {resultadoVerif.data.hitos_nombres.join(', ')}</div>
                        <div><strong>Beneficiarios:</strong> {resultadoVerif.data.nro_beneficiarios}</div>
                        <div><strong>Monto abonado:</strong> {resultadoVerif.data.monto_abonado.toFixed(2)} Bs</div>
                      </div>

                      <button
                        type="button"
                        className="btn btn--forest"
                        style={{ width: '100%', justifyContent: 'center' }}
                        disabled={submitting || !resultadoVerif.ok || !puedeCanjear}
                        onClick={() => canjearCredencial(resultadoVerif.data.codigo_verificacion)}
                      >
                        <span className="icon">task_alt</span>
                        {submitting ? 'Canjeando...' : 'Canjear credencial (RF-64)'}
                      </button>
                    </div>
                  )}
                </aside>
              </div>
            </>
          )}
        </PanelShell>
      </div>
    </Layout>
  );
}
