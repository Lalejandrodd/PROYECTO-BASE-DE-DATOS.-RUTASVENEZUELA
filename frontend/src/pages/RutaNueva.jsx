import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Layout from '../components/layout/Layout';
import LoadingOverlay from '../components/common/LoadingOverlay';
import { api } from '../api/client';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import '../styles/views.css';
import bannerRutas from '../assets/bg-casco-historico.jpg';

const PREFERENCIAS = ['a pie', 'bicicleta', 'transporte público', 'vehículo adaptado']; // R10
const NIVELES = ['bajo', 'medio', 'alto']; // RD4

const norm = (v) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function RutaNueva() {
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const soloDinamica = user?.rol === 'visitante';
  const { data: estadosData, cargando: c1 } = useApi('/territorio/estados');
  const { data: municipiosData, cargando: c2 } = useApi('/territorio/municipios');
  const { data: hitosData, cargando: c3 } = useApi('/hitos');
  const { data: rutasData } = useApi('/rutas');

  const estados = estadosData ?? [];
  const municipiosAll = municipiosData ?? [];
  const hitos = hitosData ?? [];
  const rutas = rutasData ?? [];

  const [tipo, setTipo] = useState(soloDinamica ? 'dinamica' : 'fija'); // 'fija' (admin o guía) | 'dinamica' (visitante)
  const [nombre, setNombre] = useState('');
  const [idEstado, setIdEstado] = useState('');
  const [idMunicipio, setIdMunicipio] = useState('');
  const [nivel, setNivel] = useState('bajo');
  const [duracion, setDuracion] = useState('');
  const [horario, setHorario] = useState('09:00');
  const [guiaCurador, setGuiaCurador] = useState('');
  const [preferencias, setPreferencias] = useState([]);
  const [secuencia, setSecuencia] = useState([]); // hitos en orden: la posición + 1 es orden_recorrido
  const [busqueda, setBusqueda] = useState('');
  const [errores, setErrores] = useState([]);
  const [enviando, setEnviando] = useState(false);
  const [guardada, setGuardada] = useState(null);

  const municipios = useMemo(
    () => municipiosAll.filter((m) => m.id_estado === Number(idEstado)),
    [municipiosAll, idEstado]
  );

  const disponibles = useMemo(() => {
    const q = norm(busqueda);
    const usados = new Set(secuencia.map((h) => `${h.id_estado}-${h.id_municipio}-${h.id_parroquia}-${h.id_hito}`));
    return hitos.filter(
      (h) =>
        !usados.has(`${h.id_estado}-${h.id_municipio}-${h.id_parroquia}-${h.id_hito}`) &&
        norm(`${h.nombre_hito} ${h.nombre_parroquia} ${h.nombre_municipio} ${h.nombre_estado}`).includes(q)
    ).slice(0, 30);
  }, [hitos, busqueda, secuencia]);

  const agregar = (h) => setSecuencia((s) => [...s, h]);
  const quitar = (id) => setSecuencia((s) => s.filter((h) => h.id_hito !== id));
  const mover = (i, d) =>
    setSecuencia((s) => {
      const j = i + d;
      if (j < 0 || j >= s.length) return s;
      const c = [...s];
      [c[i], c[j]] = [c[j], c[i]];
      return c;
    });
  const alternarPreferencia = (p) =>
    setPreferencias((l) => (l.includes(p) ? l.filter((x) => x !== p) : [...l, p]));

  const validar = () => {
    const e = [];
    if (!nombre.trim()) e.push('Escribe el nombre de la ruta.');
    if (!idMunicipio) e.push('Elige el estado y el municipio de origen.');
    if (!(Number(duracion) > 0)) e.push('La duración estimada debe ser mayor que 0 minutos (RD4).');
    if (secuencia.length === 0) e.push('Agrega al menos un hito a la secuencia.');
    const primero = secuencia[0];
    if (primero && idMunicipio && (primero.id_estado !== Number(idEstado) || primero.id_municipio !== Number(idMunicipio))) {
      e.push('El hito de orden 1 debe estar en el municipio de origen (RR3).');
    }
    if (idMunicipio && rutas.some((r) => r.id_estado === Number(idEstado) && r.id_municipio === Number(idMunicipio) && norm(r.nombre_ruta) === norm(nombre.trim()))) {
      e.push('Ya existe una ruta con ese nombre en el municipio de origen (RU9).');
    }
    if (tipo === 'fija' && !guiaCurador.trim()) e.push('Indica el guía curador de la ruta fija.');
    if (tipo === 'dinamica' && preferencias.length === 0) e.push('Elige al menos una preferencia de transporte.');
    return e;
  };

  const guardar = async (ev) => {
    ev.preventDefault();
    const e = validar();
    setErrores(e);
    if (e.length) return setGuardada(null);

    const body = {
      tipo,
      id_estado: Number(idEstado),
      id_municipio: Number(idMunicipio),
      nombre_ruta: nombre.trim(),
      duracion_estimada: Number(duracion),
      nivel_dificultad: nivel,
      mejor_horario_inicio: horario,
      ...(tipo === 'fija'
        ? { guia_curador: guiaCurador.trim() }
        : { id_visitante: user?.id_visitante, preferencias_de_transporte: preferencias }),
      hitos: secuencia.map((h, i) => ({
        orden_recorrido: i + 1,
        id_estado: h.id_estado,
        id_municipio: h.id_municipio,
        id_parroquia: h.id_parroquia,
        id_hito: h.id_hito,
      })),
    };

    try {
      setEnviando(true);
      const res = await api('/rutas', { method: 'POST', body, token });
      setGuardada(res);
      setTimeout(() => navigate('/rutas'), 1200);
    } catch (err) {
      setErrores(err.detalles?.length ? err.detalles : [err.message]);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Layout flush>
      <LoadingOverlay visible={c1 || c2 || c3 || enviando} mensaje={enviando ? 'Guardando ruta...' : 'Cargando datos...'} />
      <section className="page-banner page-banner--full" style={{ '--banner-img': `url(${bannerRutas})` }}>
        <div className="page-banner__inner wrap">
          <div className="page-banner__content">
            <h1 className="page-banner__title">Nueva ruta</h1>
            <p className="page-banner__sub">Define el origen, ordena los hitos y guarda la ruta fija o dinámica.</p>
          </div>
        </div>
      </section>

      <form className="wrap" onSubmit={guardar} noValidate>
        <div className="toolbar" role="group" aria-label="Tipo de ruta">
          <div className="toolbar__controls">
            <button type="button" className={`btn btn--sm ${tipo === 'fija' ? 'btn--forest' : 'btn--outline'}`} aria-pressed={tipo === 'fija'} onClick={() => setTipo('fija')}>
              Ruta fija
            </button>
            <button type="button" className={`btn btn--sm ${tipo === 'dinamica' ? 'btn--forest' : 'btn--outline'}`} aria-pressed={tipo === 'dinamica'} onClick={() => setTipo('dinamica')}>
              Ruta dinámica
            </button>
          </div>
          <span>{tipo === 'fija' ? 'La crea un administrador o un guía.' : 'La crea un visitante.'}</span>
        </div>

        <div className="explorer-layout">
          <fieldset className="filter-panel" style={{ border: '1px solid rgba(233,197,159,.6)' }}>
            <legend className="filter-panel__title">Datos de la ruta</legend>
            <div className="form-field">
              <label htmlFor="rn-nombre">Nombre</label>
              <input id="rn-nombre" className="input-field" value={nombre} onChange={(e) => setNombre(e.target.value)} />
            </div>
            <div className="form-field">
              <label htmlFor="rn-estado">Estado de origen</label>
              <select id="rn-estado" className="select-pill" value={idEstado} onChange={(e) => { setIdEstado(e.target.value); setIdMunicipio(''); }}>
                <option value="">Elige un estado</option>
                {estados.map((s) => <option key={s.id_estado} value={s.id_estado}>{s.nombre_estado}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="rn-mun">Municipio de origen</label>
              <select id="rn-mun" className="select-pill" value={idMunicipio} disabled={!idEstado} onChange={(e) => setIdMunicipio(e.target.value)}>
                <option value="">Elige un municipio</option>
                {municipios.map((m) => <option key={m.id_municipio} value={m.id_municipio}>{m.nombre_municipio}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="rn-nivel">Dificultad</label>
              <select id="rn-nivel" className="select-pill" value={nivel} onChange={(e) => setNivel(e.target.value)}>
                {NIVELES.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="rn-dur">Duración (min)</label>
                <input id="rn-dur" type="number" min="1" className="input-field" value={duracion} onChange={(e) => setDuracion(e.target.value)} />
              </div>
              <div className="form-field">
                <label htmlFor="rn-hora">Mejor horario</label>
                <input id="rn-hora" type="time" className="input-field" value={horario} onChange={(e) => setHorario(e.target.value)} />
              </div>
            </div>
            {tipo === 'fija' ? (
              <div className="form-field">
                <label htmlFor="rn-guia">Guía curador</label>
                <input id="rn-guia" className="input-field" value={guiaCurador} onChange={(e) => setGuiaCurador(e.target.value)} />
              </div>
            ) : (
              <div className="filter-group">
                <h3>Preferencias de transporte</h3>
                {PREFERENCIAS.map((p) => (
                  <label key={p} className="filter-check">
                    <input type="checkbox" checked={preferencias.includes(p)} onChange={() => alternarPreferencia(p)} />
                    {p}
                  </label>
                ))}
              </div>
            )}
          </fieldset>

          <div>
            <div className="table-card" style={{ padding: '1.25rem', marginBottom: '1.5rem' }}>
              <h2 className="filter-panel__title">Secuencia de hitos ({secuencia.length})</h2>
              {secuencia.length === 0 ? (
                <p>Agrega hitos desde la lista de abajo. El primero define el inicio de la ruta.</p>
              ) : (
                <ol className="territory-list" style={{ listStyle: 'none' }}>
                  {secuencia.map((h, i) => (
                    <li key={h.id_hito} className="territory-item" style={{ justifyContent: 'space-between', gap: '.75rem' }}>
                      <span>
                        <strong>{i + 1}. {h.nombre_hito}</strong>{' '}
                        {i === 0 && <span className="badge badge--ok">Inicio</span>}{' '}
                        {i === secuencia.length - 1 && secuencia.length > 1 && <span className="badge badge--dark">Fin</span>}
                        <br />
                        <small>{h.nombre_parroquia} › {h.nombre_municipio} › {h.nombre_estado}</small>
                      </span>
                      <span style={{ display: 'flex', gap: '.35rem' }}>
                        <button type="button" className="page-btn" aria-label={`Subir ${h.nombre_hito}`} disabled={i === 0} onClick={() => mover(i, -1)}><span className="icon" aria-hidden="true">arrow_upward</span></button>
                        <button type="button" className="page-btn" aria-label={`Bajar ${h.nombre_hito}`} disabled={i === secuencia.length - 1} onClick={() => mover(i, 1)}><span className="icon" aria-hidden="true">arrow_downward</span></button>
                        <button type="button" className="page-btn" aria-label={`Quitar ${h.nombre_hito}`} onClick={() => quitar(h.id_hito)}><span className="icon" aria-hidden="true">close</span></button>
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            <div className="table-card" style={{ padding: '1.25rem' }}>
              <h2 className="filter-panel__title">Hitos disponibles</h2>
              <label className="toolbar__search" style={{ marginBottom: '1rem' }}>
                <span className="icon" aria-hidden="true">search</span>
                <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar hito o territorio" aria-label="Buscar hito para agregar" />
              </label>
              <ul className="territory-list">
                {disponibles.map((h) => (
                  <li key={h.id_hito}>
                    <button type="button" className="territory-item" style={{ width: '100%' }} onClick={() => agregar(h)}>
                      <span>
                        <strong>{h.nombre_hito}</strong><br />
                        <small>{h.nombre_parroquia} › {h.nombre_municipio} › {h.nombre_estado}</small>
                      </span>
                      <span className="icon" aria-hidden="true">add</span>
                    </button>
                  </li>
                ))}
                {disponibles.length === 0 && <li>No hay hitos que coincidan.</li>}
              </ul>
            </div>
          </div>
        </div>

        {errores.length > 0 && (
          <div className="badge badge--danger" role="alert" style={{ display: 'block', textTransform: 'none', margin: '1.5rem 0', padding: '1rem 1.25rem', borderRadius: 16 }}>
            <ul>{errores.map((m) => <li key={m}>{m}</li>)}</ul>
          </div>
        )}
        {guardada && (
          <div className="badge badge--ok" style={{ display: 'block', textTransform: 'none', margin: '1.5rem 0', padding: '1rem 1.25rem', borderRadius: 16 }} role="status">
            Ruta "{guardada.nombre_ruta}" guardada correctamente en la base de datos. Redirigiendo...
          </div>
        )}

        <div className="toolbar__controls" style={{ margin: '1.5rem 0 0' }}>
          <button type="submit" className="btn btn--forest">Guardar ruta</button>
          <Link to="/rutas" className="btn btn--outline">Cancelar</Link>
        </div>
      </form>
    </Layout>
  );
}
