import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../components/layout/Layout';
import DataTable from '../components/common/DataTable';
import LoadingOverlay from '../components/common/LoadingOverlay';
import { useApi } from '../hooks/useApi';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useImageLoading } from '../hooks/useImageLoading';
import '../styles/views.css';
import bannerHitos from '../assets/bg-teatro.jpg';

const ICONO_CATEGORIA = {
  'arquitectura colonial': 'account_balance',
  'arquitectura contemporánea': 'apartment',
  'bulevar costero': 'beach_access',
  'casco histórico': 'location_city',
  'edificio institucional': 'domain',
  'edificio religioso': 'church',
  fortificación: 'fort',
  'hacienda histórica': 'villa',
  iglesia: 'church',
  mirador: 'visibility',
  'monumento histórico': 'account_balance',
  'monumento religioso': 'church',
  museo: 'museum',
  'obra de arte urbano': 'palette',
  'parque cultural': 'park',
  'parque recreacional': 'park',
  'patrimonio colonial': 'museum',
  'patrimonio industrial': 'factory',
  'patrimonio natural': 'landscape',
  plaza: 'park',
  'sitio natural': 'landscape',
  'turismo gastronómico': 'restaurant',
};

const BADGE_ESTADO = {
  disponible: 'badge--ok',
  'en restauración': 'badge--warn',
  'clausurado temporalmente': 'badge--danger',
  'cerrado permanentemente': 'badge--dark',
};

/* ==========================================================================
   Búsqueda de hitos: mismas reglas que el buscador de Territorio
   - sin tildes ni mayúsculas
   - todas las palabras deben aparecer (nombre, categoría, parroquia, municipio, estado)
   - al menos una palabra debe estar en lo propio del hito (nombre o categoría)
   - orden: empieza por lo escrito, luego lo contiene, luego el resto
   ========================================================================== */
const norm = (v) =>
  String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const palabrasDe = (texto) => norm(texto).split(/\s+/).filter(Boolean);

function buscarHitos(texto, hitosArr) {
  const entradas = hitosArr.map((h) => ({
    hito: h,
    textoNombre: norm(h.nombre_hito),
    textoPropio: norm(`${h.nombre_hito} ${(h.categorias || []).join(' ')}`),
    textoCompleto: norm(
      `${h.nombre_hito} ${(h.categorias || []).join(' ')} ${h.nombre_parroquia ?? ''} ${h.nombre_municipio ?? ''} ${h.nombre_estado ?? ''}`
    ),
  }));
  const palabras = palabrasDe(texto);
  if (palabras.length === 0) return [];
  const consulta = palabras.join(' ');
  const puntaje = (en) =>
    en.textoNombre.startsWith(consulta) ? 0 : en.textoNombre.includes(consulta) ? 1 : 2;
  return entradas.filter(
    (en) =>
      palabras.every((w) => en.textoCompleto.includes(w)) &&
      palabras.some((w) => en.textoPropio.includes(w))
  )
    .sort(
      (a, b) =>
        puntaje(a) - puntaje(b) ||
        a.hito.nombre_hito.localeCompare(b.hito.nombre_hito, 'es')
    )
    .map((en) => en.hito);
}

function Resaltado({ nombre, palabras }) {
  const n = norm(nombre);
  if (n.length !== nombre.length) return nombre;
  for (const w of palabras) {
    const i = n.indexOf(w);
    if (i >= 0) {
      return (
        <>
          {nombre.slice(0, i)}
          <mark>{nombre.slice(i, i + w.length)}</mark>
          {nombre.slice(i + w.length)}
        </>
      );
    }
  }
  return nombre;
}

function BuscadorHitos({ texto, setTexto, resultados, onElegir }) {
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(0);
  const raiz = useRef(null);
  const campo = useRef(null);
  const palabras = useMemo(() => palabrasDe(texto).sort((a, b) => b.length - a.length), [texto]);
  const lista = resultados.slice(0, 8);

  useEffect(() => {
    const fuera = (e) => raiz.current && !raiz.current.contains(e.target) && setAbierto(false);
    document.addEventListener('mousedown', fuera);
    return () => document.removeEventListener('mousedown', fuera);
  }, []);
  useEffect(() => setActivo(0), [texto]);

  const elegir = (h) => {
    onElegir(h);
    setTexto('');
    setAbierto(false);
  };
  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setAbierto(true);
      setActivo((a) => Math.min(a + 1, Math.max(lista.length - 1, 0)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActivo((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter' && abierto && lista[activo]) {
      e.preventDefault();
      elegir(lista[activo]);
    } else if (e.key === 'Escape') {
      if (abierto) setAbierto(false);
      else setTexto('');
    }
  };
  const mostrar = abierto && texto.trim().length > 0;

  return (
    <div className="territory-combo" ref={raiz}>
      <label className="toolbar__search">
        <span className="icon" aria-hidden="true">search</span>
        <input
          ref={campo}
          type="text"
          role="combobox"
          aria-expanded={mostrar}
          aria-controls="hitos-resultados"
          aria-autocomplete="list"
          aria-activedescendant={mostrar && lista.length ? `hito-op-${activo}` : undefined}
          autoComplete="off"
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value);
            setAbierto(true);
          }}
          onFocus={() => setAbierto(true)}
          onKeyDown={onKeyDown}
          placeholder="Buscar hito, categoría o parroquia (ej.: catedral Mérida)"
          aria-label="Buscar hito"
        />
        {texto && (
          <button
            type="button"
            className="territory-combo__clear"
            aria-label="Borrar búsqueda"
            onClick={() => {
              setTexto('');
              campo.current?.focus();
            }}
          >
            <span className="icon" aria-hidden="true">close</span>
          </button>
        )}
      </label>

      {mostrar && (
        <ul id="hitos-resultados" className="territory-results" role="listbox" aria-label="Resultados">
          {lista.length === 0 ? (
            <li className="territory-results__empty" role="presentation">
              Sin coincidencias para «{texto.trim()}». Prueba con otra palabra o usa los filtros de territorio.
            </li>
          ) : (
            lista.map((h, i) => (
              <li key={h.id_hito} role="presentation">
                <div
                  id={`hito-op-${i}`}
                  role="option"
                  aria-selected={i === activo}
                  className={`territory-results__option${i === activo ? ' is-active' : ''}`}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActivo(i)}
                  onClick={() => elegir(h)}
                >
                  <span className="icon territory-results__icon territory-results__icon--parroquia" aria-hidden="true">
                    location_on
                  </span>
                  <span className="territory-results__text">
                    <span className="territory-results__name">
                      <Resaltado nombre={h.nombre_hito} palabras={palabras} />
                    </span>
                    <span className="territory-results__path">
                      {h.nombre_parroquia} › {h.nombre_municipio} › {h.nombre_estado}
                    </span>
                  </span>
                  <span className={`badge ${BADGE_ESTADO[h.estado_operativo_hito] || 'badge--ok'} territory-results__type`}>
                    {h.estado_operativo_hito}
                  </span>
                </div>
              </li>
            ))
          )}
          {resultados.length > lista.length && (
            <li className="territory-results__hint" role="presentation">
              Hay {resultados.length - lista.length} más en el catálogo de abajo.
            </li>
          )}
          <li className="territory-results__hint" role="presentation">
            ↑ ↓ para moverte · Enter para abrir la ficha · Esc para cerrar
          </li>
        </ul>
      )}
    </div>
  );
}

export default function Hitos() {
  const { user, token } = useAuth();
  const esAdmin = user?.rol === 'administrador';
  const puedeEditarHito = ['administrador', 'institucion'].includes(user?.rol);
  const { data: hitosData, cargando: c1, recargar: recargarHitos } = useApi('/hitos');
  const { data: estadosData, cargando: c2 } = useApi('/territorio/estados');
  const { data: municipiosData } = useApi('/territorio/municipios');
  const { data: parroquiasData } = useApi('/territorio/parroquias');
  const { data: rutasData } = useApi('/rutas');

  const hitos = hitosData ?? [];

  const categoriasReales = useMemo(() => {
    const unicas = new Set();
    for (const h of hitos) {
      for (const c of h.categorias || []) {
        if (c) unicas.add(c);
      }
    }
    return [...unicas].sort((a, b) => a.localeCompare(b, 'es'));
  }, [hitos]);

  const categoriasMenu = useMemo(
    () => [
      { id: 'todas', label: 'Todos', icon: 'apps' },
      ...categoriasReales.map((cat) => ({
        id: cat,
        label: cat.charAt(0).toUpperCase() + cat.slice(1),
        icon: ICONO_CATEGORIA[cat] ?? 'place',
      })),
    ],
    [categoriasReales]
  );
  const estadosAll = estadosData ?? [];
  const municipiosAll = municipiosData ?? [];
  const parroquiasAll = parroquiasData ?? [];
  const rutas = rutasData ?? [];

  const cargandoImgs = useImageLoading(
    useMemo(() => hitos.map((h) => h.imagen_url || h.imagen).filter(Boolean), [hitos])
  );

  const [categoriaActiva, setCategoriaActiva] = useState('todas');
  const [idEstado, setIdEstado] = useState('');
  const [idMunicipio, setIdMunicipio] = useState('');
  const [idParroquia, setIdParroquia] = useState('');
  const [estadoOperativo, setEstadoOperativo] = useState('todos');
  const [busqueda, setBusqueda] = useState('');
  const [vistaModo, setVistaModo] = useState('tarjetas');
  const [hitoActivo, setHitoActivo] = useState(null);
  const [pagina, setPagina] = useState(1);
  const ITEMS_POR_PAGINA = 12;
  const catStripRef = useRef(null);

  const moverCategorias = (dir) => {
    const el = catStripRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 0) return;
    const paso = el.clientWidth + 12;
    if (dir > 0) {
      if (el.scrollLeft >= maxScroll - 4) {
        el.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        el.scrollBy({ left: paso, behavior: 'smooth' });
      }
    } else if (el.scrollLeft <= 4) {
      el.scrollTo({ left: maxScroll, behavior: 'smooth' });
    } else {
      el.scrollBy({ left: -paso, behavior: 'smooth' });
    }
  };

  const [crearAbierto, setCrearAbierto] = useState(false);
  const [guardandoHito, setGuardandoHito] = useState(false);
  const [errorCrear, setErrorCrear] = useState('');
  const [exitoCrear, setExitoCrear] = useState('');
  const [nuevoHito, setNuevoHito] = useState({
    id_estado: '',
    id_municipio: '',
    id_parroquia: '',
    nombre_hito: '',
    latitud_hito: '',
    longitud_hito: '',
    elevacion_hito: '0',
    estado_operativo_hito: 'disponible',
    es_libre_acceso: true,
    hora_apertura_hito: '09:00',
    horario_cierre_hito: '17:00',
    categorias: ['monumento histórico'],
  });

  const municipiosCrear = useMemo(
    () =>
      nuevoHito.id_estado
        ? municipiosAll.filter((m) => String(m.id_estado) === String(nuevoHito.id_estado))
        : [],
    [municipiosAll, nuevoHito.id_estado]
  );

  const parroquiasCrear = useMemo(
    () =>
      nuevoHito.id_municipio
        ? parroquiasAll.filter(
            (p) =>
              String(p.id_estado) === String(nuevoHito.id_estado) &&
              String(p.id_municipio) === String(nuevoHito.id_municipio)
          )
        : [],
    [parroquiasAll, nuevoHito.id_estado, nuevoHito.id_municipio]
  );

  const toggleCategoriaNuevo = (cat) => {
    setNuevoHito((prev) => ({
      ...prev,
      categorias: prev.categorias.includes(cat)
        ? prev.categorias.filter((c) => c !== cat)
        : [...prev.categorias, cat],
    }));
  };

  const crearHitoSubmit = async (e) => {
    e.preventDefault();
    setErrorCrear('');
    setExitoCrear('');
    if (!nuevoHito.id_estado || !nuevoHito.id_municipio || !nuevoHito.id_parroquia || !nuevoHito.nombre_hito.trim()) {
      return setErrorCrear('Completa estado, municipio, parroquia y nombre del hito.');
    }
    const lat = Number(nuevoHito.latitud_hito);
    const lng = Number(nuevoHito.longitud_hito);
    if (Number.isNaN(lat) || lat < -90 || lat > 90 || Number.isNaN(lng) || lng < -180 || lng > 180) {
      return setErrorCrear('Latitud (-90 a 90) y longitud (-180 a 180) deben ser válidas (RD2).');
    }
    if (nuevoHito.categorias.length === 0) {
      return setErrorCrear('Selecciona al menos una categoría (RH1).');
    }
    if (!nuevoHito.es_libre_acceso && (!nuevoHito.hora_apertura_hito || !nuevoHito.horario_cierre_hito || nuevoHito.hora_apertura_hito >= nuevoHito.horario_cierre_hito)) {
      return setErrorCrear('Si no es de libre acceso, la hora de apertura debe ser menor que la de cierre (RH2/RD12).');
    }

    setGuardandoHito(true);
    try {
      await api('/hitos', {
        method: 'POST',
        token,
        body: {
          id_estado: Number(nuevoHito.id_estado),
          id_municipio: Number(nuevoHito.id_municipio),
          id_parroquia: Number(nuevoHito.id_parroquia),
          nombre_hito: nuevoHito.nombre_hito.trim(),
          latitud_hito: lat,
          longitud_hito: lng,
          elevacion_hito: Number(nuevoHito.elevacion_hito || 0),
          estado_operativo_hito: nuevoHito.estado_operativo_hito,
          es_libre_acceso: nuevoHito.es_libre_acceso,
          hora_apertura_hito: nuevoHito.es_libre_acceso ? null : nuevoHito.hora_apertura_hito,
          horario_cierre_hito: nuevoHito.es_libre_acceso ? null : nuevoHito.horario_cierre_hito,
          categorias: nuevoHito.categorias,
        },
      });
      await recargarHitos();
      setExitoCrear(`Hito "${nuevoHito.nombre_hito.trim()}" registrado en PostgreSQL.`);
      setCrearAbierto(false);
      setNuevoHito((prev) => ({
        ...prev,
        nombre_hito: '',
        latitud_hito: '',
        longitud_hito: '',
      }));
    } catch (err) {
      setErrorCrear(err.message || 'No se pudo registrar el hito.');
    } finally {
      setGuardandoHito(false);
    }
  };

  // Estados para Editar (admin / institucion) y Eliminar (admin)
  const [hitoEditando, setHitoEditando] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [guardandoEdit, setGuardandoEdit] = useState(false);
  const [errorEdit, setErrorEdit] = useState('');

  const [hitoEliminando, setHitoEliminando] = useState(null);
  const [eliminando, setEliminando] = useState(false);
  const [errorEliminar, setErrorEliminar] = useState('');

  const abrirEditarHito = (h) => {
    setErrorEdit('');
    setHitoEditando(h);
    setEditForm({
      nombre_hito: h.nombre_hito ?? '',
      latitud_hito: String(h.latitud_hito ?? ''),
      longitud_hito: String(h.longitud_hito ?? ''),
      elevacion_hito: String(h.elevacion_hito ?? '0'),
      estado_operativo_hito: h.estado_operativo_hito ?? 'disponible',
      es_libre_acceso: Boolean(h.es_libre_acceso),
      hora_apertura_hito: h.hora_apertura_hito ? String(h.hora_apertura_hito).slice(0, 5) : '09:00',
      horario_cierre_hito: h.horario_cierre_hito ? String(h.horario_cierre_hito).slice(0, 5) : '17:00',
      categorias: Array.isArray(h.categorias) && h.categorias.length ? [...h.categorias] : ['monumento histórico'],
    });
  };

  const guardarEdicionHito = async (e) => {
    e.preventDefault();
    if (!hitoEditando || !editForm) return;
    setErrorEdit('');
    if (!editForm.nombre_hito.trim()) return setErrorEdit('El nombre del hito es obligatorio.');
    if (editForm.categorias.length === 0) return setErrorEdit('Selecciona al menos una categoría (RH1).');
    if (!editForm.es_libre_acceso && (!editForm.hora_apertura_hito || !editForm.horario_cierre_hito || editForm.hora_apertura_hito >= editForm.horario_cierre_hito)) {
      return setErrorEdit('La hora de apertura debe ser menor que la de cierre (RH2/RD12).');
    }
    const id = `${hitoEditando.id_estado}-${hitoEditando.id_municipio}-${hitoEditando.id_parroquia}-${hitoEditando.id_hito}`;
    setGuardandoEdit(true);
    try {
      const actualizado = await api(`/hitos/${id}`, {
        method: 'PUT',
        token,
        body: {
          nombre_hito: editForm.nombre_hito.trim(),
          latitud_hito: Number(editForm.latitud_hito),
          longitud_hito: Number(editForm.longitud_hito),
          elevacion_hito: Number(editForm.elevacion_hito || 0),
          estado_operativo_hito: editForm.estado_operativo_hito,
          es_libre_acceso: editForm.es_libre_acceso,
          hora_apertura_hito: editForm.es_libre_acceso ? null : editForm.hora_apertura_hito,
          horario_cierre_hito: editForm.es_libre_acceso ? null : editForm.horario_cierre_hito,
          categorias: editForm.categorias,
        },
      });
      await recargarHitos();
      if (hitoActivo && hitoActivo.id_hito === hitoEditando.id_hito) {
        setHitoActivo({ ...hitoActivo, ...actualizado, categorias: editForm.categorias });
      }
      setExitoCrear(`Hito "${editForm.nombre_hito.trim()}" actualizado correctamente.`);
      setHitoEditando(null);
      setEditForm(null);
    } catch (err) {
      setErrorEdit(err.message || 'No se pudo actualizar el hito.');
    } finally {
      setGuardandoEdit(false);
    }
  };

  const confirmarEliminarHito = async () => {
    if (!hitoEliminando) return;
    setErrorEliminar('');
    const id = `${hitoEliminando.id_estado}-${hitoEliminando.id_municipio}-${hitoEliminando.id_parroquia}-${hitoEliminando.id_hito}`;
    setEliminando(true);
    try {
      await api(`/hitos/${id}`, { method: 'DELETE', token });
      await recargarHitos();
      if (hitoActivo && hitoActivo.id_hito === hitoEliminando.id_hito) {
        setHitoActivo(null);
      }
      setExitoCrear(`Hito "${hitoEliminando.nombre_hito}" eliminado de PostgreSQL.`);
      setHitoEliminando(null);
    } catch (err) {
      setErrorEliminar(err.message || 'No se pudo eliminar el hito (verifica restricciones en BD).');
    } finally {
      setEliminando(false);
    }
  };

  useEffect(() => {
    setPagina(1);
  }, [categoriaActiva, idEstado, idMunicipio, idParroquia, estadoOperativo, busqueda]);

  const municipiosDisponibles = useMemo(
    () =>
      idEstado
        ? municipiosAll.filter((m) => m.id_estado === Number(idEstado))
        : municipiosAll,
    [municipiosAll, idEstado]
  );

  const parroquiasDisponibles = useMemo(() => {
    if (idMunicipio) {
      return parroquiasAll.filter((p) => p.id_municipio === Number(idMunicipio));
    }
    if (idEstado) {
      return parroquiasAll.filter((p) => p.id_estado === Number(idEstado));
    }
    return parroquiasAll;
  }, [parroquiasAll, idEstado, idMunicipio]);

  const coincidencias = useMemo(() => buscarHitos(busqueda, hitos), [busqueda, hitos]);

  const hitosFiltrados = useMemo(() => {
    const q = busqueda.trim();
    const hitoKey = (h) => `${h.id_estado}-${h.id_municipio}-${h.id_parroquia}-${h.id_hito}`;
    const orden = new Map(coincidencias.map((h, i) => [hitoKey(h), i]));
    const lista = hitos.filter((h) => {
      const cats = h.categorias || [];
      if (categoriaActiva !== 'todas' && !cats.includes(categoriaActiva)) return false;
      if (idEstado && h.id_estado !== Number(idEstado)) return false;
      if (idMunicipio && h.id_municipio !== Number(idMunicipio)) return false;
      if (idParroquia && h.id_parroquia !== Number(idParroquia)) return false;
      if (estadoOperativo !== 'todos' && h.estado_operativo_hito !== estadoOperativo) return false;
      if (q && !orden.has(hitoKey(h))) return false;
      return true;
    });
    return q ? lista.sort((a, b) => (orden.get(hitoKey(a)) ?? 0) - (orden.get(hitoKey(b)) ?? 0)) : lista;
  }, [hitos, categoriaActiva, idEstado, idMunicipio, idParroquia, estadoOperativo, busqueda, coincidencias]);

  const rutasDelHito = useMemo(() => {
    if (!hitoActivo) return [];
    return rutas.filter((r) =>
      (r.hitos || []).some((h) => h.id_hito === hitoActivo.id_hito)
    );
  }, [hitoActivo, rutas]);

  const limpiarFiltros = () => {
    setCategoriaActiva('todas');
    setIdEstado('');
    setIdMunicipio('');
    setIdParroquia('');
    setEstadoOperativo('todos');
    setBusqueda('');
  };

  return (
    <Layout flush>
      <LoadingOverlay visible={c1 || c2 || cargandoImgs} mensaje="Cargando hitos e imágenes..." />
      {/* Banner superior consistente con Rutas.jsx */}
      <section
        className="page-banner page-banner--full"
        style={{ '--banner-img': `url(${bannerHitos})` }}
      >
        <div className="page-banner__inner wrap">
          <div className="page-banner__content">
            <h1 className="page-banner__title">Hitos Patrimoniales y AR</h1>
            <p className="page-banner__sub">
              Explora monumentos, plazas, museos y sitios naturales con su ubicación 3D, horarios y puntos de anclaje de realidad aumentada.
            </p>
          </div>
        </div>
      </section>

      <div className="wrap">
        {/* Barra horizontal de categorías reales desde PostgreSQL (RF-20 / Mockup W10) */}
        <div className="cat-carousel">
          <button
            type="button"
            className="cat-nav-btn"
            aria-label="Categorías anteriores"
            onClick={() => moverCategorias(-1)}
          >
            <span className="icon">chevron_left</span>
          </button>

          <div className="cat-strip" ref={catStripRef} role="tablist" aria-label="Categorías de hitos">
            {categoriasMenu.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={categoriaActiva === cat.id}
                className={`cat-tile${categoriaActiva === cat.id ? ' is-active' : ''}`}
                onClick={() => setCategoriaActiva(cat.id)}
              >
                <span className="icon" aria-hidden="true">
                  {cat.icon.toLowerCase()}
                </span>
                <span>{cat.label}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            className="cat-nav-btn"
            aria-label="Siguientes categorías"
            onClick={() => moverCategorias(1)}
          >
            <span className="icon">chevron_right</span>
          </button>
        </div>

        {/* Barra de herramientas y filtros en cascada */}
        <div className="toolbar">
          <BuscadorHitos
            texto={busqueda}
            setTexto={setBusqueda}
            resultados={coincidencias}
            onElegir={setHitoActivo}
          />

          <div className="toolbar__controls">
            <select
              className="select-pill"
              aria-label="Filtrar por estado"
              value={idEstado}
              onChange={(e) => {
                setIdEstado(e.target.value);
                setIdMunicipio('');
                setIdParroquia('');
              }}
            >
              <option value="">Todos los estados</option>
              {estadosAll.map((e) => (
                <option key={e.id_estado} value={e.id_estado}>
                  {e.nombre_estado}
                </option>
              ))}
            </select>

            <select
              className="select-pill"
              aria-label="Filtrar por municipio"
              value={idMunicipio}
              onChange={(e) => {
                setIdMunicipio(e.target.value);
                setIdParroquia('');
              }}
            >
              <option value="">Todos los municipios</option>
              {municipiosDisponibles.map((m) => (
                <option key={m.id_municipio} value={m.id_municipio}>
                  {m.nombre_municipio}
                </option>
              ))}
            </select>

            <select
              className="select-pill"
              aria-label="Filtrar por parroquia"
              value={idParroquia}
              onChange={(e) => setIdParroquia(e.target.value)}
            >
              <option value="">Todas las parroquias</option>
              {parroquiasDisponibles.map((p) => (
                <option key={p.id_parroquia} value={p.id_parroquia}>
                  {p.nombre_parroquia}
                </option>
              ))}
            </select>

            <select
              className="select-pill"
              aria-label="Filtrar por estado operativo"
              value={estadoOperativo}
              onChange={(e) => setEstadoOperativo(e.target.value)}
            >
              <option value="todos">Cualquier estado</option>
              <option value="disponible">Disponible</option>
              <option value="en restauración">En restauración</option>
              <option value="clausurado temporalmente">Clausurado temporalmente</option>
              <option value="cerrado permanentemente">Cerrado permanentemente</option>
            </select>

            <button
              type="button"
              className={`btn btn--sm ${vistaModo === 'tarjetas' ? 'btn--forest' : 'btn--outline'}`}
              onClick={() => setVistaModo('tarjetas')}
            >
              <span className="icon" style={{ fontSize: 18 }}>grid_view</span> Tarjetas
            </button>
            <button
              type="button"
              className={`btn btn--sm ${vistaModo === 'tabla' ? 'btn--forest' : 'btn--outline'}`}
              onClick={() => setVistaModo('tabla')}
            >
              <span className="icon" style={{ fontSize: 18 }}>table_rows</span> Tabla
            </button>
            {esAdmin && (
              <button
                type="button"
                className="btn btn--sm"
                onClick={() => {
                  setErrorCrear('');
                  setExitoCrear('');
                  setCrearAbierto((v) => !v);
                }}
              >
                <span className="icon" style={{ fontSize: 18 }}>{crearAbierto ? 'close' : 'add'}</span>
                {crearAbierto ? 'Cancelar' : 'Nuevo hito'}
              </button>
            )}
          </div>
        </div>

        {exitoCrear && (
          <div className="detail-panel" style={{ borderLeft: '4px solid #16a34a', marginBottom: '1rem', padding: '0.85rem 1.25rem' }}>
            <strong style={{ color: '#15803d' }}>{exitoCrear}</strong>
          </div>
        )}

        {esAdmin && crearAbierto && (
          <section className="detail-panel" aria-label="Registrar nuevo hito" style={{ marginBottom: '1.5rem' }}>
            <h2 style={{ fontSize: '1.3rem', marginBottom: '1rem' }}>Registrar nuevo hito (Administrador)</h2>
            {errorCrear && (
              <p style={{ color: '#b91c1c', fontWeight: 600, marginBottom: '0.85rem' }}>{errorCrear}</p>
            )}
            <form onSubmit={crearHitoSubmit}>
              <div className="form-grid">
                <div className="form-field">
                  <label>Estado *</label>
                  <select
                    className="select-field"
                    value={nuevoHito.id_estado}
                    onChange={(e) => setNuevoHito((p) => ({ ...p, id_estado: e.target.value, id_municipio: '', id_parroquia: '' }))}
                    required
                  >
                    <option value="">Selecciona estado</option>
                    {estadosAll.map((e) => (
                      <option key={e.id_estado} value={e.id_estado}>{e.nombre_estado}</option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label>Municipio *</label>
                  <select
                    className="select-field"
                    value={nuevoHito.id_municipio}
                    disabled={!nuevoHito.id_estado}
                    onChange={(e) => setNuevoHito((p) => ({ ...p, id_municipio: e.target.value, id_parroquia: '' }))}
                    required
                  >
                    <option value="">Selecciona municipio</option>
                    {municipiosCrear.map((m) => (
                      <option key={m.id_municipio} value={m.id_municipio}>{m.nombre_municipio}</option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label>Parroquia *</label>
                  <select
                    className="select-field"
                    value={nuevoHito.id_parroquia}
                    disabled={!nuevoHito.id_municipio}
                    onChange={(e) => setNuevoHito((p) => ({ ...p, id_parroquia: e.target.value }))}
                    required
                  >
                    <option value="">Selecciona parroquia</option>
                    {parroquiasCrear.map((p) => (
                      <option key={p.id_parroquia} value={p.id_parroquia}>{p.nombre_parroquia}</option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label>Nombre del hito *</label>
                  <input
                    className="input-field"
                    value={nuevoHito.nombre_hito}
                    onChange={(e) => setNuevoHito((p) => ({ ...p, nombre_hito: e.target.value }))}
                    placeholder="Ej. Casa del Vínculo"
                    required
                  />
                </div>
                <div className="form-field">
                  <label>Latitud (RD2) *</label>
                  <input
                    type="number"
                    step="0.000001"
                    className="input-field"
                    value={nuevoHito.latitud_hito}
                    onChange={(e) => setNuevoHito((p) => ({ ...p, latitud_hito: e.target.value }))}
                    placeholder="Ej. 10.506100"
                    required
                  />
                </div>
                <div className="form-field">
                  <label>Longitud (RD2) *</label>
                  <input
                    type="number"
                    step="0.000001"
                    className="input-field"
                    value={nuevoHito.longitud_hito}
                    onChange={(e) => setNuevoHito((p) => ({ ...p, longitud_hito: e.target.value }))}
                    placeholder="Ej. -66.914600"
                    required
                  />
                </div>
                <div className="form-field">
                  <label>Elevación (m)</label>
                  <input
                    type="number"
                    step="0.01"
                    className="input-field"
                    value={nuevoHito.elevacion_hito}
                    onChange={(e) => setNuevoHito((p) => ({ ...p, elevacion_hito: e.target.value }))}
                  />
                </div>
                <div className="form-field">
                  <label>Estado operativo</label>
                  <select
                    className="select-field"
                    value={nuevoHito.estado_operativo_hito}
                    onChange={(e) => setNuevoHito((p) => ({ ...p, estado_operativo_hito: e.target.value }))}
                  >
                    <option value="disponible">Disponible</option>
                    <option value="en restauración">En restauración</option>
                    <option value="clausurado temporalmente">Clausurado temporalmente</option>
                    <option value="cerrado permanentemente">Cerrado permanentemente</option>
                  </select>
                </div>
              </div>

              <div style={{ marginTop: '0.85rem', display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center' }}>
                <label className="filter-check">
                  <input
                    type="checkbox"
                    checked={nuevoHito.es_libre_acceso}
                    onChange={(e) => setNuevoHito((p) => ({ ...p, es_libre_acceso: e.target.checked }))}
                  />
                  Libre acceso (RH2)
                </label>
                {!nuevoHito.es_libre_acceso && (
                  <>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.9rem' }}>
                      Apertura:
                      <input
                        type="time"
                        className="input-field"
                        style={{ width: 'auto' }}
                        value={nuevoHito.hora_apertura_hito}
                        onChange={(e) => setNuevoHito((p) => ({ ...p, hora_apertura_hito: e.target.value }))}
                        required
                      />
                    </label>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.9rem' }}>
                      Cierre:
                      <input
                        type="time"
                        className="input-field"
                        style={{ width: 'auto' }}
                        value={nuevoHito.horario_cierre_hito}
                        onChange={(e) => setNuevoHito((p) => ({ ...p, horario_cierre_hito: e.target.value }))}
                        required
                      />
                    </label>
                  </>
                )}
              </div>

              <div style={{ marginTop: '0.85rem' }}>
                <small style={{ display: 'block', fontWeight: 700, marginBottom: '0.45rem' }}>
                  Categorías (mínimo 1 — RH1) *
                </small>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem' }}>
                  {categoriasReales.map((cat) => (
                    <label key={cat} className="filter-check">
                      <input
                        type="checkbox"
                        checked={nuevoHito.categorias.includes(cat)}
                        onChange={() => toggleCategoriaNuevo(cat)}
                      />
                      {cat.charAt(0).toUpperCase() + cat.slice(1)}
                    </label>
                  ))}
                </div>
              </div>

              <div style={{ marginTop: '1.15rem', display: 'flex', gap: '0.6rem' }}>
                <button type="submit" className="btn btn--sm" disabled={guardandoHito}>
                  <span className="icon" style={{ fontSize: 18 }}>save</span>
                  {guardandoHito ? 'Guardando...' : 'Guardar hito'}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Ficha Integral del Hito seleccionado (RV-01 / RF-20 / RF-25) */}
        {hitoActivo && (
          <section className="detail-panel" aria-labelledby="ficha-hito-titulo">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', marginBottom: '1.25rem' }}>
              <div>
                <span className={`badge ${BADGE_ESTADO[hitoActivo.estado_operativo_hito] || 'badge--ok'}`}>
                  {hitoActivo.estado_operativo_hito}
                </span>
                <h2 id="ficha-hito-titulo" style={{ fontSize: '1.8rem', marginTop: '0.5rem' }}>
                  {hitoActivo.nombre_hito}
                </h2>
                <p style={{ margin: '0.25rem 0 0', opacity: 0.78 }}>
                  {hitoActivo.nombre_parroquia} · {hitoActivo.nombre_municipio} · {hitoActivo.nombre_estado}
                </p>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {puedeEditarHito && (
                  <button
                    type="button"
                    className="btn btn--forest btn--sm"
                    onClick={() => abrirEditarHito(hitoActivo)}
                  >
                    <span className="icon" style={{ fontSize: 18 }}>edit</span> Editar
                  </button>
                )}
                {esAdmin && (
                  <button
                    type="button"
                    className="btn btn--danger btn--sm"
                    onClick={() => { setErrorEliminar(''); setHitoEliminando(hitoActivo); }}
                  >
                    <span className="icon" style={{ fontSize: 18 }}>delete</span> Eliminar
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn--outline btn--sm"
                  onClick={() => setHitoActivo(null)}
                >
                  <span className="icon">close</span> Cerrar ficha
                </button>
              </div>
            </div>

            <div className="detail-panel__grid">
              <div>
                <img
                  src={hitoActivo.imagen_url || hitoActivo.imagen}
                  alt={hitoActivo.nombre_hito}
                  className="detail-panel__img"
                />
                {(hitoActivo.imagen_autor || hitoActivo.imagen_licencia) && (
                  <p style={{ marginTop: '0.45rem', fontSize: '0.78rem', opacity: 0.72 }}>
                    Foto: {hitoActivo.imagen_autor || 'Wikimedia Commons'}
                    {hitoActivo.imagen_licencia && ` · Licencia: ${hitoActivo.imagen_licencia}`}
                    {hitoActivo.imagen_pagina && (
                      <>
                        {' · '}
                        <a
                          href={hitoActivo.imagen_pagina}
                          target="_blank"
                          rel="noreferrer"
                          style={{ textDecoration: 'underline', color: 'var(--c-forest)' }}
                        >
                          Fuente
                        </a>
                      </>
                    )}
                  </p>
                )}
                <p style={{ marginTop: '1rem', lineHeight: 1.6 }}>
                  {hitoActivo.descripcion}
                </p>
              </div>

              <div>
                <div className="kv-grid">
                  <div className="kv-box">
                    <small>Acceso (RH2)</small>
                    <strong>
                      {hitoActivo.es_libre_acceso
                        ? 'Libre acceso'
                        : `${hitoActivo.hora_apertura_hito} – ${hitoActivo.horario_cierre_hito}`}
                    </strong>
                  </div>
                  <div className="kv-box">
                    <small>Coordenadas (RD2)</small>
                    <strong>
                      {hitoActivo.latitud_hito}, {hitoActivo.longitud_hito}
                    </strong>
                  </div>
                  <div className="kv-box">
                    <small>Elevación</small>
                    <strong>{hitoActivo.elevacion_hito} m s. n. m.</strong>
                  </div>
                  <div className="kv-box">
                    <small>Valoración</small>
                    <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                      <span className="icon" style={{ color: 'var(--c-orange)', fontSize: '18px' }}>
                        star
                      </span>
                      {hitoActivo.calificacion} ({hitoActivo.resenas} reseñas)
                    </strong>
                  </div>
                </div>

                <div style={{ marginTop: '1.25rem' }}>
                  <strong style={{ display: 'block', marginBottom: '0.5rem' }}>Categorías (RH1):</strong>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                    {hitoActivo.categorias.map((c) => (
                      <span key={c} className="badge badge--ok">
                        {c}
                      </span>
                    ))}
                  </div>
                </div>

                <div style={{ marginTop: '1.25rem' }}>
                  <strong style={{ display: 'block', marginBottom: '0.5rem' }}>
                    Rutas que lo incluyen ({rutasDelHito.length}):
                  </strong>
                  {rutasDelHito.length === 0 ? (
                    <p style={{ margin: 0, opacity: 0.7 }}>
                      Aún no está incluido en rutas registradas.
                    </p>
                  ) : (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                      {rutasDelHito.map((r) => (
                        <Link
                          key={r.id_ruta}
                          to={`/rutas?q=${encodeURIComponent(r.nombre_ruta)}`}
                          className="badge badge--dark"
                        >
                          {r.nombre_ruta}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Puntos de anclaje AR del hito (RF-25 / RD3) */}
            <div style={{ marginTop: '2rem' }}>
              <h3 style={{ fontSize: '1.2rem', marginBottom: '0.85rem' }}>
                Puntos de Anclaje 3D / Realidad Aumentada ({hitoActivo.anclajes?.length || 0})
              </h3>
              <DataTable
                rows={hitoActivo.anclajes || []}
                rowKey="id_recurso_tridimensional"
                searchable={false}
                pageSizes={[5, 10]}
                emptyText="Este hito no tiene puntos de anclaje AR registrados todavía."
                ariaLabel="Puntos de anclaje del hito"
                columns={[
                  {
                    key: 'id_recurso_tridimensional',
                    label: 'Recurso 3D',
                    render: (a) => <code>{a.id_recurso_tridimensional}</code>,
                  },
                  {
                    key: 'latitud',
                    label: 'Latitud / Longitud',
                    value: (a) => `${a.latitud}, ${a.longitud}`,
                  },
                  {
                    key: 'altitud',
                    label: 'Altitud (m)',
                  },
                  {
                    key: 'azimut',
                    label: 'Azimut (°)',
                  },
                  {
                    key: 'inclinacion',
                    label: 'Inclinación (°)',
                  },
                  {
                    key: 'rotacion',
                    label: 'Rotación (°)',
                  },
                  {
                    key: 'radio_activacion',
                    label: 'Radio (m)',
                  },
                  {
                    key: 'escala',
                    label: 'Escala',
                  },
                ]}
              />
            </div>
          </section>
        )}

        {/* Listado de Hitos */}
        {hitosFiltrados.length === 0 ? (
          <div className="detail-panel" style={{ textAlign: 'center' }}>
            <p style={{ margin: '0 0 1rem' }}>
              No hay hitos que coincidan con los filtros seleccionados.
            </p>
            <button type="button" className="btn" onClick={limpiarFiltros}>
              Limpiar filtros
            </button>
          </div>
        ) : vistaModo === 'tarjetas' ? (
          <>
            <div className="cards-grid">
              {hitosFiltrados
                .slice((pagina - 1) * ITEMS_POR_PAGINA, pagina * ITEMS_POR_PAGINA)
                .map((hito) => (
              <article
                key={`${hito.id_estado}-${hito.id_municipio}-${hito.id_parroquia}-${hito.id_hito}`}
                className="media-card"
              >
                <div className="media-card__img-wrap">
                  <img
                    src={hito.imagen_url || hito.imagen}
                    alt={hito.nombre_hito}
                    className="media-card__img"
                    loading="lazy"
                  />
                  <span
                    className={`badge media-card__badge ${
                      BADGE_ESTADO[hito.estado_operativo_hito] || 'badge--ok'
                    }`}
                  >
                    {hito.estado_operativo_hito}
                  </span>
                </div>

                <div className="media-card__body">
                  <h3 className="media-card__title">{hito.nombre_hito}</h3>
                  <div className="media-card__meta">
                    <span>
                      <span className="icon">location_on</span>
                      {hito.nombre_parroquia}, {hito.nombre_estado}
                    </span>
                    <span>
                      <span className="icon">schedule</span>
                      {hito.es_libre_acceso
                        ? 'Libre acceso'
                        : `${hito.hora_apertura_hito} - ${hito.horario_cierre_hito}`}
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.9rem', opacity: 0.82 }}>
                    {hito.descripcion}
                  </p>
                  <div className="media-card__footer">
                    <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--c-forest)' }}>
                      {hito.anclajes?.length || 0} anclajes AR
                    </span>
                    <button
                      type="button"
                      className="btn btn--outline"
                      style={{ padding: '0.45rem 0.9rem', fontSize: '0.86rem' }}
                      onClick={() => {
                        setHitoActivo(hito);
                        window.scrollTo({ top: 260, behavior: 'smooth' });
                      }}
                    >
                      Ver ficha
                    </button>
                  </div>
                </div>
              </article>
            ))}
            </div>

            {Math.ceil(hitosFiltrados.length / ITEMS_POR_PAGINA) > 1 && (() => {
              const totalPaginas = Math.ceil(hitosFiltrados.length / ITEMS_POR_PAGINA);
              const mostrados = hitosFiltrados.slice((pagina - 1) * ITEMS_POR_PAGINA, pagina * ITEMS_POR_PAGINA).length;
              return (
                <nav className="pagination" aria-label="Paginación de hitos">
                  <span>
                    Mostrando <strong>{mostrados}</strong> de <strong>{hitosFiltrados.length}</strong> hitos · Página {pagina} de {totalPaginas}
                  </span>
                  <div className="pagination__btns">
                    <button
                      type="button"
                      className="page-btn"
                      disabled={pagina === 1}
                      onClick={() => setPagina(1)}
                    >
                      Primera
                    </button>
                    <button
                      type="button"
                      className="page-btn"
                      disabled={pagina === 1}
                      onClick={() => setPagina((p) => Math.max(1, p - 1))}
                    >
                      Anterior
                    </button>
                    {Array.from({ length: totalPaginas }, (_, idx) => idx + 1).map((num) => (
                      <button
                        key={num}
                        type="button"
                        className={`page-btn${pagina === num ? ' is-active' : ''}`}
                        onClick={() => setPagina(num)}
                      >
                        {num}
                      </button>
                    ))}
                    <button
                      type="button"
                      className="page-btn"
                      disabled={pagina === totalPaginas}
                      onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}
                    >
                      Siguiente
                    </button>
                    <button
                      type="button"
                      className="page-btn"
                      disabled={pagina === totalPaginas}
                      onClick={() => setPagina(totalPaginas)}
                    >
                      Última
                    </button>
                  </div>
                </nav>
              );
            })()}
          </>
        ) : (
          <DataTable
            rows={hitosFiltrados}
            rowKey={(h) => `${h.id_estado}-${h.id_municipio}-${h.id_parroquia}-${h.id_hito}`}
            searchable={false}
            pageSizes={[5, 10, 20]}
            initialSort={{ key: 'nombre_hito', dir: 'asc' }}
            ariaLabel="Catálogo de hitos"
            columns={[
              {
                key: 'nombre_hito',
                label: 'Hito',
                render: (h) => <strong>{h.nombre_hito}</strong>,
              },
              {
                key: 'territorio',
                label: 'Parroquia · Municipio · Estado',
                value: (h) => `${h.nombre_parroquia} · ${h.nombre_municipio} · ${h.nombre_estado}`,
              },
              {
                key: 'categorias',
                label: 'Categorías',
                value: (h) => h.categorias.join(', '),
              },
              {
                key: 'acceso',
                label: 'Acceso',
                value: (h) =>
                  h.es_libre_acceso
                    ? 'Libre acceso'
                    : `${h.hora_apertura_hito} - ${h.horario_cierre_hito}`,
              },
              {
                key: 'estado_operativo_hito',
                label: 'Estado',
                render: (h) => (
                  <span className={`badge ${BADGE_ESTADO[h.estado_operativo_hito] || 'badge--ok'}`}>
                    {h.estado_operativo_hito}
                  </span>
                ),
              },
              {
                key: 'anclajes',
                label: 'AR',
                value: (h) => h.anclajes?.length || 0,
                align: 'center',
              },
              {
                key: 'acciones',
                label: 'Acciones',
                sortable: false,
                render: (h) => (
                  <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn--outline"
                      style={{ padding: '0.35rem 0.75rem', fontSize: '0.82rem' }}
                      onClick={() => {
                        setHitoActivo(h);
                        window.scrollTo({ top: 260, behavior: 'smooth' });
                      }}
                    >
                      Ficha
                    </button>
                    {puedeEditarHito && (
                      <button
                        type="button"
                        className="btn btn--forest"
                        style={{ padding: '0.35rem 0.65rem', fontSize: '0.82rem' }}
                        onClick={() => abrirEditarHito(h)}
                      >
                        Editar
                      </button>
                    )}
                    {esAdmin && (
                      <button
                        type="button"
                        className="btn btn--danger"
                        style={{ padding: '0.35rem 0.65rem', fontSize: '0.82rem' }}
                        onClick={() => { setErrorEliminar(''); setHitoEliminando(h); }}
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
        {/* Modal Editar Hito (Administrador / Institución) */}
        {puedeEditarHito && hitoEditando && editForm && (
          <div className="rv-modal-backdrop" role="dialog" aria-modal="true" aria-label="Editar hito">
            <div className="rv-modal">
              <div className="rv-modal__head">
                <h2 style={{ fontSize: '1.35rem', margin: 0 }}>Editar hito</h2>
                <button type="button" className="btn btn--outline btn--sm" onClick={() => setHitoEditando(null)}>
                  <span className="icon">close</span>
                </button>
              </div>
              {errorEdit && <p style={{ color: '#b91c1c', fontWeight: 600 }}>{errorEdit}</p>}
              <form onSubmit={guardarEdicionHito}>
                <div className="form-grid">
                  <div className="form-field">
                    <label>Nombre del hito *</label>
                    <input
                      className="input-field"
                      value={editForm.nombre_hito}
                      onChange={(e) => setEditForm((p) => ({ ...p, nombre_hito: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label>Estado operativo</label>
                    <select
                      className="select-field"
                      value={editForm.estado_operativo_hito}
                      onChange={(e) => setEditForm((p) => ({ ...p, estado_operativo_hito: e.target.value }))}
                    >
                      <option value="disponible">Disponible</option>
                      <option value="en restauración">En restauración</option>
                      <option value="clausurado temporalmente">Clausurado temporalmente</option>
                      <option value="cerrado permanentemente">Cerrado permanentemente</option>
                    </select>
                  </div>
                  <div className="form-field">
                    <label>Latitud *</label>
                    <input
                      type="number"
                      step="0.000001"
                      className="input-field"
                      value={editForm.latitud_hito}
                      onChange={(e) => setEditForm((p) => ({ ...p, latitud_hito: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label>Longitud *</label>
                    <input
                      type="number"
                      step="0.000001"
                      className="input-field"
                      value={editForm.longitud_hito}
                      onChange={(e) => setEditForm((p) => ({ ...p, longitud_hito: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label>Elevación (m)</label>
                    <input
                      type="number"
                      step="0.01"
                      className="input-field"
                      value={editForm.elevacion_hito}
                      onChange={(e) => setEditForm((p) => ({ ...p, elevacion_hito: e.target.value }))}
                    />
                  </div>
                </div>

                <div style={{ marginTop: '0.85rem', display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center' }}>
                  <label className="filter-check">
                    <input
                      type="checkbox"
                      checked={editForm.es_libre_acceso}
                      onChange={(e) => setEditForm((p) => ({ ...p, es_libre_acceso: e.target.checked }))}
                    />
                    Libre acceso (RH2)
                  </label>
                  {!editForm.es_libre_acceso && (
                    <>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.9rem' }}>
                        Apertura:
                        <input
                          type="time"
                          className="input-field"
                          style={{ width: 'auto' }}
                          value={editForm.hora_apertura_hito}
                          onChange={(e) => setEditForm((p) => ({ ...p, hora_apertura_hito: e.target.value }))}
                          required
                        />
                      </label>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.9rem' }}>
                        Cierre:
                        <input
                          type="time"
                          className="input-field"
                          style={{ width: 'auto' }}
                          value={editForm.horario_cierre_hito}
                          onChange={(e) => setEditForm((p) => ({ ...p, horario_cierre_hito: e.target.value }))}
                          required
                        />
                      </label>
                    </>
                  )}
                </div>

                <div style={{ marginTop: '0.85rem' }}>
                  <small style={{ display: 'block', fontWeight: 700, marginBottom: '0.45rem' }}>Categorías (RH1) *</small>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
                    {categoriasReales.map((cat) => (
                      <label key={cat} className="filter-check">
                        <input
                          type="checkbox"
                          checked={editForm.categorias.includes(cat)}
                          onChange={() =>
                            setEditForm((p) => ({
                              ...p,
                              categorias: p.categorias.includes(cat)
                                ? p.categorias.filter((c) => c !== cat)
                                : [...p.categorias, cat],
                            }))
                          }
                        />
                        {cat.charAt(0).toUpperCase() + cat.slice(1)}
                      </label>
                    ))}
                  </div>
                </div>

                <div className="rv-modal__actions">
                  <button type="button" className="btn btn--outline btn--sm" onClick={() => setHitoEditando(null)}>
                    Cancelar
                  </button>
                  <button type="submit" className="btn btn--sm" disabled={guardandoEdit}>
                    <span className="icon" style={{ fontSize: 18 }}>save</span>
                    {guardandoEdit ? 'Guardando...' : 'Guardar cambios'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal Confirmar Eliminar Hito (Administrador) */}
        {esAdmin && hitoEliminando && (
          <div className="rv-modal-backdrop" role="dialog" aria-modal="true" aria-label="Eliminar hito">
            <div className="rv-modal" style={{ maxWidth: '480px' }}>
              <div className="rv-modal__head">
                <h2 style={{ fontSize: '1.25rem', margin: 0 }}>Eliminar hito</h2>
                <button type="button" className="btn btn--outline btn--sm" onClick={() => setHitoEliminando(null)}>
                  <span className="icon">close</span>
                </button>
              </div>
              <p style={{ margin: '0 0 0.75rem' }}>
                ¿Seguro que deseas eliminar <strong>{hitoEliminando.nombre_hito}</strong> de PostgreSQL? Esta acción eliminará sus categorías y anclajes en cascada (y fallará si es el único hito de alguna ruta).
              </p>
              {errorEliminar && <p style={{ color: '#b91c1c', fontWeight: 600 }}>{errorEliminar}</p>}
              <div className="rv-modal__actions">
                <button type="button" className="btn btn--outline btn--sm" onClick={() => setHitoEliminando(null)}>
                  Cancelar
                </button>
                <button type="button" className="btn btn--danger btn--sm" disabled={eliminando} onClick={confirmarEliminarHito}>
                  <span className="icon" style={{ fontSize: 18 }}>delete</span>
                  {eliminando ? 'Eliminando...' : 'Sí, eliminar'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
