// Pantalla Transporte: paradas, vías y paradas por ruta (RF-29, RF-36, RV-06) | Autor: Lilian (Equipo 9)
import { useState } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../components/layout/Layout';
import DataTable from '../components/common/DataTable';
import { StatusFeedback } from '../components/auth/ProtectedRoute';
import { CampoSelect } from '../components/form/Campos';
import { useApi } from '../hooks/useApi';
import { qs } from '../api/client';
import { dominios } from '../api/transporte';
import '../styles/views.css';
import banner from '../assets/bg-maracaibo.jpg';

const ICONO_MODALIDAD = { metro: 'subway', 'autobús urbano': 'directions_bus', embarcadero: 'directions_boat', teleférico: 'gondola_lift' };
const fmtModalidad = (m) =>
  String(m ?? '')
    .split(' ')
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : ''))
    .join(' ');
const BADGE_VIA = { abierta: 'badge--ok', 'cierre parcial': 'badge--warn', 'cierre total': 'badge--danger' };
const BADGE_PARADA = { activa: 'badge--ok', 'en mantenimiento': 'badge--warn', 'fuera de servicio': 'badge--danger' };

// Muestra cargando / error / vacío, o el contenido si hay datos
function Estado({ cargando, error, recargar, vacio, children }) {
  if (cargando) return <StatusFeedback type="loading" title="Cargando datos…" />;
  if (error) return <StatusFeedback type="error" title="No se pudieron cargar los datos" message={error.message} onRetry={recargar} />;
  if (vacio) return <StatusFeedback type="empty" title="No hay resultados" message="Prueba con otros filtros." />;
  return children;
}

function PestanaParadas() {
  const [modalidad, setModalidad] = useState('');
  const [codigo, setCodigo] = useState(null);
  const lista = useApi(`/paradas${qs({ modalidad })}`);
  const detalle = useApi(codigo ? `/paradas/${encodeURIComponent(codigo)}` : null);
  const p = detalle.data;

  return (
    <>
      <div className="tabs-bar" role="tablist" aria-label="Modalidad">
        {['', ...dominios.modalidades].map((m) => (
          <button key={m || 'todas'} type="button" role="tab" aria-selected={modalidad === m}
            className={`tab-btn${modalidad === m ? ' is-active' : ''}`} onClick={() => setModalidad(m)}>
            {m && <span className="icon" style={{ fontSize: 18, marginRight: 4 }}>{ICONO_MODALIDAD[m]}</span>}
            {m ? fmtModalidad(m) : 'Todas'}
          </button>
        ))}
      </div>

      <Estado {...lista} vacio={lista.data?.length === 0}>
        <DataTable
          rows={lista.data ?? []}
          rowKey="codigo_oficial"
          onRowClick={(r) => setCodigo(r.codigo_oficial)}
          ariaLabel="Paradas de transbordo"
          columns={[
            { key: 'codigo_oficial', label: 'Código', render: (r) => <code>{r.codigo_oficial}</code> },
            { key: 'nombre_parada', label: 'Parada' },
            { key: 'modalidad_transporte', label: 'Modalidad', value: (r) => fmtModalidad(r.modalidad_transporte) },
            { key: 'nombre_estado', label: 'Ubicación', value: (r) => `${r.nombre_parroquia}, ${r.nombre_municipio}, ${r.nombre_estado}` },
            { key: 'horario', label: 'Horario', value: (r) => `${r.hora_apertura_parada} – ${r.hora_cierre_parada}` },
            { key: 'tarifa_basica', label: 'Tarifa', align: 'right', value: (r) => r.tarifa_basica.toFixed(2) },
            { key: 'estado_parada', label: 'Estado', render: (r) => <span className={`badge ${BADGE_PARADA[r.estado_parada]}`}>{r.estado_parada}</span> },
            { key: 'apta_trasbordo', label: 'Disponible para trasbordo', value: (r) => (r.apta_trasbordo ? 'sí' : 'no'),
              render: (r) => <span className={`badge ${r.apta_trasbordo ? 'badge--ok' : 'badge--danger'}`}>{r.apta_trasbordo ? 'Sí' : 'No: vía cerrada'}</span> },
          ]}
        />
      </Estado>

      {codigo && (
        <section className="filter-panel" style={{ marginTop: '1.5rem' }} aria-live="polite">
          <Estado {...detalle}>
            {p && (
              <>
                <h2 style={{ fontSize: '1.25rem' }}>{p.nombre_parada} <code>{p.codigo_oficial}</code></h2>
                <p>{fmtModalidad(p.modalidad_transporte)} · cada {p.frecuencia_paso_min} min · capacidad {p.capac_maxima} · accesibilidad: {p.accesibilidad_parada}</p>
                <div className="form-grid">
                  <div>
                    <h3>Instalaciones</h3>
                    <ul>{p.instalaciones.map((i) => <li key={i}>{i}</li>)}</ul>
                  </div>
                  <div>
                    <h3>Vías donde se ubica</h3>
                    <ul>{p.vias.map((v) => <li key={v.id_via}>{v.nombre_via} <span className={`badge ${BADGE_VIA[v.estado_transitabilidad]}`}>{v.estado_transitabilidad}</span></li>)}</ul>
                  </div>
                  <div>
                    <h3>Hitos cercanos</h3>
                    <ul>{p.hitos_cercanos.map((h) => <li key={h.id_hito}>{h.nombre_hito}: {h.distancia} m</li>)}</ul>
                  </div>
                  <div>
                    <h3>Trasbordo en rutas</h3>
                    <ul>{p.rutas_trasbordo.map((r) => <li key={`${r.id_estado}-${r.id_municipio}-${r.id_ruta}`}>{r.nombre_ruta} (orden {r.orden_trasbordo})</li>)}</ul>
                  </div>
                </div>
              </>
            )}
          </Estado>
        </section>
      )}
    </>
  );
}

function PestanaVias() {
  const [estado, setEstado] = useState('');
  const lista = useApi(`/vias${qs({ estado })}`);
  return (
    <Estado {...lista} vacio={lista.data?.length === 0}>
      <DataTable
        rows={lista.data ?? []}
        rowKey="id_via"
        ariaLabel="Vías"
        toolbar={(
          <select className="select-pill" value={estado} onChange={(e) => setEstado(e.target.value)} aria-label="Transitabilidad">
            <option value="">Todas las vías</option>
            {dominios.transitabilidad.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        )}
        columns={[
          { key: 'nombre_via', label: 'Vía' },
          { key: 'tipo_de_infraestructura', label: 'Tipo' },
          { key: 'condiciones_de_terreno', label: 'Terreno' },
          { key: 'modos_de_recorrido', label: 'Modos permitidos', value: (r) => r.modos_de_recorrido.join(', ') },
          { key: 'estado_transitabilidad', label: 'Transitabilidad',
            render: (r) => <span className={`badge ${BADGE_VIA[r.estado_transitabilidad]}`}>{r.estado_transitabilidad}</span> },
          { key: 'total_paradas', label: 'Paradas', align: 'right' },
        ]}
      />
    </Estado>
  );
}

function PestanaPorRuta() {
  const [ruta, setRuta] = useState('');
  const opciones = useApi('/paradas/rutas-con-trasbordo'); // rutas que tienen paradas de transbordo
  const [id_estado, id_municipio, id_ruta] = ruta ? ruta.split('-') : [];
  const paradas = useApi(ruta ? `/paradas/por-ruta${qs({ id_estado, id_municipio, id_ruta })}` : null);
  const rutas = (opciones.data ?? []).map((r) => ({
    value: `${r.id_estado}-${r.id_municipio}-${r.id_ruta}`,
    label: `${r.nombre_ruta} (${r.nombre_municipio}, ${r.nombre_estado}) · ${r.total_paradas} paradas`,
  }));

  return (
    <>
      <CampoSelect label="Ruta" name="ruta" value={ruta} onChange={(_, v) => setRuta(v)} opciones={rutas} vacio="Elige una ruta" />
      {ruta && (
        <Estado {...paradas} vacio={paradas.data?.length === 0}>
          <ol className="filter-panel">
            {paradas.data?.map((p) => (
              <li key={p.codigo_oficial} style={{ marginBottom: '.6rem' }}>
                <strong>{p.orden_trasbordo}. {p.nombre_parada}</strong> ({p.modalidad_transporte}) ·
                {' '}{p.hora_apertura_parada}–{p.hora_cierre_parada} · tarifa {p.tarifa_basica.toFixed(2)} ·
                {' '}vías: {p.vias.map((v) => `${v.nombre_via} (${v.estado_transitabilidad})`).join(', ')}
              </li>
            ))}
          </ol>
          <small>No se muestran las paradas cuya vía tiene cierre total.</small>
        </Estado>
      )}
    </>
  );
}

function PestanaPorHito() {
  const [hito, setHito] = useState('');
  const opciones = useApi('/paradas/hitos-con-paradas');
  const paradas = useApi(hito ? `/paradas/cercanas-a-hito/${hito}` : null);
  const hitos = (opciones.data ?? []).map((h) => ({
    value: `${h.id_estado}-${h.id_municipio}-${h.id_parroquia}-${h.id_hito}`,
    label: `${h.nombre_hito} (${h.nombre_estado})`,
  }));

  return (
    <>
      <CampoSelect label="Hito" name="hito" value={hito} onChange={(_, v) => setHito(v)} opciones={hitos} vacio="Elige un hito" />
      {hito && (
        <Estado {...paradas} vacio={paradas.data?.length === 0}>
          <DataTable
            rows={paradas.data ?? []}
            rowKey="codigo_oficial"
            searchable={false}
            ariaLabel="Paradas cercanas al hito"
            initialSort={{ key: 'distancia', dir: 'asc' }}
            columns={[
              { key: 'distancia', label: 'Distancia (m)', align: 'right' },
              { key: 'nombre_parada', label: 'Parada' },
              { key: 'modalidad_transporte', label: 'Modalidad', value: (r) => fmtModalidad(r.modalidad_transporte) },
              { key: 'horario', label: 'Horario', value: (r) => `${r.hora_apertura_parada} – ${r.hora_cierre_parada}` },
              { key: 'estado_parada', label: 'Estado', render: (r) => <span className={`badge ${BADGE_PARADA[r.estado_parada]}`}>{r.estado_parada}</span> },
            ]}
          />
        </Estado>
      )}
    </>
  );
}

const PESTANAS = [
  { id: 'paradas', label: 'Paradas', Componente: PestanaParadas },
  { id: 'vias', label: 'Vías principales', Componente: PestanaVias },
  { id: 'ruta', label: 'Paradas por ruta', Componente: PestanaPorRuta },
  { id: 'hito', label: 'Paradas cerca de un hito', Componente: PestanaPorHito },
];

export default function Transporte() {
  const [pestana, setPestana] = useState('paradas');
  const Actual = PESTANAS.find((p) => p.id === pestana).Componente;

  return (
    <Layout flush>
      <section className="page-banner page-banner--full" style={{ '--banner-img': `url(${banner})` }}>
        <div className="page-banner__inner wrap">
          <div className="page-banner__content">
            <h1 className="page-banner__title">Transporte</h1>
            <p className="page-banner__sub">Muévete por Venezuela de forma fácil y segura: paradas, vías y trasbordos.</p>
          </div>
        </div>
      </section>

      <div className="wrap" style={{ paddingBlock: '2rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <div className="tabs-bar" role="tablist" aria-label="Secciones de transporte">
            {PESTANAS.map((p) => (
              <button key={p.id} type="button" role="tab" aria-selected={pestana === p.id}
                className={`tab-btn${pestana === p.id ? ' is-active' : ''}`} onClick={() => setPestana(p.id)}>
                {p.label}
              </button>
            ))}
          </div>
          <Link to="/transporte/gestion" className="btn btn--outline btn--sm">
            <span className="icon">edit</span>Gestionar vías y paradas
          </Link>
        </div>
        <Actual />
      </div>
    </Layout>
  );
}