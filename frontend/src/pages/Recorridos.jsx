import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../components/layout/Layout';
import DataTable from '../components/common/DataTable';
import LoadingOverlay from '../components/common/LoadingOverlay';
import { api } from '../api/client';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import '../styles/views.css';
import bannerRecorridos from '../assets/bg-mapa.jpg';

/* ==========================================================================
   Helpers
   ========================================================================== */
const fmt = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('es-VE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }) + ', ' + d.toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' });
};

const duracionTexto = (ini, fin) => {
  if (!ini || !fin) return '—';
  const ms = new Date(fin) - new Date(ini);
  if (ms <= 0) return '—';
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
};

const progreso = (rec) => {
  const total = rec.hitos.length;
  const visitados = rec.hitos.filter((h) => h.fecha_hora_visita).length;
  return { total, visitados, pct: total > 0 ? Math.round((visitados / total) * 100) : 0 };
};

const BADGE_ESTADO_REC = {
  'en curso': 'badge--warn',
  completado: 'badge--ok',
  abandonado: 'badge--danger',
};

const norm = (v) =>
  String(v ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/* ==========================================================================
   Componente: Iniciar recorrido (W46)
   ========================================================================== */
function IniciarRecorrido({ onIniciar, rutas }) {
  const [idRuta, setIdRuta] = useState('');
  const [error, setError] = useState('');

  const iniciar = () => {
    if (!idRuta) return setError('Selecciona una ruta para comenzar el recorrido.');
    const ruta = rutas.find((r) => `${r.id_estado}-${r.id_municipio}-${r.id_ruta}` === idRuta);
    if (!ruta) return setError('La ruta seleccionada no existe.');
    setError('');

    const ahora = new Date().toISOString();
    const nuevo = {
      id_recorrido: Date.now(),
      id_estado: ruta.id_estado,
      id_municipio: ruta.id_municipio,
      id_ruta: ruta.id_ruta,
      nombre_ruta: ruta.nombre_ruta,
      nombre_estado: ruta.nombre_estado,
      nombre_municipio: ruta.nombre_municipio,
      tipo: ruta.tipo,
      nivel_dificultad: ruta.nivel_dificultad,
      comienza_a_las: ahora,
      finaliza_a_las: null,
      estado_recorrido: 'en curso',
      visitante: 'Usuario actual (demo)',
      hitos: (ruta.hitos || []).map((it) => ({
        orden_recorrido: it.orden_recorrido,
        nombre_hito: it.nombre_hito,
        parroquia: it.nombre_parroquia ?? '',
        fecha_hora_visita: null,
      })),
    };
    onIniciar(nuevo);
  };

  return (
    <div className="detail-panel">
      <h2 style={{ fontSize: '1.4rem', marginBottom: '1rem' }}>
        <span className="icon" style={{ verticalAlign: 'middle', marginRight: 6, color: 'var(--c-forest)' }}>
          add_circle
        </span>
        Iniciar nuevo recorrido
      </h2>
      <p style={{ margin: '0 0 1rem', opacity: 0.78 }}>
        Elige una ruta registrada para comenzar a recorrerla. Se registrará automáticamente la fecha y hora de inicio
        y podrás marcar la visita a cada hito en orden secuencial.
      </p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem', alignItems: 'flex-end' }}>
        <div className="form-field" style={{ flex: '1 1 320px', marginBottom: 0 }}>
          <label htmlFor="rec-ruta">Ruta</label>
          <select
            id="rec-ruta"
            className="select-pill"
            value={idRuta}
            onChange={(e) => setIdRuta(e.target.value)}
          >
            <option value="">Elige una ruta…</option>
            {rutas.map((r) => (
              <option key={`${r.id_estado}-${r.id_municipio}-${r.id_ruta}`} value={`${r.id_estado}-${r.id_municipio}-${r.id_ruta}`}>
                {r.nombre_ruta} — {r.nombre_estado} ({r.tipo})
              </option>
            ))}
          </select>
        </div>
        <button type="button" className="btn btn--forest" onClick={iniciar}>
          <span className="icon" style={{ fontSize: 18 }}>play_arrow</span> Comenzar recorrido
        </button>
      </div>
      {error && (
        <p role="alert" style={{ color: '#991b1b', marginTop: '0.75rem', fontWeight: 600 }}>
          {error}
        </p>
      )}
    </div>
  );
}

/* ==========================================================================
   Componente: Ficha activa de recorrido en curso
   ========================================================================== */
function FichaRecorrido({ rec, onMarcarHito, onFinalizar, onAbandonar, onCerrar }) {
  const { total, visitados, pct } = progreso(rec);
  const siguienteIdx = rec.hitos.findIndex((h) => !h.fecha_hora_visita);
  const puedeTerminar = visitados === total && rec.estado_recorrido === 'en curso';

  return (
    <section className="detail-panel" aria-labelledby="ficha-rec-titulo">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', marginBottom: '1.25rem' }}>
        <div>
          <span className={`badge ${BADGE_ESTADO_REC[rec.estado_recorrido] || 'badge--ok'}`}>
            {rec.estado_recorrido}
          </span>
          <h2 id="ficha-rec-titulo" style={{ fontSize: '1.6rem', marginTop: '0.5rem' }}>
            {rec.nombre_ruta}
          </h2>
          <p style={{ margin: '0.25rem 0 0', opacity: 0.78 }}>
            {rec.nombre_municipio} · {rec.nombre_estado} · {rec.tipo}
          </p>
        </div>
        <button type="button" className="btn btn--outline" onClick={onCerrar}>
          <span className="icon">close</span> Cerrar ficha
        </button>
      </div>

      {/* Datos clave */}
      <div className="kv-grid" style={{ marginBottom: '1.5rem' }}>
        <div className="kv-box">
          <small>Iniciado</small>
          <strong>{fmt(rec.comienza_a_las)}</strong>
        </div>
        <div className="kv-box">
          <small>Finalizado</small>
          <strong>{fmt(rec.finaliza_a_las)}</strong>
        </div>
        <div className="kv-box">
          <small>Duración real</small>
          <strong>{duracionTexto(rec.comienza_a_las, rec.finaliza_a_las || new Date().toISOString())}</strong>
        </div>
        <div className="kv-box">
          <small>Dificultad</small>
          <strong>{rec.nivel_dificultad}</strong>
        </div>
      </div>

      {/* Barra de progreso */}
      <div style={{ marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
          <strong style={{ fontSize: '0.92rem', color: 'var(--c-forest)' }}>
            Progreso: {visitados} / {total} hitos
          </strong>
          <span style={{ fontWeight: 700 }}>{pct}%</span>
        </div>
        <div
          style={{
            height: 10,
            borderRadius: 999,
            background: 'rgba(14,20,16,0.08)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${pct}%`,
              height: '100%',
              borderRadius: 999,
              background: pct === 100 ? 'var(--c-forest)' : 'var(--c-orange)',
              transition: 'width 0.4s ease',
            }}
          />
        </div>
      </div>

      {/* Secuencia de hitos */}
      <h3 style={{ fontSize: '1.1rem', marginBottom: '0.75rem' }}>Secuencia de hitos</h3>
      <ol className="territory-list" style={{ listStyle: 'none', maxHeight: 'none' }}>
        {rec.hitos.map((h, i) => {
          const visitado = !!h.fecha_hora_visita;
          const esSiguiente = i === siguienteIdx && rec.estado_recorrido === 'en curso';
          return (
            <li
              key={`${rec.id_recorrido}-${h.orden_recorrido}`}
              className="territory-item"
              style={{
                justifyContent: 'space-between',
                gap: '.75rem',
                borderColor: esSiguiente ? 'var(--c-orange)' : undefined,
                background: visitado ? 'rgba(30,51,34,0.06)' : '#fff',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <span
                  className="icon"
                  style={{
                    fontSize: 22,
                    color: visitado ? 'var(--c-forest)' : esSiguiente ? 'var(--c-orange)' : 'rgba(14,20,16,0.3)',
                  }}
                >
                  {visitado ? 'check_circle' : esSiguiente ? 'radio_button_checked' : 'radio_button_unchecked'}
                </span>
                <span>
                  <strong>
                    {h.orden_recorrido}. {h.nombre_hito}
                  </strong>
                  {i === 0 && <span className="badge badge--ok" style={{ marginLeft: 6 }}>Inicio</span>}
                  {i === rec.hitos.length - 1 && rec.hitos.length > 1 && (
                    <span className="badge badge--dark" style={{ marginLeft: 6 }}>Fin</span>
                  )}
                  <br />
                  <small style={{ opacity: 0.7 }}>
                    {h.parroquia}
                    {visitado && ` · Visitado: ${fmt(h.fecha_hora_visita)}`}
                  </small>
                </span>
              </span>
              {esSiguiente && (
                <button
                  type="button"
                  className="btn btn--forest btn--sm"
                  onClick={() => onMarcarHito(rec.id_recorrido, h.orden_recorrido)}
                >
                  <span className="icon" style={{ fontSize: 16 }}>location_on</span> Registrar visita
                </button>
              )}
            </li>
          );
        })}
      </ol>

      {/* Acciones finales */}
      {rec.estado_recorrido === 'en curso' && (
        <div className="toolbar__controls" style={{ marginTop: '1.5rem', justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="btn btn--outline"
            style={{ color: '#991b1b', borderColor: '#991b1b' }}
            onClick={() => onAbandonar(rec.id_recorrido)}
          >
            <span className="icon" style={{ fontSize: 18 }}>cancel</span> Abandonar
          </button>
          <button
            type="button"
            className={`btn btn--forest${!puedeTerminar ? '' : ''}`}
            disabled={!puedeTerminar}
            onClick={() => onFinalizar(rec.id_recorrido)}
            title={!puedeTerminar ? 'Visita todos los hitos antes de finalizar' : 'Finalizar recorrido'}
          >
            <span className="icon" style={{ fontSize: 18 }}>flag</span> Finalizar recorrido
          </button>
        </div>
      )}
    </section>
  );
}

/* ==========================================================================
   Página principal: Bitácora de Recorridos
   ========================================================================== */
export default function Recorridos() {
  const { data: recorridosData, cargando: c1 } = useApi('/recorridos');
  const { data: rutasData, cargando: c2 } = useApi('/rutas');

  const rutas = rutasData ?? [];
  const { user, token } = useAuth();
  const [recorridos, setRecorridos] = useState([]);
  const [initialized, setInitialized] = useState(false);
  const [recActivo, setRecActivo] = useState(null);
  const [filtroEstado, setFiltroEstado] = useState('todos');
  const [busqueda, setBusqueda] = useState('');

  // Merge API data once loaded
  useEffect(() => {
    if (recorridosData && !initialized) {
      const normalized = recorridosData.map((r) => ({
        ...r,
        comienza_a_las: r.comienza_a_las ?? r.fecha_hora_inicio,
        finaliza_a_las: r.finaliza_a_las ?? r.fecha_hora_fin,
        visitante: r.visitante ?? r.nombre_visitante ?? 'Visitante',
        hitos: (r.hitos || []).map((h) => ({
          ...h,
          parroquia: h.parroquia ?? h.nombre_parroquia ?? '',
          fecha_hora_visita: r.fecha_hora_fin ? r.fecha_hora_fin : h.fecha_hora_visita ?? null,
        })),
      }));
      setRecorridos(normalized);
      setInitialized(true);
    }
  }, [recorridosData, initialized]);

  /* ---- acciones ---- */
  const iniciarRecorrido = async (nuevo) => {
    try {
      const creado = await api('/recorridos/iniciar', {
        method: 'POST',
        token,
        body: {
          id_visitante: user?.id_visitante,
          id_estado: nuevo.id_estado,
          id_municipio: nuevo.id_municipio,
          id_ruta: nuevo.id_ruta,
        },
      });
      const conId = {
        ...nuevo,
        id_recorrido: `${creado.id_visitante}-${creado.id_estado}-${creado.id_municipio}-${creado.id_ruta}-${new Date(creado.fecha_hora_inicio).getTime()}`,
        comienza_a_las: creado.fecha_hora_inicio,
      };
      setRecorridos((prev) => [conId, ...prev]);
      setRecActivo(conId);
    } catch {
      setRecorridos((prev) => [nuevo, ...prev]);
      setRecActivo(nuevo);
    }
  };

  const marcarHito = (idRec, orden) => {
    setRecorridos((prev) =>
      prev.map((r) => {
        if (r.id_recorrido !== idRec) return r;
        const ahora = new Date().toISOString();
        // RR5: fecha_hora_visita no puede ser futura ni anterior a comienza_a_las
        return {
          ...r,
          hitos: r.hitos.map((h) =>
            h.orden_recorrido === orden ? { ...h, fecha_hora_visita: ahora } : h
          ),
        };
      })
    );
    // actualizar ficha activa
    setRecActivo((prev) => {
      if (!prev || prev.id_recorrido !== idRec) return prev;
      const ahora = new Date().toISOString();
      return {
        ...prev,
        hitos: prev.hitos.map((h) =>
          h.orden_recorrido === orden ? { ...h, fecha_hora_visita: ahora } : h
        ),
      };
    });
  };

  const finalizarRecorrido = async (idRec) => {
    try {
      await api(`/recorridos/${idRec}/finalizar`, { method: 'PUT', token });
    } catch {
      // fallback local si aún no existe en BD
    }
    const ahora = new Date().toISOString();
    setRecorridos((prev) =>
      prev.map((r) =>
        r.id_recorrido === idRec ? { ...r, finaliza_a_las: ahora, estado_recorrido: 'completado' } : r
      )
    );
    setRecActivo((prev) =>
      prev && prev.id_recorrido === idRec
        ? { ...prev, finaliza_a_las: ahora, estado_recorrido: 'completado' }
        : prev
    );
  };

  const abandonarRecorrido = (idRec) => {
    const ahora = new Date().toISOString();
    setRecorridos((prev) =>
      prev.map((r) =>
        r.id_recorrido === idRec ? { ...r, finaliza_a_las: ahora, estado_recorrido: 'abandonado' } : r
      )
    );
    setRecActivo((prev) =>
      prev && prev.id_recorrido === idRec
        ? { ...prev, finaliza_a_las: ahora, estado_recorrido: 'abandonado' }
        : prev
    );
  };

  /* ---- filtros ---- */
  const recFiltrados = useMemo(() => {
    const q = norm(busqueda.trim());
    return recorridos.filter((r) => {
      if (filtroEstado !== 'todos' && r.estado_recorrido !== filtroEstado) return false;
      if (q && !norm(`${r.nombre_ruta} ${r.nombre_estado} ${r.nombre_municipio} ${r.visitante}`).includes(q)) {
        return false;
      }
      return true;
    });
  }, [recorridos, filtroEstado, busqueda]);

  const enCurso = recorridos.filter((r) => r.estado_recorrido === 'en curso').length;
  const completados = recorridos.filter((r) => r.estado_recorrido === 'completado').length;

  return (
    <Layout flush>
      <LoadingOverlay visible={c1 || c2} mensaje="Cargando recorridos..." />
      {/* Banner */}
      <section
        className="page-banner page-banner--full"
        style={{ '--banner-img': `url(${bannerRecorridos})` }}
      >
        <div className="page-banner__inner wrap">
          <div className="page-banner__content">
            <h1 className="page-banner__title">Bitácora de Recorridos</h1>
            <p className="page-banner__sub">
              Inicia un recorrido por una ruta patrimonial, registra tu paso por cada hito y
              finaliza para obtener tu certificado de visita.
            </p>
          </div>
        </div>
      </section>

      <div className="wrap">
        {/* Resumen rápido */}
        <div className="kv-grid" style={{ marginBottom: '2rem' }}>
          <div className="kv-box">
            <small>Total de recorridos</small>
            <strong style={{ fontSize: '1.5rem' }}>{recorridos.length}</strong>
          </div>
          <div className="kv-box">
            <small>En curso</small>
            <strong style={{ fontSize: '1.5rem', color: 'var(--c-orange)' }}>{enCurso}</strong>
          </div>
          <div className="kv-box">
            <small>Completados</small>
            <strong style={{ fontSize: '1.5rem', color: 'var(--c-forest)' }}>{completados}</strong>
          </div>
          <div className="kv-box">
            <small>Abandonados</small>
            <strong style={{ fontSize: '1.5rem', color: '#991b1b' }}>
              {recorridos.filter((r) => r.estado_recorrido === 'abandonado').length}
            </strong>
          </div>
        </div>

        {/* Panel iniciar recorrido */}
        <IniciarRecorrido onIniciar={iniciarRecorrido} rutas={rutas} />

        {/* Ficha de recorrido seleccionado */}
        {recActivo && (
          <FichaRecorrido
            rec={recActivo}
            onMarcarHito={marcarHito}
            onFinalizar={finalizarRecorrido}
            onAbandonar={abandonarRecorrido}
            onCerrar={() => setRecActivo(null)}
          />
        )}

        {/* Barra de herramientas del historial */}
        <div className="toolbar">
          <label className="toolbar__search">
            <span className="icon" aria-hidden="true">search</span>
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por ruta, estado o visitante"
              aria-label="Buscar recorrido"
            />
          </label>
          <div className="toolbar__controls">
            <select
              className="select-pill"
              aria-label="Filtrar por estado del recorrido"
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value)}
            >
              <option value="todos">Todos los estados</option>
              <option value="en curso">En curso</option>
              <option value="completado">Completados</option>
              <option value="abandonado">Abandonados</option>
            </select>
            <span style={{ fontSize: '0.88rem', opacity: 0.7 }}>
              {recFiltrados.length} recorrido{recFiltrados.length !== 1 ? 's' : ''}
            </span>
          </div>
        </div>

        {/* Tabla de recorridos */}
        <DataTable
          rows={recFiltrados}
          rowKey="id_recorrido"
          pageSizes={[5, 10, 20]}
          initialSort={{ key: 'comienza_a_las', dir: 'desc' }}
          emptyText="No hay recorridos registrados todavía. ¡Inicia uno arriba!"
          ariaLabel="Historial de recorridos"
          columns={[
            {
              key: 'nombre_ruta',
              label: 'Ruta',
              render: (r) => (
                <span>
                  <strong>{r.nombre_ruta}</strong>
                  <br />
                  <small style={{ opacity: 0.7 }}>
                    {r.nombre_municipio} · {r.nombre_estado}
                  </small>
                </span>
              ),
            },
            {
              key: 'tipo',
              label: 'Tipo',
            },
            {
              key: 'comienza_a_las',
              label: 'Inicio',
              value: (r) => r.comienza_a_las || '',
              render: (r) => <span>{fmt(r.comienza_a_las)}</span>,
            },
            {
              key: 'finaliza_a_las',
              label: 'Fin',
              value: (r) => r.finaliza_a_las || '',
              render: (r) => <span>{fmt(r.finaliza_a_las)}</span>,
            },
            {
              key: 'progreso',
              label: 'Progreso',
              sortable: false,
              render: (r) => {
                const p = progreso(r);
                return (
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span
                      style={{
                        display: 'inline-block',
                        width: 60,
                        height: 7,
                        borderRadius: 999,
                        background: 'rgba(14,20,16,0.08)',
                        overflow: 'hidden',
                      }}
                    >
                      <span
                        style={{
                          display: 'block',
                          width: `${p.pct}%`,
                          height: '100%',
                          borderRadius: 999,
                          background: p.pct === 100 ? 'var(--c-forest)' : 'var(--c-orange)',
                        }}
                      />
                    </span>
                    <small>
                      {p.visitados}/{p.total}
                    </small>
                  </span>
                );
              },
            },
            {
              key: 'estado_recorrido',
              label: 'Estado',
              render: (r) => (
                <span className={`badge ${BADGE_ESTADO_REC[r.estado_recorrido] || 'badge--ok'}`}>
                  {r.estado_recorrido}
                </span>
              ),
            },
            {
              key: 'acciones',
              label: '',
              sortable: false,
              render: (r) => (
                <button
                  type="button"
                  className="btn btn--outline btn--sm"
                  onClick={() => {
                    setRecActivo(r);
                    window.scrollTo({ top: 420, behavior: 'smooth' });
                  }}
                >
                  Ver ficha
                </button>
              ),
            },
          ]}
        />
      </div>
    </Layout>
  );
}
