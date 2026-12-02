// Centro de Reportes Estratégicos RG-01..05 y RC-01..05 | Autor: Andrés E. Gil B. (Equipo 9)
import { useEffect, useMemo, useState } from 'react';
import Layout from '../components/layout/Layout';
import PanelShell from '../components/panel/PanelShell';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  StatusFeedback,
} from '../components/feedback/StatusFeedback';
import { reportesAndresApi } from '../api/andresApi';
import { useAuth } from '../context/AuthContext';

const CATALOGO_REPORTES_UI = [
  { codigo: 'RG-01', rol: 'guia', titulo: 'Agenda de experiencias y cupos' },
  { codigo: 'RG-02', rol: 'guia', titulo: 'Desempeño de mis rutas' },
  { codigo: 'RG-03', rol: 'guia', titulo: 'Ingresos por credenciales validadas' },
  { codigo: 'RG-04', rol: 'guia', titulo: 'Incidencias activas en mis rutas' },
  { codigo: 'RG-05', rol: 'guia', titulo: 'Perfil de los visitantes de mis rutas' },
  { codigo: 'RC-01', rol: 'comercio_aliado', titulo: 'Rendimiento de experiencias promocionales' },
  { codigo: 'RC-02', rol: 'comercio_aliado', titulo: 'Conciliación de canjes' },
  { codigo: 'RC-03', rol: 'comercio_aliado', titulo: 'Tráfico de visitantes en mis rutas' },
  { codigo: 'RC-04', rol: 'comercio_aliado', titulo: 'Perfil del cliente' },
  { codigo: 'RC-05', rol: 'comercio_aliado', titulo: 'Alertas de vencimiento y cupo' },
];

const SEMAFORO_BADGE = {
  Rojo: 'badge--danger',
  Amarillo: 'badge--warn',
  Verde: 'badge--ok',
};

function DistributionList({ title, rows = [] }) {
  return (
    <div className="table-card" style={{ padding: '1rem 1.15rem', marginBottom: '1rem' }}>
      <h2 style={{ fontSize: '1.05rem', marginBottom: '.75rem' }}>{title}</h2>
      {rows.length === 0 ? (
        <p style={{ margin: 0, fontSize: '.88rem', color: 'rgba(14,20,16,.65)' }}>
          Sin registros para este filtro.
        </p>
      ) : (
        <div style={{ display: 'grid', gap: '.55rem' }}>
          {rows.map((row) => (
            <div key={row.categoria}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.88rem', marginBottom: '.2rem' }}>
                <strong>{row.categoria}</strong>
                <span>{row.cantidad} ({row.porcentaje}%)</span>
              </div>
              <div style={{ background: '#F5ECE1', borderRadius: '999px', height: '8px', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${row.porcentaje}%`,
                    height: '100%',
                    background: 'var(--c-orange)',
                    borderRadius: '999px',
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ReportesAndres() {
  const { user, token } = useAuth();

  const allowedReports = useMemo(() => {
    if (user?.rol === 'administrador') return CATALOGO_REPORTES_UI;
    return CATALOGO_REPORTES_UI.filter((r) => r.rol === user?.rol);
  }, [user?.rol]);

  const [selectedCodigo, setSelectedCodigo] = useState(allowedReports[0]?.codigo ?? 'RG-01');
  const activeCodigo = allowedReports.some((r) => r.codigo === selectedCodigo)
    ? selectedCodigo
    : (allowedReports[0]?.codigo ?? 'RG-01');

  const [desde, setDesde] = useState('2026-01-01');
  const [hasta, setHasta] = useState('2027-06-30');
  const [estado, setEstado] = useState('Todas');
  const [severidad, setSeveridad] = useState('Todas');
  const [ventanaDias, setVentanaDias] = useState('45');
  const [umbralOcupacion, setUmbralOcupacion] = useState('80');
  const [reloadTick, setReloadTick] = useState(0);

  const reqKey = `${activeCodigo}|${user?.rol ?? ''}|${user?.identificador ?? ''}|${desde}|${hasta}|${estado}|${severidad}|${ventanaDias}|${umbralOcupacion}|${reloadTick}`;
  const [reportState, setReportState] = useState({
    loadedKey: '',
    error: '',
    data: null,
  });

  const [exportStatus, setExportStatus] = useState(null);
  const [exporting, setExporting] = useState(false);

  const queryParams = useMemo(() => {
    const base = {};
    if (activeCodigo !== 'RC-05' && activeCodigo !== 'RG-04') {
      if (desde) base.desde = desde;
      if (hasta) base.hasta = hasta;
    }
    if ((activeCodigo === 'RG-01' || activeCodigo === 'RC-01') && estado !== 'Todas') {
      base.estado = estado;
    }
    if (activeCodigo === 'RG-04' && severidad !== 'Todas') {
      base.severidad = severidad;
    }
    if (activeCodigo === 'RC-05') {
      base.ventana_dias = ventanaDias;
      base.umbral_ocupacion = umbralOcupacion;
    }
    return base;
  }, [activeCodigo, desde, hasta, estado, severidad, ventanaDias, umbralOcupacion]);

  useEffect(() => {
    if (!token || !user || allowedReports.length === 0) return undefined;
    let cancelled = false;

    async function fetchReport() {
      try {
        const res = await reportesAndresApi.getData(activeCodigo, queryParams, token);
        if (cancelled) return;
        setReportState({
          loadedKey: reqKey,
          error: '',
          data: res,
        });
      } catch (err) {
        if (cancelled) return;
        setReportState((prev) => ({
          ...prev,
          loadedKey: reqKey,
          error: err.message || `No se pudo generar el reporte ${activeCodigo}.`,
        }));
      }
    }

    fetchReport();
    return () => {
      cancelled = true;
    };
  }, [reqKey, token, user, activeCodigo, queryParams, allowedReports.length]);

  const loading = allowedReports.length > 0 && reportState.loadedKey !== reqKey;
  const reportData = reportState.data;
  const error = reportState.error;

  const recargar = () => {
    setReportState((prev) => ({ ...prev, error: '' }));
    setReloadTick((t) => t + 1);
  };

  const handleExportPdf = async () => {
    if (!reportData) return;
    setExporting(true);
    setExportStatus(null);
    try {
      const blob = await reportesAndresApi.exportPdf(
        activeCodigo,
        { data: reportData },
        token
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${activeCodigo}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      setExportStatus({
        type: 'success',
        title: `PDF ${activeCodigo} descargado`,
        msg: 'Documento generado mediante jsreport.',
      });
    } catch (err) {
      setExportStatus({
        type: 'info',
        title: 'Previsualización en vivo activa (PDF requiere jsreport en ejecución)',
        msg: `${err.message} Verifica que jsreport Studio esté escuchando en http://localhost:5488.`,
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <Layout>
      <div className="wrap">
        <PanelShell>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', marginBottom: '1rem' }}>
            <div>
              <h1 style={{ fontSize: '1.7rem', marginBottom: '.25rem' }}>
                Centro de Reportes Estratégicos ({activeCodigo})
              </h1>
              <p style={{ margin: 0, color: 'rgba(14,20,16,.7)' }}>
                Reportes asignados en 1.ª Entrega para <strong>Guía (RG-01..05)</strong> y <strong>Comercio Aliado (RC-01..05)</strong> en PostgreSQL · Autor: Andrés E. Gil B.
              </p>
            </div>
            <button
              type="button"
              className="btn btn--sm"
              disabled={exporting || loading || !reportData}
              onClick={handleExportPdf}
            >
              <span className="icon">picture_as_pdf</span>
              {exporting ? 'Generando PDF...' : `Exportar ${activeCodigo} (PDF)`}
            </button>
          </div>

          {exportStatus && (
            <StatusFeedback
              type={exportStatus.type}
              title={exportStatus.title}
              message={exportStatus.msg}
            />
          )}

          {/* Selector de reportes permitidos según el rol */}
          <div className="tabs-bar" role="tablist" aria-label="Reportes disponibles para el rol">
            {allowedReports.map((rep) => (
              <button
                key={rep.codigo}
                type="button"
                role="tab"
                aria-selected={activeCodigo === rep.codigo}
                className={`tab-btn${activeCodigo === rep.codigo ? ' is-active' : ''}`}
                onClick={() => {
                  setSelectedCodigo(rep.codigo);
                  setExportStatus(null);
                }}
              >
                {rep.codigo} · {rep.titulo}
              </button>
            ))}
          </div>

          {/* Barra de parámetros */}
          <div className="toolbar">
            <div className="toolbar__controls">
              {activeCodigo !== 'RC-05' && activeCodigo !== 'RG-04' && (
                <>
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
                </>
              )}

              {(activeCodigo === 'RG-01' || activeCodigo === 'RC-01') && (
                <select
                  aria-label="Filtrar por estado de experiencia"
                  className="select-pill"
                  value={estado}
                  onChange={(e) => setEstado(e.target.value)}
                >
                  <option value="Todas">Estado: Todas</option>
                  <option value="Vigente">Vigente</option>
                  <option value="Por activar">Por activar</option>
                  <option value="Vencida">Vencida</option>
                </select>
              )}

              {activeCodigo === 'RG-04' && (
                <select
                  aria-label="Filtrar por severidad"
                  className="select-pill"
                  value={severidad}
                  onChange={(e) => setSeveridad(e.target.value)}
                >
                  <option value="Todas">Severidad: Todas</option>
                  <option value="crítico">Crítico</option>
                  <option value="medio">Medio</option>
                  <option value="bajo">Bajo</option>
                </select>
              )}

              {activeCodigo === 'RC-05' && (
                <>
                  <label style={{ fontSize: '.85rem', fontWeight: 700 }}>
                    Ventana (días):{' '}
                    <input
                      type="number"
                      min="1"
                      max="365"
                      className="select-pill"
                      style={{ width: '5.5rem' }}
                      value={ventanaDias}
                      onChange={(e) => setVentanaDias(e.target.value)}
                    />
                  </label>
                  <label style={{ fontSize: '.85rem', fontWeight: 700 }}>
                    Umbral ocupación (%):{' '}
                    <input
                      type="number"
                      min="10"
                      max="100"
                      className="select-pill"
                      style={{ width: '5.5rem' }}
                      value={umbralOcupacion}
                      onChange={(e) => setUmbralOcupacion(e.target.value)}
                    />
                  </label>
                </>
              )}
            </div>
          </div>

          {loading && <LoadingState message={`Consultando datos reales de ${activeCodigo} en PostgreSQL...`} />}
          {!loading && error && (
            <ErrorState title={`Error al cargar ${activeCodigo}`} message={error} onRetry={recargar} />
          )}

          {!loading && !error && reportData && (
            <>
              {activeCodigo === 'RC-02' && reportData.cuenta_bancaria && (
                <StatusFeedback
                  type="info"
                  title="Cuenta bancaria destino registrada para conciliación"
                  message={`Cuenta N.º ${reportData.cuenta_bancaria}`}
                />
              )}

              {/* KPIs */}
              <div className="kpi-grid">
                {(reportData.kpis ?? []).map((kpi) => (
                  <div key={kpi.label} className="kpi-card">
                    <span className="kpi-card__label">{kpi.label}</span>
                    <span className="kpi-card__value">{kpi.value}</span>
                  </div>
                ))}
              </div>

              {/* Contenido especializado por reporte */}
              {activeCodigo === 'RG-01' && (
                reportData.filas.length === 0 ? (
                  <EmptyState title="Sin experiencias en el filtro actual" message="Ajusta fechas o estado." />
                ) : (
                  <div className="table-card">
                    <div className="table-scroll">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Experiencia</th>
                            <th>Ruta</th>
                            <th>Comercio</th>
                            <th>Vigencia</th>
                            <th>Próxima visita</th>
                            <th>Vendidos / Cupo</th>
                            <th>% Ocupación</th>
                            <th>Emitidas sin canjear</th>
                          </tr>
                        </thead>
                        <tbody>
                          {reportData.filas.map((f) => (
                            <tr key={f.titulo_exper_promo}>
                              <td><strong>{f.titulo_exper_promo}</strong><br /><span className="badge badge--ok">{f.estado_calculado}</span></td>
                              <td>{f.nombre_ruta}</td>
                              <td>{f.comercio}</td>
                              <td>{f.fecha_activacion} a {f.fecha_vencimiento}</td>
                              <td>{f.proxima_visita}</td>
                              <td>{f.beneficiarios_vendidos} / {f.cupo_maximo}</td>
                              <td><strong>{f.ocupacion_pct}%</strong></td>
                              <td>{f.emitidas_sin_canjear}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )
              )}

              {activeCodigo === 'RG-02' && (
                reportData.filas.length === 0 ? (
                  <EmptyState title="Sin rutas en el filtro actual" message="Ajusta el rango de fechas." />
                ) : (
                  <div className="table-card">
                    <div className="table-scroll">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Ruta</th>
                            <th>Territorio</th>
                            <th>Recorridos completados</th>
                            <th>Duración real prom. vs. estimada</th>
                            <th>Calificación prom.</th>
                            <th>Seguridad prom.</th>
                            <th>Reseñas</th>
                          </tr>
                        </thead>
                        <tbody>
                          {reportData.filas.map((f) => (
                            <tr key={f.nombre_ruta}>
                              <td><strong>{f.nombre_ruta}</strong></td>
                              <td>{f.nombre_municipio}, {f.nombre_estado}</td>
                              <td>{f.recorridos_completados}</td>
                              <td>{f.duracion_real_prom} min / {f.duracion_estimada} min</td>
                              <td><strong>{f.calificacion_prom} / 5</strong></td>
                              <td>{f.seguridad_prom} / 5</td>
                              <td>{f.total_resenas}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )
              )}

              {activeCodigo === 'RG-03' && (
                reportData.filas.length === 0 ? (
                  <EmptyState title="Sin canjes validados en el rango" message="Ajusta las fechas del filtro." />
                ) : (
                  <>
                    <div className="table-card" style={{ marginBottom: '1.25rem' }}>
                      <div className="table-scroll">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Fecha y hora canje</th>
                              <th>Código</th>
                              <th>Hito / Experiencia</th>
                              <th>Beneficiarios</th>
                              <th>Monto (Bs.)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {reportData.filas.map((f) => (
                              <tr key={f.codigo_verificacion}>
                                <td>{f.fecha_hora_canje}</td>
                                <td><strong>{f.codigo_verificacion}</strong></td>
                                <td>{f.servicio_o_hito}</td>
                                <td>{f.nro_beneficiarios}</td>
                                <td><strong>{f.monto_abonado}</strong></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                    <div className="table-card">
                      <div className="table-scroll">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Mes</th>
                              <th>Credenciales validadas</th>
                              <th>Beneficiarios</th>
                              <th>Total del mes (Bs.)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(reportData.resumen_mensual ?? []).map((m) => (
                              <tr key={m.mes}>
                                <td><strong>{m.mes}</strong></td>
                                <td>{m.credenciales}</td>
                                <td>{m.beneficiarios}</td>
                                <td><strong>{m.total_monto}</strong></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </>
                )
              )}

              {activeCodigo === 'RG-04' && (
                reportData.filas.length === 0 ? (
                  <EmptyState title="Sin incidencias activas en tus rutas" message="No hay alertas activas o preliminares con ese filtro." />
                ) : (
                  <div className="table-card">
                    <div className="table-scroll">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>N.º Reporte</th>
                            <th>Ruta</th>
                            <th>Afectado</th>
                            <th>Tipo</th>
                            <th>Severidad</th>
                            <th>Estado</th>
                            <th>Narrativa</th>
                            <th>Resolución / Prórroga</th>
                          </tr>
                        </thead>
                        <tbody>
                          {reportData.filas.map((f) => (
                            <tr key={`${f.nro_de_reporte}-${f.nombre_ruta}`}>
                              <td><strong>#{f.nro_de_reporte}</strong></td>
                              <td>{f.nombre_ruta}</td>
                              <td>{f.nombre_afectado}</td>
                              <td>{f.tipo_afectado}</td>
                              <td><span className="badge badge--warn">{f.nivel_de_severidad}</span></td>
                              <td>{f.estado_incidencia}</td>
                              <td>{f.narrativa}</td>
                              <td>{f.fecha_limite}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )
              )}

              {activeCodigo === 'RG-05' && (
                <div className="two-col-panel">
                  <DistributionList title="País de origen" rows={reportData.por_pais} />
                  <DistributionList title="Idioma nativo" rows={reportData.por_idioma} />
                  <DistributionList title="Requerimiento de accesibilidad" rows={reportData.por_accesibilidad} />
                </div>
              )}

              {activeCodigo === 'RC-01' && (
                reportData.filas.length === 0 ? (
                  <EmptyState title="Sin experiencias promocionales en el filtro" message="Ajusta fechas o estado." />
                ) : (
                  <div className="table-card">
                    <div className="table-scroll">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Experiencia</th>
                            <th>Estado</th>
                            <th>Cred. vendidas</th>
                            <th>Beneficiarios</th>
                            <th>% Ocupación</th>
                            <th>Ingreso bruto (Bs.)</th>
                            <th>Descuento (Bs.)</th>
                            <th>Tasa canje</th>
                            <th>Tasa cancel.</th>
                            <th>Calif. ruta</th>
                          </tr>
                        </thead>
                        <tbody>
                          {reportData.filas.map((f) => (
                            <tr key={f.titulo_exper_promo}>
                              <td><strong>{f.titulo_exper_promo}</strong></td>
                              <td>{f.estado_calculado}</td>
                              <td>{f.credenciales_vendidas}</td>
                              <td>{f.beneficiarios} / {f.cupo_maximo}</td>
                              <td><strong>{f.ocupacion_pct}%</strong></td>
                              <td><strong>{f.ingreso_bruto}</strong></td>
                              <td>{f.descuento_otorgado}</td>
                              <td>{f.tasa_canje_pct}%</td>
                              <td>{f.tasa_cancelacion_pct}%</td>
                              <td>{f.calificacion_ruta} / 5</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )
              )}

              {activeCodigo === 'RC-02' && (
                reportData.filas.length === 0 ? (
                  <EmptyState title="Sin canjes registrados para conciliación" message="Ajusta el rango de fechas." />
                ) : (
                  <>
                    <div className="table-card" style={{ marginBottom: '1.25rem' }}>
                      <div className="table-scroll">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Fecha y hora canje</th>
                              <th>Código</th>
                              <th>Documento enmascarado</th>
                              <th>Hito / Servicio</th>
                              <th>Beneficiarios</th>
                              <th>Monto (Bs.)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {reportData.filas.map((f) => (
                              <tr key={f.codigo_verificacion}>
                                <td>{f.fecha_hora_canje}</td>
                                <td><strong>{f.codigo_verificacion}</strong></td>
                                <td>{f.documento_enmascarado}</td>
                                <td>{f.servicio_o_hito}</td>
                                <td>{f.nro_beneficiarios}</td>
                                <td><strong>{f.monto_abonado}</strong></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                    <div className="table-card">
                      <div className="table-scroll">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Fecha</th>
                              <th>Canjes</th>
                              <th>Beneficiarios</th>
                              <th>Subtotal diario (Bs.)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(reportData.subtotales_diarios ?? []).map((d) => (
                              <tr key={d.fecha}>
                                <td><strong>{d.fecha}</strong></td>
                                <td>{d.canjes}</td>
                                <td>{d.beneficiarios}</td>
                                <td><strong>{d.subtotal}</strong></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </>
                )
              )}

              {activeCodigo === 'RC-03' && (
                <>
                  <div className="table-card" style={{ marginBottom: '1.25rem' }}>
                    <div className="table-scroll">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Franja horaria</th>
                            <th>Lun</th>
                            <th>Mar</th>
                            <th>Mié</th>
                            <th>Jue</th>
                            <th>Vie</th>
                            <th>Sáb</th>
                            <th>Dom</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(reportData.matriz_calor ?? []).map((row) => (
                            <tr key={row.franja}>
                              <td><strong>{row.franja}</strong></td>
                              <td>{row.lun}</td>
                              <td>{row.mar}</td>
                              <td>{row.mie}</td>
                              <td>{row.jue}</td>
                              <td>{row.vie}</td>
                              <td>{row.sab}</td>
                              <td>{row.dom}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                  <div className="table-card">
                    <div className="table-scroll">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Top hitos por afluencia</th>
                            <th>Territorio</th>
                            <th>Pasos registrados</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(reportData.top_hitos ?? []).map((h) => (
                            <tr key={h.nombre_hito}>
                              <td><strong>{h.nombre_hito}</strong></td>
                              <td>{h.territorio}</td>
                              <td><strong>{h.pasos}</strong></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}

              {activeCodigo === 'RC-04' && (
                <div className="two-col-panel">
                  <DistributionList title="País de origen de clientes" rows={reportData.por_pais} />
                  <DistributionList title="Idioma nativo de clientes" rows={reportData.por_idioma} />
                </div>
              )}

              {activeCodigo === 'RC-05' && (
                reportData.filas.length === 0 ? (
                  <EmptyState title="Sin experiencias promocionales para evaluar" message="No hay promociones registradas." />
                ) : (
                  <div className="table-card">
                    <div className="table-scroll">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Experiencia promocional</th>
                            <th>Vencimiento</th>
                            <th>Días restantes</th>
                            <th>Cupo disponible</th>
                            <th>% Ocupación</th>
                            <th>Semáforo</th>
                          </tr>
                        </thead>
                        <tbody>
                          {reportData.filas.map((f) => (
                            <tr key={f.titulo_exper_promo}>
                              <td><strong>{f.titulo_exper_promo}</strong></td>
                              <td>{f.fecha_vencimiento}</td>
                              <td>{f.dias_restantes}</td>
                              <td>{f.cupo_disponible} / {f.cupo_maximo}</td>
                              <td><strong>{f.ocupacion_pct}%</strong></td>
                              <td>
                                <span className={`badge ${SEMAFORO_BADGE[f.semaforo] ?? 'badge--ok'}`}>
                                  {f.semaforo}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )
              )}
            </>
          )}
        </PanelShell>
      </div>
    </Layout>
  );
}
