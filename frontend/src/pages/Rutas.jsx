import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Layout from '../components/layout/Layout';
import DataTable from '../components/common/DataTable';
import LoadingOverlay from '../components/common/LoadingOverlay';
import { useApi } from '../hooks/useApi';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import '../styles/views.css';
import bannerHatillo from '../assets/bg-casco-historico.jpg';

export default function Rutas() {
  const { user, token } = useAuth();
  const puedeCrearRuta = ['administrador', 'guia', 'visitante'].includes(user?.rol);
  const puedeEditarRuta = ['administrador', 'guia', 'visitante'].includes(user?.rol);
  const puedeEliminarRuta = ['administrador', 'visitante'].includes(user?.rol);
  const { data: rutasData, cargando: c1, recargar: recargarRutas } = useApi('/rutas');
  const { data: estadosData, cargando: c2 } = useApi('/territorio/estados');

  const RUTAS_ALL = rutasData ?? [];
  const ESTADOS_ALL = estadosData ?? [];

  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') ?? '';
  const rutaParam = searchParams.get('ruta') ?? '';

  const [busqueda, setBusqueda] = useState(initialQuery);
  const [estadosSeleccionados, setEstadosSeleccionados] = useState([]);
  const [duracionFiltro, setDuracionFiltro] = useState('todas');
  const [dificultadFiltro, setDificultadFiltro] = useState('todas');
  const [tipoFiltro, setTipoFiltro] = useState('todas');
  const [vistaModo, setVistaModo] = useState('tarjetas'); // 'tarjetas' | 'tabla'

  // Ordenamiento dinámico por columnas y paginado (Requisito de Segunda Entrega)
  const [sortBy, setSortBy] = useState('calificacion');
  const [sortDir, setSortDir] = useState('desc');
  const [pagina, setPagina] = useState(1);
  const ITEMS_POR_PAGINA = 4;

  // Ruta seleccionada para ver su ficha de detalle (Descripción, Itinerario, Hitos, Comentarios)
  const [rutaActiva, setRutaActiva] = useState(null);
  const [tabDetalle, setTabDetalle] = useState('descripcion');

  const [rutaEditando, setRutaEditando] = useState(null);
  const [editRutaForm, setEditRutaForm] = useState(null);
  const [guardandoRuta, setGuardandoRuta] = useState(false);
  const [errorEditRuta, setErrorEditRuta] = useState('');

  const [rutaEliminando, setRutaEliminando] = useState(null);
  const [eliminandoRuta, setEliminandoRuta] = useState(false);
  const [errorEliminarRuta, setErrorEliminarRuta] = useState('');

  const abrirEditarRuta = (r) => {
    setErrorEditRuta('');
    setRutaEditando(r);
    setEditRutaForm({
      nombre_ruta: r.nombre_ruta ?? '',
      duracion_estimada: String(r.duracion_estimada ?? ''),
      nivel_dificultad: r.nivel_dificultad ?? 'bajo',
      mejor_horario_inicio: r.mejor_horario_inicio ? String(r.mejor_horario_inicio).slice(0, 5) : '09:00',
      guia_curador: r.guia_curador ?? '',
    });
  };

  const guardarEdicionRuta = async (e) => {
    e.preventDefault();
    if (!rutaEditando || !editRutaForm) return;
    setErrorEditRuta('');
    if (!editRutaForm.nombre_ruta.trim()) return setErrorEditRuta('El nombre de la ruta es obligatorio.');
    if (!(Number(editRutaForm.duracion_estimada) > 0)) return setErrorEditRuta('La duración debe ser mayor que 0 (RD4).');
    const id = `${rutaEditando.id_estado}-${rutaEditando.id_municipio}-${rutaEditando.id_ruta}`;
    setGuardandoRuta(true);
    try {
      await api(`/rutas/${id}`, {
        method: 'PUT',
        token,
        body: {
          nombre_ruta: editRutaForm.nombre_ruta.trim(),
          duracion_estimada: Number(editRutaForm.duracion_estimada),
          nivel_dificultad: editRutaForm.nivel_dificultad,
          mejor_horario_inicio: editRutaForm.mejor_horario_inicio,
          ...(rutaEditando.tipo === 'Fija' ? { guia_curador: editRutaForm.guia_curador.trim() } : {}),
        },
      });
      await recargarRutas();
      if (rutaActiva && rutaActiva.id_ruta === rutaEditando.id_ruta) {
        setRutaActiva((prev) =>
          prev
            ? {
                ...prev,
                nombre_ruta: editRutaForm.nombre_ruta.trim(),
                duracion_estimada: Number(editRutaForm.duracion_estimada),
                nivel_dificultad: editRutaForm.nivel_dificultad,
                mejor_horario_inicio: editRutaForm.mejor_horario_inicio,
                ...(rutaEditando.tipo === 'Fija' ? { guia_curador: editRutaForm.guia_curador.trim() } : {}),
              }
            : null
        );
      }
      setRutaEditando(null);
      setEditRutaForm(null);
    } catch (err) {
      setErrorEditRuta(err.message || 'No se pudo actualizar la ruta.');
    } finally {
      setGuardandoRuta(false);
    }
  };

  const confirmarEliminarRuta = async () => {
    if (!rutaEliminando) return;
    setErrorEliminarRuta('');
    const id = `${rutaEliminando.id_estado}-${rutaEliminando.id_municipio}-${rutaEliminando.id_ruta}`;
    setEliminandoRuta(true);
    try {
      await api(`/rutas/${id}`, { method: 'DELETE', token });
      await recargarRutas();
      if (rutaActiva && rutaActiva.id_ruta === rutaEliminando.id_ruta) {
        setRutaActiva(null);
        if (rutaParam) setSearchParams({});
      }
      setRutaEliminando(null);
    } catch (err) {
      setErrorEliminarRuta(err.message || 'No se pudo eliminar la ruta.');
    } finally {
      setEliminandoRuta(false);
    }
  };

  const modalesCrud = (
    <>
      {puedeEditarRuta && rutaEditando && editRutaForm && (
        <div className="rv-modal-backdrop" role="dialog" aria-modal="true" aria-label="Editar ruta">
          <div className="rv-modal">
            <div className="rv-modal__head">
              <h2 style={{ fontSize: '1.35rem', margin: 0 }}>Editar ruta</h2>
              <button type="button" className="btn btn--outline btn--sm" onClick={() => setRutaEditando(null)}>
                <span className="icon">close</span>
              </button>
            </div>
            {errorEditRuta && <p style={{ color: '#b91c1c', fontWeight: 600 }}>{errorEditRuta}</p>}
            <form onSubmit={guardarEdicionRuta}>
              <div className="form-grid">
                <div className="form-field">
                  <label>Nombre de la ruta *</label>
                  <input
                    className="input-field"
                    value={editRutaForm.nombre_ruta}
                    onChange={(e) => setEditRutaForm((p) => ({ ...p, nombre_ruta: e.target.value }))}
                    required
                  />
                </div>
                <div className="form-field">
                  <label>Dificultad</label>
                  <select
                    className="select-field"
                    value={editRutaForm.nivel_dificultad}
                    onChange={(e) => setEditRutaForm((p) => ({ ...p, nivel_dificultad: e.target.value }))}
                  >
                    <option value="bajo">Bajo</option>
                    <option value="medio">Medio</option>
                    <option value="alto">Alto</option>
                  </select>
                </div>
                <div className="form-field">
                  <label>Duración estimada (min) *</label>
                  <input
                    type="number"
                    min="1"
                    className="input-field"
                    value={editRutaForm.duracion_estimada}
                    onChange={(e) => setEditRutaForm((p) => ({ ...p, duracion_estimada: e.target.value }))}
                    required
                  />
                </div>
                <div className="form-field">
                  <label>Mejor horario de inicio</label>
                  <input
                    type="time"
                    className="input-field"
                    value={editRutaForm.mejor_horario_inicio}
                    onChange={(e) => setEditRutaForm((p) => ({ ...p, mejor_horario_inicio: e.target.value }))}
                  />
                </div>
                {rutaEditando.tipo === 'Fija' && (
                  <div className="form-field">
                    <label>Guía curador</label>
                    <input
                      className="input-field"
                      value={editRutaForm.guia_curador}
                      onChange={(e) => setEditRutaForm((p) => ({ ...p, guia_curador: e.target.value }))}
                    />
                  </div>
                )}
              </div>
              <div className="rv-modal__actions">
                <button type="button" className="btn btn--outline btn--sm" onClick={() => setRutaEditando(null)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn--sm" disabled={guardandoRuta}>
                  <span className="icon" style={{ fontSize: 18 }}>save</span>
                  {guardandoRuta ? 'Guardando...' : 'Guardar cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {puedeEliminarRuta && rutaEliminando && (
        <div className="rv-modal-backdrop" role="dialog" aria-modal="true" aria-label="Eliminar ruta">
          <div className="rv-modal" style={{ maxWidth: '480px' }}>
            <div className="rv-modal__head">
              <h2 style={{ fontSize: '1.25rem', margin: 0 }}>Eliminar ruta</h2>
              <button type="button" className="btn btn--outline btn--sm" onClick={() => setRutaEliminando(null)}>
                <span className="icon">close</span>
              </button>
            </div>
            <p style={{ margin: '0 0 0.75rem' }}>
              ¿Seguro que deseas eliminar la ruta <strong>{rutaEliminando.nombre_ruta}</strong>? Se eliminarán su subtipo y pasos de itinerario en cascada.
            </p>
            {errorEliminarRuta && <p style={{ color: '#b91c1c', fontWeight: 600 }}>{errorEliminarRuta}</p>}
            <div className="rv-modal__actions">
              <button type="button" className="btn btn--outline btn--sm" onClick={() => setRutaEliminando(null)}>
                Cancelar
              </button>
              <button type="button" className="btn btn--danger btn--sm" disabled={eliminandoRuta} onClick={confirmarEliminarRuta}>
                <span className="icon" style={{ fontSize: 18 }}>delete</span>
                {eliminandoRuta ? 'Eliminando...' : 'Sí, eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );

  useEffect(() => {
    if (!rutaParam || RUTAS_ALL.length === 0) return;
    const encontrada = RUTAS_ALL.find(
      (r) => `${r.id_estado}-${r.id_municipio}-${r.id_ruta}` === rutaParam
    );
    if (encontrada) {
      setRutaActiva(encontrada);
      setTabDetalle('descripcion');
    }
  }, [rutaParam, RUTAS_ALL]);

  const toggleEstado = (nombreEstado) => {
    setPagina(1);
    setEstadosSeleccionados((prev) =>
      prev.includes(nombreEstado)
        ? prev.filter((e) => e !== nombreEstado)
        : [...prev, nombreEstado]
    );
  };

  const cambiarOrden = (columna) => {
    if (sortBy === columna) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(columna);
      setSortDir('asc');
    }
  };

  const rutasFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return RUTAS_ALL.filter((r) => {
      const matchQuery =
        !q ||
        (r.nombre_ruta ?? '').toLowerCase().includes(q) ||
        (r.nombre_estado ?? '').toLowerCase().includes(q) ||
        (r.nombre_municipio ?? '').toLowerCase().includes(q) ||
        (r.descripcion ?? '').toLowerCase().includes(q);

      const matchEstado =
        estadosSeleccionados.length === 0 ||
        estadosSeleccionados.includes(r.nombre_estado);

      const matchDificultad =
        dificultadFiltro === 'todas' || r.nivel_dificultad === dificultadFiltro;

      const matchTipo =
        tipoFiltro === 'todas' || r.tipo.toLowerCase() === tipoFiltro;

      const matchDuracion =
        duracionFiltro === 'todas' ||
        (duracionFiltro === 'corta' && r.duracion_estimada <= 180) ||
        (duracionFiltro === 'media' &&
          r.duracion_estimada > 180 &&
          r.duracion_estimada <= 300) ||
        (duracionFiltro === 'larga' && r.duracion_estimada > 300);

      return (
        matchQuery &&
        matchEstado &&
        matchDificultad &&
        matchTipo &&
        matchDuracion
      );
    }).sort((a, b) => {
      const valA = a[sortBy];
      const valB = b[sortBy];
      if (typeof valA === 'string') {
        return sortDir === 'asc'
          ? valA.localeCompare(valB)
          : valB.localeCompare(valA);
      }
      return sortDir === 'asc' ? valA - valB : valB - valA;
    });
  }, [
    RUTAS_ALL,
    busqueda,
    estadosSeleccionados,
    dificultadFiltro,
    tipoFiltro,
    duracionFiltro,
    sortBy,
    sortDir,
  ]);

  const totalPaginas = Math.max(
    1,
    Math.ceil(rutasFiltradas.length / ITEMS_POR_PAGINA)
  );
  const rutasPaginadas = rutasFiltradas.slice(
    (pagina - 1) * ITEMS_POR_PAGINA,
    pagina * ITEMS_POR_PAGINA
  );

  const limpiarFiltros = () => {
    setBusqueda('');
    setEstadosSeleccionados([]);
    setDuracionFiltro('todas');
    setDificultadFiltro('todas');
    setTipoFiltro('todas');
    setPagina(1);
  };

  // Vista Detalle de Ruta (inspirada en la tarjeta "Ruta del Orinoco" del mockup)
  if (rutaActiva) {
    const resenasRuta = [];

    return (
      <Layout>
        <LoadingOverlay visible={c1 || c2} mensaje="Cargando rutas..." />
        <div className="wrap">
          <div style={{ marginBottom: '1.2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem' }}>
            <button
              type="button"
              className="btn btn--outline btn--sm"
              onClick={() => {
                setRutaActiva(null);
                if (rutaParam) setSearchParams({});
              }}
            >
              <span className="icon">arrow_back</span> Volver al catálogo de
              rutas
            </button>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {puedeEditarRuta && (
                <button
                  type="button"
                  className="btn btn--forest btn--sm"
                  onClick={() => abrirEditarRuta(rutaActiva)}
                >
                  <span className="icon">edit</span> Editar ruta
                </button>
              )}
              {puedeEliminarRuta && (
                <button
                  type="button"
                  className="btn btn--danger btn--sm"
                  onClick={() => { setErrorEliminarRuta(''); setRutaEliminando(rutaActiva); }}
                >
                  <span className="icon">delete</span> Eliminar ruta
                </button>
              )}
            </div>
          </div>

          <section
            className="split-card"
            style={{ minHeight: 'auto', marginBottom: '2rem' }}
          >
            <div
              className="split-card__media"
              style={{
                backgroundImage: `url(${rutaActiva.imagen})`,
                minHeight: '340px',
              }}
            />
            <div className="split-card__content">
              <div
                style={{
                  display: 'flex',
                  gap: '.5rem',
                  alignItems: 'center',
                  marginBottom: '.65rem',
                }}
              >
                <span className="badge badge--ok">{rutaActiva.tipo}</span>
                <span className="badge badge--warn">
                  Dificultad: {rutaActiva.nivel_dificultad}
                </span>
              </div>

              <h1 className="page-banner__title" style={{ fontSize: '2.1rem', marginBottom: '.5rem' }}>
                {rutaActiva.nombre_ruta}
              </h1>

              <div className="media-card__meta" style={{ marginBottom: '1rem' }}>
                <span style={{ color: 'var(--c-orange)', fontWeight: 700 }}>
                  <span className="icon" style={{ color: 'var(--c-orange)' }}>
                    star
                  </span>
                  {rutaActiva.calificacion} ({rutaActiva.resenas_count} reseñas)
                </span>
                <span>
                  <span className="icon">location_on</span>
                  {rutaActiva.nombre_municipio}, {rutaActiva.nombre_estado}
                </span>
              </div>

              <div
                className="media-card__meta"
                style={{
                  padding: '.85rem 1rem',
                  background: '#fff',
                  borderRadius: '14px',
                  marginBottom: '1.1rem',
                }}
              >
                <span>
                  <span className="icon">schedule</span>
                  {rutaActiva.duracion_estimada} min
                </span>
                <span>
                  <span className="icon">hiking</span>
                  {rutaActiva.nivel_dificultad}
                </span>
                <span>
                  <span className="icon">straighten</span>
                  {rutaActiva.distancia_km} km
                </span>
                <span>
                  <span className="icon">wb_sunny</span>
                  Inicio: {rutaActiva.mejor_horario_inicio}
                </span>
              </div>

              <p style={{ margin: '0 0 1.4rem', lineHeight: 1.6 }}>
                {rutaActiva.descripcion}
              </p>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '.75rem' }}>
                <button type="button" className="btn btn--outline">
                  <span className="icon">bookmark_add</span> Guardar ruta
                </button>
                <button type="button" className="btn btn--forest">
                  <span className="icon">local_activity</span> Reservar
                  experiencia
                </button>
              </div>
            </div>
          </section>

          {/* Pestañas del Detalle: Descripción | Itinerario | Hitos | Comentarios */}
          <div className="tabs-bar" role="tablist">
            {[
              { id: 'descripcion', label: 'Descripción' },
              {
                id: 'itinerario',
                label: `Itinerario (${rutaActiva.itinerario.length} pasos)`,
              },
              { id: 'vias', label: 'Vías y Transbordo' },
              {
                id: 'comentarios',
                label: `Comentarios (${resenasRuta.length})`,
              },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tabDetalle === t.id}
                className={`tab-btn${tabDetalle === t.id ? ' is-active' : ''}`}
                onClick={() => setTabDetalle(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tabDetalle === 'descripcion' && (
            <div className="filter-panel">
              <h2 style={{ fontSize: '1.25rem', marginBottom: '.85rem' }}>
                Ficha Técnica del Recorrido (R7 / R8 / R9)
              </h2>
              <div className="form-grid">
                <div>
                  <strong>Origen territorial (ES_ORIGEN_DE):</strong>
                  <p>
                    Municipio {rutaActiva.nombre_municipio}, Estado{' '}
                    {rutaActiva.nombre_estado}
                  </p>
                </div>
                <div>
                  <strong>Tipo de ruta:</strong>
                  <p>{rutaActiva.tipo}</p>
                </div>
                <div>
                  <strong>
                    {rutaActiva.tipo === 'Fija'
                      ? 'Ente / Guía Curador (R8):'
                      : 'Visitante Creador (R9):'}
                  </strong>
                  <p>{rutaActiva.guia_curador ?? rutaActiva.creador}</p>
                </div>
                <div>
                  <strong>Guía Adscrito (ENCABEZA R12):</strong>
                  <p>
                    {rutaActiva.guia_encabeza ??
                      'Recorrido autoguiado por visitante'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {tabDetalle === 'itinerario' && (
            <div className="table-card">
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Orden (RR1/RR2)</th>
                      <th>Hito Turístico (R11 INCLUYE)</th>
                      <th>Parroquia</th>
                      <th>Estancia Estimada</th>
                      <th>Horario / Condición</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rutaActiva.itinerario.map((paso) => (
                      <tr key={paso.orden_recorrido}>
                        <td>
                          <span className="badge badge--dark">
                            Paso #{paso.orden_recorrido}
                          </span>
                        </td>
                        <td>
                          <strong>{paso.nombre_hito}</strong>
                        </td>
                        <td>{paso.parroquia}</td>
                        <td>{paso.duracion_parada}</td>
                        <td>
                          <span className="badge badge--ok">{paso.acceso}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tabDetalle === 'vias' && (
            <div className="form-grid">
              <div className="filter-panel">
                <h3 style={{ marginBottom: '.75rem' }}>
                  Vías que Comprende la Ruta (R17 COMPRENDE)
                </h3>
                {Array.isArray(rutaActiva.vias) && rutaActiva.vias.length > 0 ? (
                  <ul style={{ display: 'grid', gap: '.5rem' }}>
                    {rutaActiva.vias.map((v) => (
                      <li
                        key={v}
                        style={{
                          padding: '.65rem .9rem',
                          background: '#fff',
                          borderRadius: '10px',
                        }}
                      >
                        <span
                          className="icon"
                          style={{
                            verticalAlign: 'middle',
                            marginRight: '.4rem',
                            color: 'var(--c-forest)',
                          }}
                        >
                          road
                        </span>
                        {v}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>Sin tramos viales específicos asociados.</p>
                )}
              </div>

              <div className="filter-panel">
                <h3 style={{ marginBottom: '.75rem' }}>
                  Paradas de Transbordo (R22 TRANSBORDA_EN)
                </h3>
                {Array.isArray(rutaActiva.paradas) && rutaActiva.paradas.length > 0 ? (
                  <ul style={{ display: 'grid', gap: '.5rem' }}>
                    {rutaActiva.paradas.map((p, idx) => (
                      <li
                        key={p}
                        style={{
                          padding: '.65rem .9rem',
                          background: '#fff',
                          borderRadius: '10px',
                        }}
                      >
                        <span
                          className="badge badge--ok"
                          style={{ marginRight: '.5rem' }}
                        >
                          Orden {idx + 1}
                        </span>
                        {p}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>No requiere paradas de transbordo.</p>
                )}
              </div>
            </div>
          )}

          {tabDetalle === 'comentarios' && (
            <div style={{ display: 'grid', gap: '1rem' }}>
              {resenasRuta.length > 0 ? (
                resenasRuta.map((ev) => (
                  <article key={ev.codigo_resena} className="filter-panel">
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        marginBottom: '.5rem',
                      }}
                    >
                      <strong>
                        {ev.visitante} ({ev.pais_de_origen})
                      </strong>
                      <span className="badge badge--ok">
                        <span className="icon" style={{ fontSize: '14px' }}>
                          verified
                        </span>{' '}
                        Recorrido verificado (RV2)
                      </span>
                    </div>
                    <p style={{ margin: '0 0 .5rem' }}>«{ev.opinion}»</p>
                    <small style={{ color: 'rgba(14,20,16,.65)', display: 'inline-flex', alignItems: 'center', gap: '.25rem', flexWrap: 'wrap' }}>
                      Calificación: {ev.calificacion}/5 <span className="icon" style={{ color: 'var(--c-orange)', fontSize: '15px' }}>star</span> · Seguridad percibida:{' '}
                      {ev.seguridad_percibida}/5 · Fecha: {ev.fecha_emision}
                    </small>
                  </article>
                ))
              ) : (
                <div className="filter-panel">
                  <p>Aún no hay evaluaciones registradas para esta ruta.</p>
                </div>
              )}
            </div>
          )}
        </div>
        {modalesCrud}
      </Layout>
    );
  }

  return (
    <Layout flush>
      <LoadingOverlay visible={c1 || c2} mensaje="Cargando rutas..." />
      {/* Banner de borde a borde con la imagen del casco histórico de El Hatillo */}
      <section
        className="page-banner page-banner--full"
        aria-labelledby="rutas-heading"
        style={{ '--banner-img': `url(${bannerHatillo})` }}
      >
        <div className="page-banner__inner wrap">
          <div className="page-banner__content">
            <h1 id="rutas-heading" className="page-banner__title">
              RUTAS
            </h1>
            <p className="page-banner__sub">
              Recorridos únicos para descubrir lo mejor de Venezuela
            </p>
          </div>
        </div>
      </section>

      <div className="wrap">

        {/* Layout a 2 columnas: Sidebar de Filtros + Catálogo de Rutas */}
        <div className="explorer-layout">
          <aside className="filter-panel" aria-label="Filtros de rutas">
            <div className="filter-panel__title">
              <span>Filtros</span>
              <button
                type="button"
                onClick={limpiarFiltros}
                style={{
                  border: 0,
                  background: 'transparent',
                  color: 'var(--c-orange)',
                  fontWeight: 700,
                  cursor: 'pointer',
                  fontSize: '.85rem',
                }}
              >
                Limpiar
              </button>
            </div>

            <div className="filter-group">
              <h3>Estado de origen</h3>
              {ESTADOS_ALL.map((est) => (
                <label key={est.id_estado} className="filter-check">
                  <input
                    type="checkbox"
                    checked={estadosSeleccionados.includes(est.nombre_estado)}
                    onChange={() => toggleEstado(est.nombre_estado)}
                  />
                  <span>{est.nombre_estado}</span>
                </label>
              ))}
            </div>

            <div className="filter-group">
              <h3>Duración</h3>
              {[
                { id: 'todas', label: 'Todas' },
                { id: 'corta', label: 'Hasta 3 horas (≤ 180 min)' },
                { id: 'media', label: '3 a 5 horas (181 - 300 min)' },
                { id: 'larga', label: 'Más de 5 horas (> 300 min)' },
              ].map((op) => (
                <label key={op.id} className="filter-check">
                  <input
                    type="radio"
                    name="duracion"
                    checked={duracionFiltro === op.id}
                    onChange={() => {
                      setDuracionFiltro(op.id);
                      setPagina(1);
                    }}
                  />
                  <span>{op.label}</span>
                </label>
              ))}
            </div>

            <div className="filter-group">
              <h3>Dificultad (RD4)</h3>
              {[
                { id: 'todas', label: 'Todas' },
                { id: 'bajo', label: 'Fácil (Bajo)' },
                { id: 'medio', label: 'Moderada (Medio)' },
                { id: 'alto', label: 'Difícil (Alto)' },
              ].map((op) => (
                <label key={op.id} className="filter-check">
                  <input
                    type="radio"
                    name="dificultad"
                    checked={dificultadFiltro === op.id}
                    onChange={() => {
                      setDificultadFiltro(op.id);
                      setPagina(1);
                    }}
                  />
                  <span>{op.label}</span>
                </label>
              ))}
            </div>

            <div className="filter-group">
              <h3>Especialización</h3>
              {[
                { id: 'todas', label: 'Todas (Fijas y Dinámicas)' },
                { id: 'fija', label: 'Rutas Fijas (Expertos)' },
                { id: 'dinámica', label: 'Rutas Dinámicas (Visitantes)' },
              ].map((op) => (
                <label key={op.id} className="filter-check">
                  <input
                    type="radio"
                    name="tipoRuta"
                    checked={tipoFiltro === op.id}
                    onChange={() => {
                      setTipoFiltro(op.id);
                      setPagina(1);
                    }}
                  />
                  <span>{op.label}</span>
                </label>
              ))}
            </div>
          </aside>

          <div>
            {/* Barra de búsqueda avanzada, ordenamiento dinámico y selector de vista */}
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
                  placeholder="Buscar por nombre de ruta, municipio, estado o descripción..."
                  aria-label="Buscar rutas"
                />
              </div>

              <div className="toolbar__controls">
                <select
                  className="select-pill"
                  value={`${sortBy}:${sortDir}`}
                  onChange={(e) => {
                    const [col, dir] = e.target.value.split(':');
                    setSortBy(col);
                    setSortDir(dir);
                  }}
                  aria-label="Ordenar rutas por"
                >
                  <option value="calificacion:desc">
                    Ordenar: Mejor valoradas
                  </option>
                  <option value="duracion_estimada:asc">
                    Duración: Menor a mayor
                  </option>
                  <option value="duracion_estimada:desc">
                    Duración: Mayor a menor
                  </option>
                  <option value="nombre_ruta:asc">Nombre: A - Z</option>
                  <option value="nombre_ruta:desc">Nombre: Z - A</option>
                </select>

                <button
                  type="button"
                  className={`btn btn--sm ${
                    vistaModo === 'tarjetas' ? 'btn--forest' : 'btn--outline'
                  }`}
                  onClick={() => setVistaModo('tarjetas')}
                >
                  <span className="icon">grid_view</span> Tarjetas
                </button>
                <button
                  type="button"
                  className={`btn btn--sm ${
                    vistaModo === 'tabla' ? 'btn--forest' : 'btn--outline'
                  }`}
                  onClick={() => setVistaModo('tabla')}
                >
                  <span className="icon">table_rows</span> Tabla CRUD
                </button>
                {puedeCrearRuta && (
                  <Link to="/rutas/nueva" className="btn btn--sm">
                    <span className="icon">add</span> Nueva ruta
                  </Link>
                )}
              </div>
            </div>

            {/* Vista 1: Grilla de Tarjetas (idéntica al mockup visual) */}
            {vistaModo === 'tarjetas' ? (
              <div className="cards-grid">
                {rutasPaginadas.map((ruta) => (
                  <article
                    key={`${ruta.id_estado}-${ruta.id_municipio}-${ruta.id_ruta}`}
                    className="media-card"
                  >
                    <div className="media-card__img-wrap">
                      <img
                        src={ruta.imagen}
                        alt={ruta.nombre_ruta}
                        className="media-card__img"
                      />
                      <span className="badge badge--dark media-card__badge">
                        {ruta.tipo} · {ruta.nombre_estado}
                      </span>
                    </div>

                    <div className="media-card__body">
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          gap: '.5rem',
                        }}
                      >
                        <h2 className="media-card__title">
                          {ruta.nombre_ruta}
                        </h2>
                        <span
                          style={{
                            color: 'var(--c-orange)',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '.2rem',
                          }}
                        >
                          <span className="icon" style={{ fontSize: '18px' }}>
                            star
                          </span>
                          {ruta.calificacion}
                        </span>
                      </div>

                      <div className="media-card__meta">
                        <span>
                          <span className="icon">schedule</span>
                          {ruta.duracion_estimada} min
                        </span>
                        <span>
                          <span className="icon">hiking</span>
                          Dificultad {ruta.nivel_dificultad}
                        </span>
                        <span>
                          <span className="icon">place</span>
                          {ruta.itinerario.length} hitos
                        </span>
                      </div>

                      <p
                        style={{
                          margin: '.3rem 0',
                          fontSize: '.92rem',
                          color: 'rgba(14,20,16,.78)',
                        }}
                      >
                        {ruta.descripcion}
                      </p>

                      <div className="media-card__footer">
                        <small style={{ color: 'rgba(14,20,16,.65)' }}>
                          Origen: {ruta.nombre_municipio}, {ruta.nombre_estado}
                        </small>
                        <button
                          type="button"
                          className="btn btn--forest btn--sm"
                          onClick={() => {
                            setRutaActiva(ruta);
                            setTabDetalle('descripcion');
                          }}
                        >
                          Ver detalles{' '}
                          <span className="icon">arrow_forward</span>
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              /* Vista 2: Tabla interactiva reutilizable (DataTable) con ordenamiento y paginado (W15) */
              <DataTable
                rows={rutasFiltradas}
                rowKey={(r) => `${r.id_estado}-${r.id_municipio}-${r.id_ruta}`}
                searchable={false}
                pageSizes={[4, 8, 12]}
                defaultPageSize={4}
                initialSort={{ key: 'calificacion', dir: 'desc' }}
                ariaLabel="Catálogo de rutas"
                emptyText="No se encontraron rutas con los filtros seleccionados."
                columns={[
                  {
                    key: 'nombre_ruta',
                    label: 'Nombre de la ruta',
                    render: (r) => <strong>{r.nombre_ruta}</strong>,
                  },
                  {
                    key: 'nombre_estado',
                    label: 'Municipio · Estado de origen',
                    value: (r) => `${r.nombre_municipio} · ${r.nombre_estado}`,
                  },
                  {
                    key: 'tipo',
                    label: 'Tipo',
                    render: (r) => <span className="badge badge--ok">{r.tipo}</span>,
                  },
                  {
                    key: 'duracion_estimada',
                    label: 'Duración',
                    render: (r) => `${r.duracion_estimada} min`,
                  },
                  {
                    key: 'nivel_dificultad',
                    label: 'Dificultad',
                  },
                  {
                    key: 'calificacion',
                    label: 'Calificación',
                    render: (r) => (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                        <span className="icon" style={{ color: 'var(--c-orange)', fontSize: '16px' }}>star</span>
                        {r.calificacion}
                      </span>
                    ),
                  },
                  {
                    key: 'acciones',
                    label: 'Acciones',
                    sortable: false,
                    searchable: false,
                    render: (r) => (
                      <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn--outline btn--sm"
                          onClick={() => {
                            setRutaActiva(r);
                            setTabDetalle('descripcion');
                          }}
                        >
                          Abrir ficha
                        </button>
                        {puedeEditarRuta && (
                          <button
                            type="button"
                            className="btn btn--forest btn--sm"
                            onClick={() => abrirEditarRuta(r)}
                          >
                            Editar
                          </button>
                        )}
                        {puedeEliminarRuta && (
                          <button
                            type="button"
                            className="btn btn--danger btn--sm"
                            onClick={() => { setErrorEliminarRuta(''); setRutaEliminando(r); }}
                          >
                            Eliminar
                          </button>
                        )}
                      </div>
                    ),
                  },
                ]}
              />
            )}

            {/* Paginado inferior solo para la vista de tarjetas (DataTable incluye su propio paginado) */}
            {vistaModo === 'tarjetas' && (
              <div
                className="pagination"
                style={{ marginTop: '1.25rem', borderRadius: '16px' }}
              >
                <span>
                  Mostrando <strong>{rutasPaginadas.length}</strong> de{' '}
                  <strong>{rutasFiltradas.length}</strong> rutas
                </span>
                <div className="pagination__btns">
                  <button
                    type="button"
                    className="page-btn"
                    disabled={pagina === 1}
                    onClick={() => setPagina((p) => Math.max(1, p - 1))}
                  >
                    ‹
                  </button>
                  {Array.from({ length: totalPaginas }, (_, idx) => idx + 1).map(
                    (num) => (
                      <button
                        key={num}
                        type="button"
                        className={`page-btn${
                          pagina === num ? ' is-active' : ''
                        }`}
                        onClick={() => setPagina(num)}
                      >
                        {num}
                      </button>
                    )
                  )}
                  <button
                    type="button"
                    className="page-btn"
                    disabled={pagina === totalPaginas}
                    onClick={() =>
                      setPagina((p) => Math.min(totalPaginas, p + 1))
                    }
                  >
                    ›
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      {modalesCrud}
    </Layout>
  );
}