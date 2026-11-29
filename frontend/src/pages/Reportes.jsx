import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Layout from '../components/layout/Layout';
import DataTable from '../components/common/DataTable';
import LoadingOverlay from '../components/common/LoadingOverlay';
import { useApi } from '../hooks/useApi';
import { REPORTES_CATALOGO } from '../data/mockData';
import '../styles/views.css';
import bannerReportes from '../assets/bg-hacienda-la-trinidad.jpg';

const REPORTES_VISITANTE = REPORTES_CATALOGO.filter((r) => r.rol === 'Visitante');

const DESCRIPCIONES = {
  'RV-01': 'Ficha integral del hito seleccionado con sus categorías, puntos de anclaje AR y rutas que lo incluyen.',
  'RV-02': 'Rutas disponibles filtradas por territorio (estado) y categoría patrimonial de sus hitos.',
  'RV-03': 'Itinerario paso a paso de una ruta con horarios de acceso y tiempo estimado por parada.',
  'RV-04': 'Valoraciones promedio, percepción de seguridad y reseñas verificadas de una ruta.',
  'RV-05': 'Detección de puntos de anclaje 3D cercanos dentro de su radio de activación (distancia euclidiana 3D ≤ r).',
  'RV-06': 'Paradas de transporte público asociadas a la ruta y estado de transitabilidad de sus vías.',
  'RV-07': 'Experiencias promocionales vigentes con comercios aliados y códigos de descuento.',
  'RV-08': 'Recomendador inteligente de rutas según tus intereses, tiempo máximo disponible y dificultad.',
  'RV-09': 'Certificado de recorrido patrimonial culminado con sello temporal de cada hito visitado.',
};

const haversine3D = (lat1, lng1, alt1, lat2, lng2, alt2) => {
  const cosLat = Math.cos((lat1 * Math.PI) / 180);
  const dx = (lat1 - lat2) * 111320;
  const dy = (lng1 - lng2) * 111320 * cosLat;
  const dz = (alt1 || 0) - (alt2 || 0);
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
};

export default function Reportes() {
  const [searchParams, setSearchParams] = useSearchParams();
  const codigoUrl = searchParams.get('codigo');
  const [codigoActivo, setCodigoActivo] = useState(
    REPORTES_VISITANTE.some((r) => r.codigo === codigoUrl) ? codigoUrl : 'RV-01'
  );

  useEffect(() => {
    if (codigoUrl && REPORTES_VISITANTE.some((r) => r.codigo === codigoUrl)) {
      setCodigoActivo(codigoUrl);
    }
  }, [codigoUrl]);

  const { data: estadosData, cargando: c1 } = useApi('/territorio/estados');
  const { data: hitosData, cargando: c2 } = useApi('/hitos');
  const { data: rutasData, cargando: c3 } = useApi('/rutas');
  const { data: recorridosData, cargando: c4 } = useApi('/recorridos');
  const { data: anclajesData } = useApi('/puntos-anclaje');
  const { data: experienciasData } = useApi('/experiencias');
  const { data: paradasData } = useApi('/paradas');

  const estados = estadosData ?? [];
  const hitos = hitosData ?? [];
  const rutas = rutasData ?? [];
  const recorridos = recorridosData ?? [];
  const anclajes = anclajesData ?? [];
  const experiencias = experienciasData ?? [];
  const paradas = paradasData ?? [];

  // Parámetros compartidos para los 9 reportes
  const [idHito, setIdHito] = useState('');
  const [idEstado, setIdEstado] = useState('');
  const [categoria, setCategoria] = useState('');
  const [idRuta, setIdRuta] = useState('');
  const [idRecorrido, setIdRecorrido] = useState('');

  // Parámetros RV-05 (AR)
  const [latVisitante, setLatVisitante] = useState('10.50610');
  const [lngVisitante, setLngVisitante] = useState('-66.91460');
  const [altVisitante, setAltVisitante] = useState('2.0');

  // Parámetros RV-08 (Recomendador)
  const [intereses, setIntereses] = useState(['monumento histórico']);
  const [duracionMax, setDuracionMax] = useState('240');
  const [dificultadPref, setDificultadPref] = useState('bajo');

  const hitoSel = useMemo(
    () => hitos.find((h) => String(h.id_hito) === String(idHito)) || hitos[0],
    [hitos, idHito]
  );

  const rutaSel = useMemo(
    () => rutas.find((r) => String(r.id_ruta) === String(idRuta)) || rutas[0],
    [rutas, idRuta]
  );

  const recSel = useMemo(
    () => recorridos.find((r) => String(r.id_recorrido) === String(idRecorrido)) || recorridos.find((r) => r.estado_recorrido === 'completado') || recorridos[0],
    [recorridos, idRecorrido]
  );

  // Cálculo RV-05 (misma fórmula 3D que el backend usando puntos de anclaje reales)
  const anclajesCercanos = useMemo(() => {
    const lat = parseFloat(latVisitante);
    const lng = parseFloat(lngVisitante);
    const alt = parseFloat(altVisitante) || 0;
    if (isNaN(lat) || isNaN(lng)) return [];
    const resultados = [];
    for (const a of anclajes) {
      const dist = haversine3D(lat, lng, alt, Number(a.latitud), Number(a.longitud), Number(a.altitud));
      if (dist <= Number(a.radio_activacion)) {
        resultados.push({
          ...a,
          distancia_m: Number(dist.toFixed(2)),
        });
      }
    }
    return resultados.sort((a, b) => a.distancia_m - b.distancia_m);
  }, [anclajes, latVisitante, lngVisitante, altVisitante]);

  // Cálculo RV-08 (misma fórmula de scoring que el backend usando rutas e hitos reales)
  const recomendaciones = useMemo(() => {
    return rutas.map((r) => {
      let score = 0;
      const hitosDeRuta = hitos.filter((h) =>
        (r.hitos || []).some((it) => it.nombre_hito === h.nombre_hito)
      );
      const cats = new Set(hitosDeRuta.flatMap((h) => h.categorias || []));
      for (const interes of intereses) {
        if (cats.has(interes)) score += 3;
      }
      if (dificultadPref && r.nivel_dificultad === dificultadPref) score += 2;
      if (duracionMax && r.duracion_estimada <= Number(duracionMax)) score += 1;
      return { ...r, score };
    }).sort((a, b) => b.score - a.score);
  }, [rutas, hitos, intereses, duracionMax, dificultadPref]);

  const toggleInteres = (cat) =>
    setIntereses((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );

  const infoActivo = REPORTES_VISITANTE.find((r) => r.codigo === codigoActivo);

  const descargarReporteApi = () => {
    const slug = codigoActivo.toLowerCase().replace('-', '');
    let url = `/api/reportes/${slug}`;
    if (codigoActivo === 'RV-01' && hitoSel) url += `?id_estado=${hitoSel.id_estado}&id_municipio=${hitoSel.id_municipio}&id_parroquia=${hitoSel.id_parroquia}&id_hito=${hitoSel.id_hito}`;
    if (codigoActivo === 'RV-02') url += `?id_estado=${idEstado}&categoria=${encodeURIComponent(categoria)}`;
    if ((codigoActivo === 'RV-03' || codigoActivo === 'RV-04' || codigoActivo === 'RV-06') && rutaSel) url += `?id_estado=${rutaSel.id_estado}&id_municipio=${rutaSel.id_municipio}&id_ruta=${rutaSel.id_ruta}`;
    if (codigoActivo === 'RV-05') url = `/api/puntos-anclaje/cercanos?lat=${latVisitante}&lng=${lngVisitante}&alt=${altVisitante}`;
    if (codigoActivo === 'RV-08') url = `/api/recomendador?intereses=${encodeURIComponent(intereses.join(','))}&duracion_max=${duracionMax}&dificultad=${dificultadPref}`;
    if (codigoActivo === 'RV-09' && recSel) url += `?id_visitante=${recSel.id_visitante}&id_estado=${recSel.id_estado}&id_municipio=${recSel.id_municipio}&id_ruta=${recSel.id_ruta}&fecha_hora_inicio=${encodeURIComponent(recSel.fecha_hora_inicio)}`;
    window.open(url, '_blank', 'noopener');
  };

  return (
    <Layout flush>
      <LoadingOverlay visible={c1 || c2 || c3 || c4} mensaje="Cargando reportes..." />
      <section
        className="page-banner page-banner--full"
        style={{ '--banner-img': `url(${bannerReportes})` }}
      >
        <div className="page-banner__inner wrap">
          <div className="page-banner__content">
            <h1 className="page-banner__title">Reportes del Visitante</h1>
            <p className="page-banner__sub">
              Consulta los 9 reportes interactivos del módulo de visitante (RV-01 a RV-09),
              incluyendo detección AR 3D y recomendación inteligente de rutas.
            </p>
          </div>
        </div>
      </section>

      <div className="wrap">
        <div className="explorer-layout">
          {/* Selector lateral de los 9 reportes */}
          <aside className="filter-panel" aria-label="Catálogo de reportes">
            <h2 className="filter-panel__title">Catálogo RV</h2>
            <ul className="territory-list" style={{ maxHeight: 'none' }}>
              {REPORTES_VISITANTE.map((rep) => (
                <li key={rep.codigo}>
                  <button
                    type="button"
                    className={`territory-item${codigoActivo === rep.codigo ? ' is-active' : ''}`}
                    onClick={() => setCodigoActivo(rep.codigo)}
                  >
                    <span className="territory-item__main">
                      <strong>{rep.codigo}</strong>
                      <span className="territory-item__ctx">{rep.titulo}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </aside>

          {/* Vista del reporte seleccionado */}
          <div>
            <div className="detail-panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.25rem' }}>
                <div>
                  <span className="badge badge--ok">{codigoActivo}</span>
                  <h2 style={{ fontSize: '1.55rem', marginTop: '0.45rem' }}>{infoActivo?.titulo}</h2>
                  <p style={{ margin: '0.3rem 0 0', opacity: 0.78 }}>{DESCRIPCIONES[codigoActivo]}</p>
                </div>
                <button type="button" className="btn btn--forest btn--sm" onClick={descargarReporteApi}>
                  <span className="icon" style={{ fontSize: 18 }}>picture_as_pdf</span> Exportar vía API
                </button>
              </div>

              {/* Parámetros según el reporte */}
              {codigoActivo === 'RV-01' && (
                <>
                  <div className="form-field">
                    <label htmlFor="rv01-hito">Seleccionar hito</label>
                    <select id="rv01-hito" className="select-pill" value={idHito} onChange={(e) => setIdHito(e.target.value)}>
                      {hitos.map((h) => (
                        <option key={`${h.id_estado}-${h.id_municipio}-${h.id_parroquia}-${h.id_hito}`} value={h.id_hito}>
                          {h.nombre_hito} ({h.nombre_estado})
                        </option>
                      ))}
                    </select>
                  </div>
                  {hitoSel && (
                    <div className="kv-grid" style={{ marginBottom: '1rem' }}>
                      <div className="kv-box"><small>Ubicación</small><strong>{hitoSel.nombre_parroquia} · {hitoSel.nombre_estado}</strong></div>
                      <div className="kv-box"><small>Estado</small><strong>{hitoSel.estado_operativo_hito}</strong></div>
                      <div className="kv-box"><small>Anclajes AR</small><strong>{hitoSel.anclajes_count ?? hitoSel.anclajes?.length ?? 0}</strong></div>
                      <div className="kv-box"><small>Acceso</small><strong>{hitoSel.es_libre_acceso ? 'Libre' : `${hitoSel.hora_apertura_hito} – ${hitoSel.horario_cierre_hito}`}</strong></div>
                    </div>
                  )}
                </>
              )}

              {codigoActivo === 'RV-02' && (
                <>
                  <div className="form-grid" style={{ marginBottom: '1rem' }}>
                    <div className="form-field">
                      <label htmlFor="rv02-est">Estado</label>
                      <select id="rv02-est" className="select-pill" value={idEstado} onChange={(e) => setIdEstado(e.target.value)}>
                        <option value="">Todos</option>
                        {estados.map((e) => <option key={e.id_estado} value={e.id_estado}>{e.nombre_estado}</option>)}
                      </select>
                    </div>
                    <div className="form-field">
                      <label htmlFor="rv02-cat">Categoría</label>
                      <select id="rv02-cat" className="select-pill" value={categoria} onChange={(e) => setCategoria(e.target.value)}>
                        <option value="">Todas</option>
                        <option value="monumento histórico">Monumento histórico</option>
                        <option value="patrimonio colonial">Patrimonio colonial</option>
                        <option value="sitio natural">Sitio natural</option>
                        <option value="plaza">Plaza</option>
                      </select>
                    </div>
                  </div>
                  <DataTable
                    rows={rutas.filter((r) => !idEstado || r.id_estado === Number(idEstado))}
                    rowKey={(r) => `${r.id_estado}-${r.id_municipio}-${r.id_ruta}`}
                    searchable={false}
                    pageSizes={[5, 10]}
                    columns={[
                      { key: 'nombre_ruta', label: 'Ruta' },
                      { key: 'nombre_estado', label: 'Estado' },
                      { key: 'tipo', label: 'Tipo' },
                      { key: 'duracion_estimada', label: 'Duración (min)' },
                      { key: 'nivel_dificultad', label: 'Dificultad' },
                    ]}
                  />
                </>
              )}

              {(codigoActivo === 'RV-03' || codigoActivo === 'RV-04' || codigoActivo === 'RV-06') && (
                <>
                  <div className="form-field">
                    <label htmlFor="rv-ruta">Seleccionar ruta</label>
                    <select id="rv-ruta" className="select-pill" value={idRuta} onChange={(e) => setIdRuta(e.target.value)}>
                      {rutas.map((r) => (
                        <option key={`${r.id_estado}-${r.id_municipio}-${r.id_ruta}`} value={r.id_ruta}>{r.nombre_ruta} ({r.tipo})</option>
                      ))}
                    </select>
                  </div>
                  {codigoActivo === 'RV-03' && (
                    <DataTable
                      rows={rutaSel?.hitos || []}
                      rowKey="orden_recorrido"
                      searchable={false}
                      pageSizes={[5, 10]}
                      columns={[
                        { key: 'orden_recorrido', label: '#' },
                        { key: 'nombre_hito', label: 'Hito' },
                      ]}
                    />
                  )}
                  {codigoActivo === 'RV-04' && (
                    <DataTable
                      rows={[]}
                      rowKey="codigo_resena"
                      searchable={false}
                      pageSizes={[5, 10]}
                      emptyText="No hay reseñas registradas para esta ruta aún."
                      columns={[
                        { key: 'visitante', label: 'Visitante' },
                        { key: 'calificacion', label: 'Nota' },
                        { key: 'seguridad_percibida', label: 'Seguridad' },
                        { key: 'opinion', label: 'Opinión' },
                      ]}
                    />
                  )}
                  {codigoActivo === 'RV-06' && (
                    <DataTable
                      rows={paradas.filter((p) => !rutaSel || p.nombre_estado === rutaSel.nombre_estado)}
                      rowKey="codigo_oficial"
                      searchable={false}
                      pageSizes={[5, 10]}
                      columns={[
                        { key: 'codigo_oficial', label: 'Código' },
                        { key: 'nombre_parada', label: 'Parada' },
                        { key: 'modalidad_transporte', label: 'Modalidad' },
                        { key: 'estado_parada', label: 'Estado' },
                      ]}
                    />
                  )}
                </>
              )}

              {codigoActivo === 'RV-05' && (
                <>
                  <div className="form-grid" style={{ marginBottom: '1rem' }}>
                    <div className="form-field">
                      <label htmlFor="ar-lat">Latitud visitante</label>
                      <input id="ar-lat" className="input-field" value={latVisitante} onChange={(e) => setLatVisitante(e.target.value)} />
                    </div>
                    <div className="form-field">
                      <label htmlFor="ar-lng">Longitud visitante</label>
                      <input id="ar-lng" className="input-field" value={lngVisitante} onChange={(e) => setLngVisitante(e.target.value)} />
                    </div>
                    <div className="form-field">
                      <label htmlFor="ar-alt">Altitud (m)</label>
                      <input id="ar-alt" className="input-field" value={altVisitante} onChange={(e) => setAltVisitante(e.target.value)} />
                    </div>
                  </div>
                  <DataTable
                    rows={anclajesCercanos}
                    rowKey="id_recurso_tridimensional"
                    searchable={false}
                    pageSizes={[5, 10]}
                    emptyText="No hay puntos de anclaje AR dentro de su radio de activación desde estas coordenadas."
                    columns={[
                      { key: 'nombre_hito', label: 'Hito' },
                      { key: 'id_recurso_tridimensional', label: 'Recurso 3D' },
                      { key: 'distancia_m', label: 'Distancia 3D (m)' },
                      { key: 'radio_activacion', label: 'Radio máx (m)' },
                    ]}
                  />
                </>
              )}

              {codigoActivo === 'RV-07' && (
                <DataTable
                  rows={experiencias}
                  rowKey="id_exper_promo"
                  searchable={false}
                  pageSizes={[5, 10]}
                  columns={[
                    { key: 'titulo_exper_promo', label: 'Experiencia' },
                    { key: 'razon_social', label: 'Comercio aliado' },
                    { key: 'porcentaje_descuento', label: 'Desc. (%)' },
                    { key: 'codigo_promocional', label: 'Código', value: (e) => e.codigo_promocional || '—' },
                  ]}
                />
              )}

              {codigoActivo === 'RV-08' && (
                <>
                  <div className="form-grid" style={{ marginBottom: '1rem' }}>
                    <div className="form-field">
                      <label htmlFor="rec-dur">Tiempo máximo (min)</label>
                      <input id="rec-dur" type="number" className="input-field" value={duracionMax} onChange={(e) => setDuracionMax(e.target.value)} />
                    </div>
                    <div className="form-field">
                      <label htmlFor="rec-dif">Dificultad preferida</label>
                      <select id="rec-dif" className="select-pill" value={dificultadPref} onChange={(e) => setDificultadPref(e.target.value)}>
                        <option value="bajo">Bajo</option>
                        <option value="medio">Medio</option>
                        <option value="alto">Alto</option>
                      </select>
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', marginBottom: '1.25rem' }}>
                    {['monumento histórico', 'patrimonio colonial', 'sitio natural', 'edificio religioso', 'plaza'].map((c) => (
                      <label key={c} className="filter-check">
                        <input type="checkbox" checked={intereses.includes(c)} onChange={() => toggleInteres(c)} />
                        {c}
                      </label>
                    ))}
                  </div>
                  <DataTable
                    rows={recomendaciones}
                    rowKey="id_ruta"
                    searchable={false}
                    pageSizes={[5, 10]}
                    columns={[
                      { key: 'score', label: 'Afinidad (pts)' },
                      { key: 'nombre_ruta', label: 'Ruta recomendada' },
                      { key: 'nombre_estado', label: 'Estado' },
                      { key: 'duracion_estimada', label: 'Duración (min)' },
                      { key: 'nivel_dificultad', label: 'Dificultad' },
                    ]}
                  />
                </>
              )}

              {codigoActivo === 'RV-09' && (
                <>
                  <div className="form-field">
                    <label htmlFor="rv09-rec">Recorrido culminado</label>
                    <select id="rv09-rec" className="select-pill" value={idRecorrido} onChange={(e) => setIdRecorrido(e.target.value)}>
                      {recorridos.filter((r) => r.estado_recorrido === 'completado').map((r) => (
                        <option key={r.id_recorrido} value={r.id_recorrido}>
                          #{r.codigo_display || r.id_recorrido} — {r.nombre_ruta} ({r.nombre_visitante})
                        </option>
                      ))}
                    </select>
                  </div>
                  {recSel && (
                    <div className="qr-ticket">
                      <div>
                        <span className="badge badge--ok">Pasaporte Turístico Certificado</span>
                        <h3 style={{ margin: '0.5rem 0 0.25rem' }}>{recSel.nombre_ruta}</h3>
                        <p style={{ margin: 0, opacity: 0.78 }}>
                          Visitante: <strong>{recSel.nombre_visitante}</strong> · {(recSel.hitos || []).length} hitos completados
                        </p>
                      </div>
                      <div className="qr-box" aria-hidden="true" />
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
