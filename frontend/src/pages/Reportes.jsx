import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Layout from '../components/layout/Layout';
import DataTable from '../components/common/DataTable';
import LoadingOverlay from '../components/common/LoadingOverlay';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import { REPORTES_CATALOGO } from '../data/mockData';
import '../styles/views.css';
import bannerReportes from '../assets/bg-hacienda-la-trinidad.jpg';

const REPORTES_VISITANTE = REPORTES_CATALOGO.filter((r) => r.rol === 'Visitante');

const CATALOGO_OTROS_ROLES = {
  institucion: {
    titulo: 'Reportes de Institución',
    subtitulo: 'Tableros de afluencia territorial, conservación de hitos, incidencias y accesibilidad (RI-01 a RI-09).',
    responsable: 'Módulo Institucional (Lilian)',
    items: [
      { codigo: 'RI-01', titulo: 'Afluencia de visitantes por territorio' },
      { codigo: 'RI-02', titulo: 'Estado de conservación y operatividad de hitos' },
      { codigo: 'RI-03', titulo: 'Tablero de incidencias y tiempos de respuesta' },
      { codigo: 'RI-04', titulo: 'Incidencias vencidas o sin verificar' },
      { codigo: 'RI-05', titulo: 'Estado de la red vial y del transporte' },
      { codigo: 'RI-06', titulo: 'Demanda de servicios en ruta' },
      { codigo: 'RI-07', titulo: 'Percepción de seguridad' },
      { codigo: 'RI-08', titulo: 'Accesibilidad e inclusión' },
      { codigo: 'RI-09', titulo: 'Perfil del visitante' },
    ],
  },
  guia: {
    titulo: 'Reportes del Guía',
    subtitulo: 'Agenda de experiencias, desempeño de rutas, ingresos, incidencias y perfil de visitantes (RG-01 a RG-05).',
    responsable: 'Módulo de Guías (Andrés)',
    items: [
      { codigo: 'RG-01', titulo: 'Agenda de experiencias y cupos' },
      { codigo: 'RG-02', titulo: 'Desempeño de mis rutas' },
      { codigo: 'RG-03', titulo: 'Ingresos por credenciales validadas' },
      { codigo: 'RG-04', titulo: 'Incidencias activas en mis rutas' },
      { codigo: 'RG-05', titulo: 'Perfil de los visitantes de mis rutas' },
    ],
  },
  administrador: {
    titulo: 'Reportes del Administrador',
    subtitulo: 'Panel general de plataforma, auditoría de calidad del catálogo y crecimiento por rol (RA-01 a RA-03).',
    responsable: 'Módulo Administrativo (Lilian)',
    items: [
      { codigo: 'RA-01', titulo: 'Panel general de la plataforma' },
      { codigo: 'RA-02', titulo: 'Auditoría de calidad del catálogo' },
      { codigo: 'RA-03', titulo: 'Crecimiento y actividad por rol' },
    ],
  },
};

const DESCRIPCIONES = {
  'RV-01': 'Ficha integral del hito seleccionado con sus categorías, rutas que lo incluyen, paradas cercanas, incidencias y recursos AR.',
  'RV-02': 'Rutas disponibles filtradas por territorio, categoría patrimonial, tipo, dificultad y duración máxima.',
  'RV-03': 'Servicios e hitos en ruta con distancia acumulada, tiempo estimado de llegada (ETA), disponibilidad y estado operativo.',
  'RV-04': 'Promedio de calificación, seguridad percibida y reseñas verificadas de una ruta.',
  'RV-05': 'Detección de puntos de anclaje 3D cercanos dentro del radio de búsqueda (distancia euclidiana 3D).',
  'RV-06': 'Paradas de trasbordo asociadas a la ruta, tarifas, accesibilidad y operatividad de sus vías.',
  'RV-07': 'Experiencias promocionales vigentes con comercios aliados, descuentos, cupo disponible y códigos promocionales.',
  'RV-08': 'Recomendación inteligente de rutas según tiempo disponible, intereses, modo de transporte y accesibilidad.',
  'RV-09': 'El pasaporte turístico: historial de rutas completadas, hitos visitados, estados recorridos y certificado.',
};

const haversine3D = (lat1, lng1, alt1, lat2, lng2, alt2) => {
  const cosLat = Math.cos((lat1 * Math.PI) / 180);
  const dx = (lat1 - lat2) * 111320;
  const dy = (lng1 - lng2) * 111320 * cosLat;
  const dz = (alt1 || 0) - (alt2 || 0);
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
};

export default function Reportes() {
  const { user, isAuthenticated } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const rolActual = isAuthenticated && user?.rol ? user.rol : 'invitado';
  const rolUrl = (searchParams.get('rol') || 'visitante').toLowerCase();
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
  const { data: experienciasData } = useApi('/reportes/rv07');
  const { data: paradasData } = useApi('/paradas');

  const estados = estadosData ?? [];
  const hitos = hitosData ?? [];
  const rutas = rutasData ?? [];
  const recorridos = recorridosData ?? [];
  const anclajes = anclajesData ?? [];
  const experiencias = experienciasData?.experiencias ?? [];
  const paradas = paradasData ?? [];

  // Parámetros compartidos
  const [idHito, setIdHito] = useState('');
  const [idEstado, setIdEstado] = useState('');
  const [categoria, setCategoria] = useState('');
  const [tipoRutaFiltro, setTipoRutaFiltro] = useState('');
  const [dificultadFiltro, setDificultadFiltro] = useState('');
  const [duracionMaxFiltro, setDuracionMaxFiltro] = useState('');
  const [idRuta, setIdRuta] = useState('');
  const [idRecorrido, setIdRecorrido] = useState('');

  // Parámetros RV-05 (AR)
  const [latVisitante, setLatVisitante] = useState('10.50610');
  const [lngVisitante, setLngVisitante] = useState('-66.91460');
  const [altVisitante, setAltVisitante] = useState('2.0');
  const [radioBusqueda, setRadioBusqueda] = useState('300');

  // Parámetros RV-08 (Recomendador)
  const [intereses, setIntereses] = useState(['monumento histórico']);
  const [duracionMax, setDuracionMax] = useState('240');
  const [dificultadPref, setDificultadPref] = useState('bajo');
  const [modoPref, setModoPref] = useState('a pie');
  const [reqAccesibilidad, setReqAccesibilidad] = useState(false);

  const hitoSel = useMemo(
    () => hitos.find((h) => String(h.id_hito) === String(idHito)) || hitos[0],
    [hitos, idHito]
  );

  const rutaSel = useMemo(
    () => rutas.find((r) => String(r.id_ruta) === String(idRuta)) || rutas[0],
    [rutas, idRuta]
  );

  const recSel = useMemo(
    () => recorridos.find((r) => String(r.id_recorrido) === String(idRecorrido))
      || recorridos.find((r) => r.estado_recorrido === 'completado')
      || recorridos[0],
    [recorridos, idRecorrido]
  );

  // Consultas reales de detalle para RV-01, RV-03, RV-04, RV-06
  const rv01Path = hitoSel
    ? `/reportes/rv01?id_estado=${hitoSel.id_estado}&id_municipio=${hitoSel.id_municipio}&id_parroquia=${hitoSel.id_parroquia}&id_hito=${hitoSel.id_hito}`
    : null;
  const { data: rv01Data } = useApi(rv01Path);

  const rv03Path = rutaSel
    ? `/reportes/rv03?id_estado=${rutaSel.id_estado}&id_municipio=${rutaSel.id_municipio}&id_ruta=${rutaSel.id_ruta}`
    : null;
  const { data: rv03Data } = useApi(rv03Path);

  const rv04Path = rutaSel
    ? `/reportes/rv04?id_estado=${rutaSel.id_estado}&id_municipio=${rutaSel.id_municipio}&id_ruta=${rutaSel.id_ruta}`
    : null;
  const { data: rv04Data } = useApi(rv04Path);

  const rv06Path = rutaSel
    ? `/reportes/rv06?id_estado=${rutaSel.id_estado}&id_municipio=${rutaSel.id_municipio}&id_ruta=${rutaSel.id_ruta}`
    : null;
  const { data: rv06Data } = useApi(rv06Path);

  // RV-02 filtrado
  const rutasRv02 = useMemo(() => {
    return rutas.filter((r) => {
      if (idEstado && r.id_estado !== Number(idEstado)) return false;
      if (tipoRutaFiltro && r.tipo.toLowerCase() !== tipoRutaFiltro.toLowerCase()) return false;
      if (dificultadFiltro && r.nivel_dificultad !== dificultadFiltro) return false;
      if (duracionMaxFiltro && r.duracion_estimada > Number(duracionMaxFiltro)) return false;
      if (categoria) {
        const hitosDeRuta = hitos.filter((h) => (r.hitos || []).some((it) => it.nombre_hito === h.nombre_hito));
        if (!hitosDeRuta.some((h) => (h.categorias || []).includes(categoria))) return false;
      }
      return true;
    });
  }, [rutas, hitos, idEstado, tipoRutaFiltro, dificultadFiltro, duracionMaxFiltro, categoria]);

  // RV-05 cálculo 3D
  const anclajesEvaluados = useMemo(() => {
    const lat = parseFloat(latVisitante);
    const lng = parseFloat(lngVisitante);
    const alt = parseFloat(altVisitante) || 0;
    const rad = parseFloat(radioBusqueda) || 300;
    if (isNaN(lat) || isNaN(lng)) return [];
    return anclajes
      .map((a) => {
        const dist = haversine3D(lat, lng, alt, Number(a.latitud), Number(a.longitud), Number(a.altitud));
        return {
          ...a,
          distancia_m: Number(dist.toFixed(2)),
          dentro_radio: dist <= rad ? 'Sí' : 'No',
        };
      })
      .filter((a) => a.distancia_m <= rad)
      .sort((a, b) => a.distancia_m - b.distancia_m);
  }, [anclajes, latVisitante, lngVisitante, altVisitante, radioBusqueda]);

  // RV-08 scoring 0-100
  const recomendaciones = useMemo(() => {
    return rutas.map((r) => {
      const hitosDeRuta = hitos.filter((h) =>
        (r.hitos || []).some((it) => it.nombre_hito === h.nombre_hito)
      );
      const cats = new Set(hitosDeRuta.flatMap((h) => h.categorias || []));
      const coincidencias = intereses.filter((i) => cats.has(i));
      let score = 0;
      if (intereses.length > 0) score += Math.round((coincidencias.length / intereses.length) * 50);
      if (dificultadPref && r.nivel_dificultad === dificultadPref) score += 25;
      if (!duracionMax || r.duracion_estimada <= Number(duracionMax)) score += 25;
      return {
        ...r,
        score,
        coincidencia_str: coincidencias.length ? coincidencias.join(', ') : 'General',
        accesible_str: reqAccesibilidad ? (r.nivel_dificultad === 'bajo' ? 'Sí' : 'Parcial') : 'Sí',
      };
    }).sort((a, b) => b.score - a.score);
  }, [rutas, hitos, intereses, duracionMax, dificultadPref, reqAccesibilidad]);

  // RV-09 totales del pasaporte
  const recorridosCompletados = useMemo(
    () => recorridos.filter((r) => r.estado_recorrido === 'completado'),
    [recorridos]
  );
  const hitosVisitadosTotal = useMemo(
    () => recorridosCompletados.reduce((acc, r) => acc + (r.hitos?.filter((h) => h.fecha_hora_visita).length ?? 0), 0),
    [recorridosCompletados]
  );
  const estadosVisitadosTotal = useMemo(
    () => new Set(recorridosCompletados.map((r) => r.nombre_estado)).size,
    [recorridosCompletados]
  );

  const toggleInteres = (cat) =>
    setIntereses((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );

  const infoActivo = REPORTES_VISITANTE.find((r) => r.codigo === codigoActivo);
  const puedeVerOtroRol =
    rolUrl !== 'visitante' &&
    Boolean(CATALOGO_OTROS_ROLES[rolUrl]) &&
    (rolActual === 'administrador' || rolActual === rolUrl);
  const otroRol = puedeVerOtroRol ? CATALOGO_OTROS_ROLES[rolUrl] : null;

  const descargarReporteApi = () => {
    const slug = codigoActivo.toLowerCase().replace('-', '');
    let url = `/api/reportes/${slug}`;
    if (codigoActivo === 'RV-01' && hitoSel) url += `?id_estado=${hitoSel.id_estado}&id_municipio=${hitoSel.id_municipio}&id_parroquia=${hitoSel.id_parroquia}&id_hito=${hitoSel.id_hito}`;
    if (codigoActivo === 'RV-02') url += `?id_estado=${idEstado}&categoria=${encodeURIComponent(categoria)}`;
    if ((codigoActivo === 'RV-03' || codigoActivo === 'RV-04' || codigoActivo === 'RV-06') && rutaSel) url += `?id_estado=${rutaSel.id_estado}&id_municipio=${rutaSel.id_municipio}&id_ruta=${rutaSel.id_ruta}`;
    if (codigoActivo === 'RV-05') url = `/api/puntos-anclaje/cercanos?lat=${latVisitante}&lng=${lngVisitante}&alt=${altVisitante}&radio=${parseFloat(radioBusqueda) || 300}`;
    if (codigoActivo === 'RV-08') url = `/api/recomendador?intereses=${encodeURIComponent(intereses.join(','))}&duracion_max=${duracionMax}&dificultad=${dificultadPref}`;
    if (codigoActivo === 'RV-09' && recSel) url += `?id_visitante=${recSel.id_visitante}&id_estado=${recSel.id_estado}&id_municipio=${recSel.id_municipio}&id_ruta=${recSel.id_ruta}&fecha_hora_inicio=${encodeURIComponent(recSel.fecha_hora_inicio)}`;
    window.open(url, '_blank', 'noopener');
  };

  return (
    <Layout flush>
      <LoadingOverlay visible={c1 || c2 || c3 || c4} />
      <section
        className="page-banner page-banner--full"
        style={{ '--banner-img': `url(${bannerReportes})` }}
      >
        <div className="page-banner__inner wrap">
          <div className="page-banner__content">
            <h1 className="page-banner__title">
              {otroRol ? otroRol.titulo : 'Reportes del Visitante'}
            </h1>
            <p className="page-banner__sub">
              {otroRol
                ? otroRol.subtitulo
                : 'Consulta los 9 reportes interactivos del módulo de visitante (RV-01 a RV-09), alineados con los requisitos y mockups de la Primera Entrega.'}
            </p>
          </div>
        </div>
      </section>

      <div className="wrap">
        {otroRol ? (
          <div className="detail-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
              <div>
                <span className="badge badge--warn">{otroRol.responsable}</span>
                <h2 style={{ fontSize: '1.4rem', marginTop: '0.5rem' }}>{otroRol.titulo}</h2>
              </div>
              <button
                type="button"
                className="btn btn--forest btn--sm"
                onClick={() => setSearchParams({ rol: 'visitante' })}
              >
                Ir a Reportes del Visitante (RV-01 a RV-09)
              </button>
            </div>
            <DataTable
              rows={otroRol.items}
              rowKey="codigo"
              searchable={false}
              pageSizes={[10]}
              columns={[
                { key: 'codigo', label: 'Código' },
                { key: 'titulo', label: 'Reporte (Primera Entrega)' },
                { key: 'estado', label: 'Estado', value: () => 'Definido en Primera Entrega' },
              ]}
            />
          </div>
        ) : (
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

                {/* RV-01: Ficha integral del hito y cobertura en rutas */}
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
                      <>
                        <div className="kv-grid" style={{ marginBottom: '1.25rem' }}>
                          <div className="kv-box"><small>Ubicación</small><strong>{hitoSel.nombre_estado} / {hitoSel.nombre_municipio} / {hitoSel.nombre_parroquia}</strong></div>
                          <div className="kv-box"><small>Coordenadas</small><strong>{hitoSel.latitud_hito}, {hitoSel.longitud_hito} · {hitoSel.elevacion_hito} m</strong></div>
                          <div className="kv-box"><small>Estado operativo</small><strong>{hitoSel.estado_operativo_hito}</strong></div>
                          <div className="kv-box"><small>Acceso</small><strong>{hitoSel.es_libre_acceso ? 'Libre acceso' : `${hitoSel.hora_apertura_hito} – ${hitoSel.horario_cierre_hito}`}</strong></div>
                          <div className="kv-box"><small>Calificación promedio</small><strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>{rv01Data?.hito?.calificacion_promedio ?? '—'} <span className="icon" style={{ color: 'var(--c-orange)', fontSize: '18px' }}>star</span></strong></div>
                          <div className="kv-box"><small>Seguridad promedio</small><strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>{rv01Data?.hito?.seguridad_promedio ?? '—'} <span className="icon" style={{ color: 'var(--c-orange)', fontSize: '18px' }}>star</span></strong></div>
                          <div className="kv-box"><small>N.º de recursos AR</small><strong>{hitoSel.anclajes_count ?? rv01Data?.hito?.anclajes?.length ?? 0}</strong></div>
                          <div className="kv-box"><small>Incidencias activas</small><strong>{rv01Data?.incidencias_activas?.length ?? 0}</strong></div>
                        </div>
                        <h3 style={{ fontSize: '1.05rem', marginBottom: '0.6rem' }}>Rutas que incluyen el hito</h3>
                        <DataTable
                          rows={rv01Data?.rutas ?? []}
                          rowKey="nombre_ruta"
                          searchable={false}
                          pageSizes={[5, 10]}
                          emptyText="Este hito aún no forma parte de ninguna ruta registrada."
                          columns={[
                            { key: 'nombre_ruta', label: 'Nombre' },
                            { key: 'tipo', label: 'Tipo' },
                            { key: 'orden_recorrido', label: 'Posición en secuencia' },
                            { key: 'duracion_estimada', label: 'Duración (min)' },
                            { key: 'nivel_dificultad', label: 'Dificultad' },
                          ]}
                        />
                      </>
                    )}
                  </>
                )}

                {/* RV-02: Rutas por categoría y territorio */}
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
                          <option value="casco histórico">Casco histórico</option>
                          <option value="hacienda histórica">Hacienda histórica</option>
                          <option value="patrimonio natural">Patrimonio natural</option>
                          <option value="plaza">Plaza</option>
                          <option value="museo">Museo</option>
                        </select>
                      </div>
                      <div className="form-field">
                        <label htmlFor="rv02-tipo">Tipo de ruta</label>
                        <select id="rv02-tipo" className="select-pill" value={tipoRutaFiltro} onChange={(e) => setTipoRutaFiltro(e.target.value)}>
                          <option value="">Todas</option>
                          <option value="Fija">Fija</option>
                          <option value="Dinámica">Dinámica</option>
                        </select>
                      </div>
                      <div className="form-field">
                        <label htmlFor="rv02-dif">Dificultad</label>
                        <select id="rv02-dif" className="select-pill" value={dificultadFiltro} onChange={(e) => setDificultadFiltro(e.target.value)}>
                          <option value="">Todas</option>
                          <option value="bajo">Bajo</option>
                          <option value="medio">Medio</option>
                          <option value="alto">Alto</option>
                        </select>
                      </div>
                      <div className="form-field">
                        <label htmlFor="rv02-dur">Duración máxima (min)</label>
                        <input id="rv02-dur" type="number" className="input-field" placeholder="Ej. 240" value={duracionMaxFiltro} onChange={(e) => setDuracionMaxFiltro(e.target.value)} />
                      </div>
                    </div>
                    <DataTable
                      rows={rutasRv02}
                      rowKey={(r) => `${r.id_estado}-${r.id_municipio}-${r.id_ruta}`}
                      searchable={false}
                      pageSizes={[5, 10]}
                      columns={[
                        { key: 'nombre_ruta', label: 'Ruta' },
                        { key: 'origen', label: 'Municipio y estado', value: (r) => `${r.nombre_municipio}, ${r.nombre_estado}` },
                        { key: 'tipo', label: 'Tipo' },
                        { key: 'duracion_estimada', label: 'Duración (min)' },
                        { key: 'nivel_dificultad', label: 'Dificultad' },
                        { key: 'total_hitos', label: 'N.º hitos', value: (r) => r.hitos?.length ?? 0 },
                        { key: 'guia', label: 'Guía / Curador', value: (r) => r.guia_curador || 'Visitante' },
                      ]}
                    />
                  </>
                )}

                {/* RV-03, RV-04, RV-06 */}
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
                        rows={rv03Data?.servicios ?? []}
                        rowKey="orden_recorrido"
                        searchable={false}
                        pageSizes={[5, 10]}
                        columns={[
                          { key: 'orden_recorrido', label: 'Orden' },
                          { key: 'nombre_hito', label: 'Servicio / Hito' },
                          { key: 'tipo', label: 'Tipo' },
                          { key: 'distancia_acum_km', label: 'Dist. acum. (km)' },
                          { key: 'eta_min', label: 'ETA (min)' },
                          { key: 'abierto_ahora', label: 'Abierto ahora' },
                          { key: 'estado_operativo_hito', label: 'Estado operativo' },
                        ]}
                      />
                    )}
                    {codigoActivo === 'RV-04' && (
                      <>
                        <div className="kv-grid" style={{ marginBottom: '1rem' }}>
                          <div className="kv-box"><small>Promedio de calificación</small><strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>{rv04Data?.resumen?.calificacion_promedio ?? 0} <span className="icon" style={{ color: 'var(--c-orange)', fontSize: '18px' }}>star</span></strong></div>
                          <div className="kv-box"><small>Promedio de seguridad</small><strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>{rv04Data?.resumen?.seguridad_promedio ?? 0} <span className="icon" style={{ color: 'var(--c-orange)', fontSize: '18px' }}>star</span></strong></div>
                          <div className="kv-box"><small>N.º de reseñas</small><strong>{rv04Data?.resumen?.total_resenas ?? 0}</strong></div>
                        </div>
                        <DataTable
                          rows={rv04Data?.resenas ?? []}
                          rowKey="codigo_resena"
                          searchable={false}
                          pageSizes={[5, 10]}
                          emptyText="No hay reseñas registradas para esta ruta aún."
                          columns={[
                            { key: 'fecha_emision', label: 'Fecha', value: (r) => new Date(r.fecha_emision).toLocaleDateString('es-VE') },
                            { key: 'calificacion', label: 'Calificación' },
                            { key: 'seguridad_percibida', label: 'Seguridad' },
                            { key: 'opinion', label: 'Opinión' },
                            { key: 'marca_verificada_recorr', label: 'Verificada', value: (r) => (r.marca_verificada_recorr ? 'Sí' : 'No') },
                            { key: 'pais_de_origen', label: 'País del autor' },
                          ]}
                        />
                      </>
                    )}
                    {codigoActivo === 'RV-06' && (
                      <DataTable
                        rows={(rv06Data?.paradas?.length ? rv06Data.paradas : paradas.filter((p) => !rutaSel || p.nombre_estado === rutaSel.nombre_estado))}
                        rowKey="codigo_oficial"
                        searchable={false}
                        pageSizes={[5, 10]}
                        columns={[
                          { key: 'codigo_oficial', label: 'Código' },
                          { key: 'nombre_parada', label: 'Parada' },
                          { key: 'modalidad_transporte', label: 'Modalidad' },
                          { key: 'tarifa_basica', label: 'Tarifa (Bs)' },
                          { key: 'accesibilidad_parada', label: 'Accesibilidad' },
                          { key: 'nombre_via', label: 'Vía asociada', value: (p) => p.nombre_via || '—' },
                          { key: 'apta_trasbordo', label: 'Apta trasbordo', value: (p) => p.apta_trasbordo || (p.estado_parada === 'activa' ? 'Sí' : 'No') },
                        ]}
                      />
                    )}
                  </>
                )}

                {/* RV-05: Recursos AR cercanos */}
                {codigoActivo === 'RV-05' && (
                  <>
                    <div className="form-grid" style={{ marginBottom: '1rem' }}>
                      <div className="form-field">
                        <label htmlFor="ar-lat">Latitud</label>
                        <input id="ar-lat" className="input-field" value={latVisitante} onChange={(e) => setLatVisitante(e.target.value)} />
                      </div>
                      <div className="form-field">
                        <label htmlFor="ar-lng">Longitud</label>
                        <input id="ar-lng" className="input-field" value={lngVisitante} onChange={(e) => setLngVisitante(e.target.value)} />
                      </div>
                      <div className="form-field">
                        <label htmlFor="ar-alt">Elevación de origen (m)</label>
                        <input id="ar-alt" className="input-field" value={altVisitante} onChange={(e) => setAltVisitante(e.target.value)} />
                      </div>
                      <div className="form-field">
                        <label htmlFor="ar-rad">Radio de búsqueda (m)</label>
                        <input id="ar-rad" type="number" className="input-field" value={radioBusqueda} onChange={(e) => setRadioBusqueda(e.target.value)} />
                      </div>
                    </div>
                    <DataTable
                      rows={anclajesEvaluados}
                      rowKey="id_recurso_tridimensional"
                      searchable={false}
                      pageSizes={[5, 10]}
                      emptyText="No hay puntos de anclaje AR dentro del radio de búsqueda desde estas coordenadas."
                      columns={[
                        { key: 'nombre_hito', label: 'Hito' },
                        { key: 'id_recurso_tridimensional', label: 'id_recurso_tridimensional' },
                        { key: 'distancia_m', label: 'Distancia 3D (m)' },
                        { key: 'azimut', label: 'Azimut' },
                        { key: 'inclinacion', label: 'Inclinación' },
                        { key: 'rotacion', label: 'Rotación' },
                        { key: 'escala', label: 'Escala' },
                        { key: 'dentro_radio', label: 'Dentro de radio' },
                      ]}
                    />
                  </>
                )}

                {/* RV-07: Experiencias promocionales vigentes */}
                {codigoActivo === 'RV-07' && (
                  <DataTable
                    rows={experiencias}
                    rowKey="id_exper_promo"
                    searchable={false}
                    pageSizes={[5, 10]}
                    columns={[
                      { key: 'titulo_exper_promo', label: 'Título' },
                      { key: 'razon_social', label: 'Comercio' },
                      { key: 'hitos_incluidos', label: 'Hitos incluidos', value: (e) => e.hitos_incluidos || '—' },
                      { key: 'precio', label: 'Precio (Bs)' },
                      { key: 'porcentaje_descuento', label: '% desc.' },
                      { key: 'precio_final', label: 'Precio final (Bs)', value: (e) => e.precio_final ?? e.precio },
                      { key: 'cupo_maximo', label: 'Cupo máx.' },
                      { key: 'vence_en_dias', label: 'Vence en (días)', value: (e) => e.vence_en_dias ?? '—' },
                      { key: 'codigo_promocional', label: 'Código', value: (e) => e.codigo_promocional || '—' },
                    ]}
                  />
                )}

                {/* RV-08: Recomendación inteligente */}
                {codigoActivo === 'RV-08' && (
                  <>
                    <div className="form-grid" style={{ marginBottom: '1rem' }}>
                      <div className="form-field">
                        <label htmlFor="rec-dur">Tiempo disponible (min)</label>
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
                      <div className="form-field">
                        <label htmlFor="rec-modo">Modo de transporte</label>
                        <select id="rec-modo" className="select-pill" value={modoPref} onChange={(e) => setModoPref(e.target.value)}>
                          <option value="a pie">A pie</option>
                          <option value="bicicleta">Bicicleta</option>
                          <option value="transporte público">Transporte público</option>
                          <option value="vehículo adaptado">Vehículo adaptado</option>
                        </select>
                      </div>
                      <div className="form-field" style={{ justifyContent: 'flex-end' }}>
                        <label className="filter-check">
                          <input type="checkbox" checked={reqAccesibilidad} onChange={(e) => setReqAccesibilidad(e.target.checked)} />
                          Requiere accesibilidad
                        </label>
                      </div>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', marginBottom: '1.25rem' }}>
                      {['monumento histórico', 'casco histórico', 'hacienda histórica', 'patrimonio natural', 'plaza', 'museo'].map((c) => (
                        <label key={c} className="filter-check">
                          <input type="checkbox" checked={intereses.includes(c)} onChange={() => toggleInteres(c)} />
                          {c.charAt(0).toUpperCase() + c.slice(1)}
                        </label>
                      ))}
                    </div>
                    <DataTable
                      rows={recomendaciones}
                      rowKey={(r) => `${r.id_estado}-${r.id_municipio}-${r.id_ruta}`}
                      searchable={false}
                      pageSizes={[5, 10]}
                      columns={[
                        { key: 'nombre_ruta', label: 'Ruta' },
                        { key: 'score', label: 'Puntaje afinidad (0-100)' },
                        { key: 'duracion_estimada', label: 'Duración (min)' },
                        { key: 'nivel_dificultad', label: 'Dificultad' },
                        { key: 'coincidencia_str', label: 'Coincidencia categorías' },
                        { key: 'accesible_str', label: 'Accesibilidad' },
                        { key: 'mejor_horario_inicio', label: 'Mejor horario' },
                      ]}
                    />
                  </>
                )}

                {/* RV-09: El pasaporte turístico */}
                {codigoActivo === 'RV-09' && (
                  <>
                    <div className="kv-grid" style={{ marginBottom: '1.25rem' }}>
                      <div className="kv-box"><small>Rutas completadas</small><strong>{recorridosCompletados.length}</strong></div>
                      <div className="kv-box"><small>Hitos visitados</small><strong>{hitosVisitadosTotal}</strong></div>
                      <div className="kv-box"><small>Estados visitados</small><strong>{estadosVisitadosTotal}</strong></div>
                    </div>
                    <DataTable
                      rows={recorridosCompletados}
                      rowKey="id_recorrido"
                      searchable={false}
                      pageSizes={[5, 10]}
                      columns={[
                        { key: 'nombre_ruta', label: 'Ruta' },
                        { key: 'fecha_hora_inicio', label: 'Inicio', value: (r) => new Date(r.fecha_hora_inicio).toLocaleDateString('es-VE') },
                        { key: 'fecha_hora_fin', label: 'Fin', value: (r) => r.fecha_hora_fin ? new Date(r.fecha_hora_fin).toLocaleDateString('es-VE') : '—' },
                        { key: 'hitos_ratio', label: 'Hitos visitados/total', value: (r) => `${r.hitos?.filter((h) => h.fecha_hora_visita).length ?? 0} / ${r.hitos?.length ?? 0}` },
                      ]}
                    />
                    <div className="form-field" style={{ marginTop: '1.25rem' }}>
                      <label htmlFor="rv09-rec">Certificado de recorrido culminado</label>
                      <select id="rv09-rec" className="select-pill" value={idRecorrido} onChange={(e) => setIdRecorrido(e.target.value)}>
                        {recorridosCompletados.map((r) => (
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
                            Visitante: <strong>{recSel.nombre_visitante}</strong> · {(recSel.hitos || []).length} hitos en ruta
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
        )}
      </div>
    </Layout>
  );
}
