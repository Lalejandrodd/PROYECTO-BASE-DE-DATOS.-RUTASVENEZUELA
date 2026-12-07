// Reportes de la institución (RI-01 a RI-09) y del administrador (RA-01 a RA-03) | Autor: Lilian
// Una sola página para los 12 reportes: cada reporte trae { kpis, secciones } y aquí se dibujan igual.
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Layout from '../components/layout/Layout';
import DataTable from '../components/common/DataTable';
import { ProtectedRoute, StatusFeedback } from '../components/auth/ProtectedRoute';
import { CampoTexto, CampoSelect } from '../components/form/Campos';
import { useApi } from '../hooks/useApi';
import { qs } from '../api/client';
import { dominios } from '../api/transporte';
import { useAuth } from '../context/AuthContext';
import '../styles/views.css';
import '../styles/andres-modules.css';
import banner from '../assets/bg-teatro.jpg';

const BASE_URL = import.meta.env.VITE_API_URL ?? '/api';

const hoy = () => new Date().toISOString().slice(0, 10);
const FILTROS_INICIALES = {
  nivel: 'estado', id_estado: '', desde: '2026-01-01', hasta: hoy(), categoria: '', severidad: '',
  tipo: '', modalidad: '', umbral: '3', tipo_hallazgo: '', rol: '',
};

const NIVELES = [
  { value: 'estado', label: 'Estado' }, { value: 'municipio', label: 'Municipio' },
  { value: 'parroquia', label: 'Parroquia' }, { value: 'hito', label: 'Hito' },
];
const SEVERIDADES = ['bajo', 'medio', 'crítico'];
const ROLES = [
  { value: 'visitante', label: 'Visitante' }, { value: 'guia', label: 'Guía' },
  { value: 'comercio_aliado', label: 'Comercio aliado' }, { value: 'institucion', label: 'Institución' },
  { value: 'administrador', label: 'Administrador' },
];
const HALLAZGOS = [
  'Hito sin anclaje de realidad aumentada', 'Hito sin horario', 'Hito sin categoría', 'Ruta fija sin guía',
  'Ruta con menos de 2 hitos', 'Parada sin vía', 'Vía sin conexiones', 'Experiencia con hitos fuera de su ruta',
];

const GRUPOS = {
  RI: { titulo: 'Observatorio institucional', subtitulo: 'Afluencia, conservación de hitos, incidencias, red vial y transporte, demanda, seguridad, accesibilidad y perfil de los visitantes.' },
  RA: { titulo: 'Reportes del administrador', subtitulo: 'Panel general de la plataforma, calidad del catálogo y crecimiento de las cuentas.' },
};

// Muestra solo los filtros que usa el reporte elegido.
function Filtros({ parametros, f, cambiar, estados }) {
  const usa = (p) => parametros.includes(p);
  return (
    <div className="form-grid">
      {usa('nivel') && <CampoSelect label="Nivel territorial" name="nivel" value={f.nivel} onChange={cambiar} opciones={NIVELES} vacio={null} />}
      {usa('id_estado') && <CampoSelect label="Estado" name="id_estado" value={f.id_estado} onChange={cambiar} opciones={estados} vacio="Todo el país" />}
      {usa('desde') && <CampoTexto type="date" label="Desde" name="desde" value={f.desde} onChange={cambiar} />}
      {usa('hasta') && <CampoTexto type="date" label="Hasta" name="hasta" value={f.hasta} onChange={cambiar} />}
      {usa('categoria') && <CampoTexto label="Categoría del hito" name="categoria" value={f.categoria} onChange={cambiar} ayuda="Ejemplo: plaza, museo, iglesia" />}
      {usa('severidad') && <CampoSelect label="Severidad" name="severidad" value={f.severidad} onChange={cambiar} opciones={SEVERIDADES} vacio="Todas" />}
      {usa('tipo') && <CampoSelect label="Tipo de vía" name="tipo" value={f.tipo} onChange={cambiar} opciones={dominios.tipos} vacio="Todos" />}
      {usa('modalidad') && <CampoSelect label="Modalidad" name="modalidad" value={f.modalidad} onChange={cambiar} opciones={dominios.modalidades} vacio="Todas" />}
      {usa('umbral') && <CampoTexto type="number" label="Seguridad menor que" name="umbral" value={f.umbral} onChange={cambiar} min={1} max={5} step="0.5" />}
      {usa('tipo_hallazgo') && <CampoSelect label="Tipo de hallazgo" name="tipo_hallazgo" value={f.tipo_hallazgo} onChange={cambiar} opciones={HALLAZGOS} vacio="Todos" />}
      {usa('rol') && <CampoSelect label="Rol" name="rol" value={f.rol} onChange={cambiar} opciones={ROLES} vacio="Todos" />}
    </div>
  );
}

function Contenido() {
  const { user, token } = useAuth();
  const [searchParams] = useSearchParams();
  const grupo = searchParams.get('grupo') === 'RA' && user?.rol === 'administrador' ? 'RA' : 'RI';

  const catalogo = useApi('/reportes-gestion', { token });
  const reportes = useMemo(
    () => (catalogo.data ?? []).filter((r) => r.codigo.startsWith(grupo)),
    [catalogo.data, grupo],
  );
  const [elegido, setElegido] = useState(null);
  const actual = reportes.find((r) => r.codigo === elegido) ?? reportes[0];

  const [f, setF] = useState(FILTROS_INICIALES);
  const cambiar = (name, valor) => setF((x) => ({ ...x, [name]: valor }));
  // Solo se mandan los filtros del reporte elegido
  const filtros = actual ? Object.fromEntries(actual.parametros.map((p) => [p, f[p]])) : {};

  const estadosApi = useApi('/territorio/estados');
  const estados = (estadosApi.data ?? []).map((e) => ({ value: String(e.id_estado), label: e.nombre_estado }));

  const reporte = useApi(actual ? `/reportes-gestion/${actual.codigo}${qs(filtros)}` : null, { token });
  const [errorPdf, setErrorPdf] = useState(null);

  const descargarPdf = async () => {
    setErrorPdf(null);
    try {
      const res = await fetch(`${BASE_URL}/reportes-gestion/${actual.codigo}/pdf${qs(filtros)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error?.message ?? 'No se pudo generar el PDF.');
      }
      const url = URL.createObjectURL(await res.blob());
      const enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = `${actual.codigo}.pdf`;
      enlace.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setErrorPdf(e.message);
    }
  };

  return (
    <>
      <section className="page-banner page-banner--full" style={{ '--banner-img': `url(${banner})` }}>
        <div className="page-banner__inner wrap">
          <div className="page-banner__content">
            <h1 className="page-banner__title">{GRUPOS[grupo].titulo}</h1>
            <p className="page-banner__sub">{GRUPOS[grupo].subtitulo}</p>
          </div>
        </div>
      </section>

      <div className="wrap explorer-layout" style={{ paddingBlock: '2rem' }}>
        <aside className="filter-panel" aria-label="Lista de reportes">
          <h2 className="filter-panel__title">Reportes</h2>
          {catalogo.error && <StatusFeedback type="error" title="No se pudo cargar la lista" message={catalogo.error.message} />}
          <ul className="territory-list" style={{ maxHeight: 'none' }}>
            {reportes.map((r) => (
              <li key={r.codigo}>
                <button type="button" className={`territory-item${actual?.codigo === r.codigo ? ' is-active' : ''}`}
                  onClick={() => setElegido(r.codigo)}>
                  <span className="territory-item__main">
                    <strong>{r.codigo}</strong>
                    <span className="territory-item__ctx">{r.titulo}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </aside>

        {actual && (
          <section className="detail-panel">
            <span className="badge badge--warn">{actual.codigo}</span>
            <h2 style={{ fontSize: '1.4rem', margin: '.5rem 0 .25rem' }}>{actual.titulo}</h2>
            <p style={{ marginTop: 0 }}>{actual.descripcion}</p>

            <Filtros parametros={actual.parametros} f={f} cambiar={cambiar} estados={estados} />
            <div style={{ display: 'flex', gap: '.75rem', flexWrap: 'wrap', margin: '0 0 1.25rem' }}>
              <button type="button" className="btn btn--forest btn--sm" onClick={reporte.recargar}>
                <span className="icon">refresh</span> Actualizar
              </button>
              <button type="button" className="btn btn--outline btn--sm" onClick={descargarPdf} disabled={!reporte.data}>
                <span className="icon">picture_as_pdf</span> Descargar PDF
              </button>
            </div>
            {errorPdf && <StatusFeedback type="error" title="No se pudo descargar" message={errorPdf} />}

            {reporte.cargando && <p>Cargando el reporte…</p>}
            {reporte.error && <StatusFeedback type="error" title="No se pudo generar el reporte" message={reporte.error.message} />}

            {reporte.data && !reporte.cargando && !reporte.error && (
              <>
                <div className="kpi-grid">
                  {reporte.data.kpis.map((k) => (
                    <div className="kpi-card" key={k.label}>
                      <span className="kpi-card__label">{k.label}</span>
                      <span className="kpi-card__value" style={{ fontSize: '1.35rem' }}>{k.value}</span>
                    </div>
                  ))}
                </div>
                {reporte.data.secciones.map((s) => (
                  <div key={s.titulo} style={{ marginBottom: '1.75rem' }}>
                    <h3 style={{ fontSize: '1.1rem', marginBottom: '.25rem' }}>{s.titulo}</h3>
                    {s.nota && <small style={{ display: 'block', marginBottom: '.5rem' }}>{s.nota}</small>}
                    <DataTable
                      columns={s.columnas}
                      rows={s.filas.map((fila, i) => ({ ...fila, _fila: i }))}
                      rowKey="_fila"
                      pageSizes={[10, 25, 50]}
                      emptyText="Sin registros para estos filtros."
                      ariaLabel={s.titulo}
                    />
                  </div>
                ))}
              </>
            )}
          </section>
        )}
      </div>
    </>
  );
}

export default function ReportesGestion() {
  return (
    <Layout flush>
      <ProtectedRoute allowedRoles={['institucion', 'administrador']}>
        <Contenido />
      </ProtectedRoute>
    </Layout>
  );
}