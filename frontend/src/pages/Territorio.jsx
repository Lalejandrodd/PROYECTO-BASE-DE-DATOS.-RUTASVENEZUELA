import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../components/layout/Layout';
import LoadingOverlay from '../components/common/LoadingOverlay';
import { useApi } from '../hooks/useApi';
import '../styles/views.css';
import bannerTerritorio from '../assets/bg-guacamayas.jpg';

/* ==========================================================================
   Utilidades e índices (se calculan una sola vez al cargar el módulo)
   ========================================================================== */

// Quita tildes y mayúsculas: "Mérida" coincide con "merida".
const norm = (v) =>
  String(v ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

const porNombre = (campo) => (a, b) =>
  a[campo].localeCompare(b[campo], 'es', { sensitivity: 'base' });

// Los nombres se repiten (hay varios municipios "Sucre" y parroquias "Altagracia"),
// por eso toda identificación usa la clave completa y nunca el nombre.
const claveMun = (m) => `${m.id_estado}:${m.id_municipio}`;
const clavePar = (p) => `${p.id_estado}:${p.id_municipio}:${p.id_parroquia}`;

const cuenta = (items, claveDe) => {
  const mapa = new Map();
  items.forEach((it) => mapa.set(claveDe(it), (mapa.get(claveDe(it)) || 0) + 1));
  return mapa;
};

/* ==========================================================================
   Entradas del buscador: cada estado, municipio y parroquia es un resultado
   independiente que conoce su ruta completa (Estado › Municipio › Parroquia).
   ========================================================================== */
const TIPOS = [
  { tipo: 'estado', titulo: 'Estados', etiqueta: 'Estado', icono: 'flag', max: 5 },
  { tipo: 'municipio', titulo: 'Municipios', etiqueta: 'Municipio', icono: 'location_city', max: 8 },
  { tipo: 'parroquia', titulo: 'Parroquias', etiqueta: 'Parroquia', icono: 'pin_drop', max: 8 },
];
const TIPO_INFO = Object.fromEntries(TIPOS.map((t) => [t.tipo, t]));

function buscar(texto, entradas) {
  const palabras = norm(texto).split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return [];
  const consulta = palabras.join(' ');
  const puntaje = (en) =>
    en.textoNombre.startsWith(consulta) ? 0 : en.textoNombre.includes(consulta) ? 1 : 2;

  const coincidencias = entradas.filter(
    (en) =>
      palabras.every((w) => en.textoCompleto.includes(w)) &&
      palabras.some((w) => en.textoNombre.includes(w))
  );

  return TIPOS.flatMap((t) =>
    coincidencias
      .filter((en) => en.tipo === t.tipo)
      .sort(
        (a, b) =>
          puntaje(a) - puntaje(b) ||
          a.nombre.localeCompare(b.nombre, 'es') ||
          a.ruta.join().localeCompare(b.ruta.join(), 'es')
      )
      .slice(0, t.max)
  );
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

/* ==========================================================================
   Buscador con resultados contextuales (lupa)
   ========================================================================== */
function BuscadorTerritorial({ onElegir, entradas }) {
  const [texto, setTexto] = useState('');
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(0);
  const raiz = useRef(null);
  const campo = useRef(null);

  const resultados = useMemo(() => buscar(texto, entradas), [texto, entradas]);
  const palabras = useMemo(
    () => norm(texto).split(/\s+/).filter(Boolean).sort((a, b) => b.length - a.length),
    [texto]
  );

  useEffect(() => {
    const cerrarAlHacerClicFuera = (e) => {
      if (raiz.current && !raiz.current.contains(e.target)) setAbierto(false);
    };
    document.addEventListener('mousedown', cerrarAlHacerClicFuera);
    return () => document.removeEventListener('mousedown', cerrarAlHacerClicFuera);
  }, []);

  useEffect(() => setActivo(0), [texto]);

  const elegir = (r) => {
    onElegir(r);
    setTexto('');
    setAbierto(false);
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setAbierto(true);
      setActivo((a) => Math.min(a + 1, Math.max(resultados.length - 1, 0)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActivo((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter') {
      if (abierto && resultados[activo]) {
        e.preventDefault();
        elegir(resultados[activo]);
      }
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
          aria-controls="territorio-resultados"
          aria-autocomplete="list"
          aria-activedescendant={mostrar && resultados.length ? `terr-op-${activo}` : undefined}
          autoComplete="off"
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value);
            setAbierto(true);
          }}
          onFocus={() => setAbierto(true)}
          onKeyDown={onKeyDown}
          placeholder="Buscar estado, municipio o parroquia (ej.: Libertador Distrito Capital)"
          aria-label="Buscar en la división territorial"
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
        <ul id="territorio-resultados" className="territory-results" role="listbox" aria-label="Resultados">
          {resultados.length === 0 ? (
            <li className="territory-results__empty" role="presentation">
              Sin coincidencias para «{texto.trim()}». Prueba con otra palabra o agrega el estado.
            </li>
          ) : (
            resultados.map((r, i) => {
              const info = TIPO_INFO[r.tipo];
              const nuevoGrupo = i === 0 || resultados[i - 1].tipo !== r.tipo;
              return (
                <li key={r.clave} role="presentation">
                  {nuevoGrupo && <div className="territory-results__group">{info.titulo}</div>}
                  <div
                    id={`terr-op-${i}`}
                    role="option"
                    aria-selected={i === activo}
                    className={`territory-results__option${i === activo ? ' is-active' : ''}`}
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setActivo(i)}
                    onClick={() => elegir(r)}
                  >
                    <span className={`icon territory-results__icon territory-results__icon--${r.tipo}`} aria-hidden="true">
                      {info.icono}
                    </span>
                    <span className="territory-results__text">
                      <span className="territory-results__name">
                        <Resaltado nombre={r.nombre} palabras={palabras} />
                      </span>
                      <span className="territory-results__path">
                        {r.ruta.length > 0 ? `${r.ruta.join(' › ')} · ` : ''}
                        {r.detalle}
                      </span>
                    </span>
                    <span className="badge badge--ok territory-results__type">{info.etiqueta}</span>
                  </div>
                </li>
              );
            })
          )}
          <li className="territory-results__hint" role="presentation">
            ↑ ↓ para moverte · Enter para elegir · Esc para cerrar
          </li>
        </ul>
      )}
    </div>
  );
}

/* ==========================================================================
   Pantalla
   ========================================================================== */
export default function Territorio() {
  const { data: estadosData, cargando: c1 } = useApi('/territorio/estados');
  const { data: municipiosData, cargando: c2 } = useApi('/territorio/municipios');
  const { data: parroquiasData, cargando: c3 } = useApi('/territorio/parroquias');
  const { data: hitosData, cargando: c4 } = useApi('/hitos');

  const estados = estadosData ?? [];
  const municipios = municipiosData ?? [];
  const parroquias = parroquiasData ?? [];
  const hitos = hitosData ?? [];

  const ESTADO_POR_ID = useMemo(() => new Map(estados.map((e) => [e.id_estado, e])), [estados]);
  const MUNICIPIO_POR_CLAVE = useMemo(() => new Map(municipios.map((m) => [claveMun(m), m])), [municipios]);
  const ESTADOS_ORDENADOS = useMemo(() => [...estados].sort(porNombre('nombre_estado')), [estados]);
  const MUNICIPIOS_POR_ESTADO = useMemo(() => cuenta(municipios, (m) => m.id_estado), [municipios]);
  const PARROQUIAS_POR_MUNICIPIO = useMemo(() => cuenta(parroquias, (p) => `${p.id_estado}:${p.id_municipio}`), [parroquias]);
  const HITOS_POR_PARROQUIA = useMemo(() => cuenta(hitos, (h) => `${h.id_estado}:${h.id_municipio}:${h.id_parroquia}`), [hitos]);

  const nombreMunicipioDe = (p) => MUNICIPIO_POR_CLAVE.get(`${p.id_estado}:${p.id_municipio}`)?.nombre_municipio ?? '';
  const nombreEstadoDe = (e) => ESTADO_POR_ID.get(e)?.nombre_estado ?? '';

  const entradas = useMemo(
    () =>
      [
        ...estados.map((e) => ({
          tipo: 'estado',
          clave: `e:${e.id_estado}`,
          nombre: e.nombre_estado,
          ruta: [],
          detalle: `${MUNICIPIOS_POR_ESTADO.get(e.id_estado) || 0} municipios`,
          estado: e,
          municipio: null,
          parroquia: null,
        })),
        ...municipios.map((m) => ({
          tipo: 'municipio',
          clave: `m:${claveMun(m)}`,
          nombre: m.nombre_municipio,
          ruta: [m.nombre_estado],
          detalle: `${PARROQUIAS_POR_MUNICIPIO.get(claveMun(m)) || 0} parroquias`,
          estado: ESTADO_POR_ID.get(m.id_estado),
          municipio: m,
          parroquia: null,
        })),
        ...parroquias.map((p) => ({
          tipo: 'parroquia',
          clave: `p:${clavePar(p)}`,
          nombre: p.nombre_parroquia,
          ruta: [nombreEstadoDe(p.id_estado), nombreMunicipioDe(p)],
          detalle: `${HITOS_POR_PARROQUIA.get(clavePar(p)) || 0} hitos`,
          estado: ESTADO_POR_ID.get(p.id_estado),
          municipio: MUNICIPIO_POR_CLAVE.get(`${p.id_estado}:${p.id_municipio}`),
          parroquia: p,
        })),
      ].map((en) => ({
        ...en,
        textoNombre: norm(en.nombre),
        textoCompleto: norm(`${en.nombre} ${en.ruta.join(' ')}`),
      })),
    [estados, municipios, parroquias, ESTADO_POR_ID, MUNICIPIO_POR_CLAVE, MUNICIPIOS_POR_ESTADO, PARROQUIAS_POR_MUNICIPIO, HITOS_POR_PARROQUIA]
  );

  const [estadoSel, setEstadoSel] = useState(null);
  const [municipioSel, setMunicipioSel] = useState(null);
  const [parroquiaSel, setParroquiaSel] = useState(null);

  /* Selección jerárquica: un segundo clic sobre lo seleccionado lo quita.
     - Quitar el estado quita también municipio y parroquia.
     - Quitar el municipio quita la parroquia, pero conserva el estado.
     - Quitar la parroquia no toca lo demás. */
  const alternarEstado = (est) => {
    if (estadoSel?.id_estado === est.id_estado) {
      setEstadoSel(null);
      setMunicipioSel(null);
      setParroquiaSel(null);
      return;
    }
    setEstadoSel(est);
    setMunicipioSel(null);
    setParroquiaSel(null);
  };

  const alternarMunicipio = (mun) => {
    if (municipioSel && claveMun(municipioSel) === claveMun(mun)) {
      setMunicipioSel(null);
      setParroquiaSel(null);
      return;
    }
    // Si aún no había estado elegido, se completa solo a partir del municipio.
    setEstadoSel(ESTADO_POR_ID.get(mun.id_estado));
    setMunicipioSel(mun);
    setParroquiaSel(null);
  };

  const alternarParroquia = (par) => {
    if (parroquiaSel && clavePar(parroquiaSel) === clavePar(par)) {
      setParroquiaSel(null);
      return;
    }
    setEstadoSel(ESTADO_POR_ID.get(par.id_estado));
    setMunicipioSel(MUNICIPIO_POR_CLAVE.get(`${par.id_estado}:${par.id_municipio}`));
    setParroquiaSel(par);
  };

  const limpiarSeleccion = () => {
    setEstadoSel(null);
    setMunicipioSel(null);
    setParroquiaSel(null);
  };

  // Elegir un resultado del buscador fija toda su ruta de una vez.
  const elegirResultado = (r) => {
    setEstadoSel(r.estado);
    setMunicipioSel(r.municipio);
    setParroquiaSel(r.parroquia);
  };

  /* Columnas: sin estado elegido se ven todos los municipios; sin municipio, todas las parroquias
     del estado (o del país). Cuando la lista mezcla padres distintos, cada ítem muestra su ubicación. */
  const municipiosVisibles = useMemo(() => {
    const base = estadoSel
      ? municipios.filter((m) => m.id_estado === estadoSel.id_estado)
      : municipios;
    return [...base].sort(
      (a, b) => porNombre('nombre_municipio')(a, b) || porNombre('nombre_estado')(a, b)
    );
  }, [municipios, estadoSel]);

  const parroquiasVisibles = useMemo(() => {
    let base = parroquias;
    if (municipioSel) {
      base = base.filter(
        (p) => p.id_estado === municipioSel.id_estado && p.id_municipio === municipioSel.id_municipio
      );
    } else if (estadoSel) {
      base = base.filter((p) => p.id_estado === estadoSel.id_estado);
    }
    return [...base].sort(
      (a, b) =>
        porNombre('nombre_parroquia')(a, b) ||
        nombreMunicipioDe(a).localeCompare(nombreMunicipioDe(b), 'es')
    );
  }, [parroquias, estadoSel, municipioSel, MUNICIPIO_POR_CLAVE]);

  const contextoParroquia = (p) => {
    if (municipioSel) return null;
    return estadoSel
      ? nombreMunicipioDe(p)
      : `${nombreMunicipioDe(p)} · ${nombreEstadoDe(p.id_estado)}`;
  };

  // Hitos del nivel más profundo que haya seleccionado (parroquia > municipio > estado).
  const nivel = parroquiaSel ? 'Parroquia' : municipioSel ? 'Municipio' : estadoSel ? 'Estado' : null;
  const nombreNivel = parroquiaSel?.nombre_parroquia ?? municipioSel?.nombre_municipio ?? estadoSel?.nombre_estado;

  const hitosSeleccion = useMemo(
    () =>
      hitos.filter(
        (h) =>
          (!estadoSel || h.id_estado === estadoSel.id_estado) &&
          (!municipioSel || h.id_municipio === municipioSel.id_municipio) &&
          (!parroquiaSel || h.id_parroquia === parroquiaSel.id_parroquia)
      ),
    [hitos, estadoSel, municipioSel, parroquiaSel]
  );

  const rutaSeleccion = [estadoSel?.nombre_estado, municipioSel?.nombre_municipio, parroquiaSel?.nombre_parroquia]
    .filter(Boolean)
    .join(' › ');

  return (
    <Layout flush>
      <LoadingOverlay visible={c1 || c2 || c3 || c4} mensaje="Cargando territorio..." />
      {/* Banner de borde a borde, igual que el de Rutas */}
      <section
        className="page-banner page-banner--full"
        aria-labelledby="territorio-heading"
        style={{ '--banner-img': `url(${bannerTerritorio})` }}
      >
        <div className="page-banner__inner wrap">
          <div className="page-banner__content">
            <h1 id="territorio-heading" className="page-banner__title">
              División Territorial
            </h1>
            <p className="page-banner__sub">
              Explora la jerarquía nacional Estado — Municipio — Parroquia y consulta los hitos patrimoniales registrados en cada demarcación.
            </p>
          </div>
        </div>
      </section>

      <div className="wrap">
        {/* Búsqueda con ruta completa en cada resultado (RF-16) */}
        <div className="toolbar">
          <BuscadorTerritorial onElegir={elegirResultado} entradas={entradas} />
          <div className="toolbar__controls">
            <span className="badge badge--ok">
              {estados.length} estados · {municipios.length} municipios · {parroquias.length} parroquias
            </span>
          </div>
        </div>

        {/* Selección actual: cada ficha se puede quitar con la misma regla jerárquica */}
        <div className="territory-path" aria-live="polite">
          <span className="territory-path__label">Selección</span>
          {!estadoSel && <span className="territory-path__empty">Todo el país</span>}
          {estadoSel && (
            <button type="button" className="territory-chip" onClick={() => alternarEstado(estadoSel)} aria-label={`Quitar estado ${estadoSel.nombre_estado}`}>
              <small>Estado</small> {estadoSel.nombre_estado}
              <span className="icon" aria-hidden="true">close</span>
            </button>
          )}
          {municipioSel && (
            <>
              <span className="icon territory-path__sep" aria-hidden="true">chevron_right</span>
              <button type="button" className="territory-chip" onClick={() => alternarMunicipio(municipioSel)} aria-label={`Quitar municipio ${municipioSel.nombre_municipio}`}>
                <small>Municipio</small> {municipioSel.nombre_municipio}
                <span className="icon" aria-hidden="true">close</span>
              </button>
            </>
          )}
          {parroquiaSel && (
            <>
              <span className="icon territory-path__sep" aria-hidden="true">chevron_right</span>
              <button type="button" className="territory-chip" onClick={() => alternarParroquia(parroquiaSel)} aria-label={`Quitar parroquia ${parroquiaSel.nombre_parroquia}`}>
                <small>Parroquia</small> {parroquiaSel.nombre_parroquia}
                <span className="icon" aria-hidden="true">close</span>
              </button>
            </>
          )}
          {estadoSel && (
            <button type="button" className="territory-path__clear" onClick={limpiarSeleccion}>
              Limpiar selección
            </button>
          )}
          <span className="territory-path__hint">
            Vuelve a hacer clic sobre algo seleccionado para quitarlo: al quitar un estado también se quitan su municipio y parroquia; al quitar un municipio se quita su parroquia.
          </span>
        </div>

        {/* Grilla de 3 columnas en cascada (Mockup W09) */}
        <div className="territory-grid">
          <section className="territory-col" aria-label="Estados">
            <div className="territory-col__head">
              <h2>Estados</h2>
              <span className="badge badge--dark">{ESTADOS_ORDENADOS.length}</span>
            </div>
            <div className="territory-list">
              {ESTADOS_ORDENADOS.map((est) => {
                const activo = estadoSel?.id_estado === est.id_estado;
                return (
                  <button
                    key={est.id_estado}
                    type="button"
                    aria-pressed={activo}
                    title={activo ? 'Clic para quitar la selección' : undefined}
                    className={`territory-item${activo ? ' is-active' : ''}`}
                    onClick={() => alternarEstado(est)}
                  >
                    <span className="territory-item__main">
                      <span>{est.nombre_estado}</span>
                    </span>
                    <span className="territory-item__side">
                      <span className="territory-item__count">{MUNICIPIOS_POR_ESTADO.get(est.id_estado) || 0} mun.</span>
                      {activo && <span className="icon territory-item__close" aria-hidden="true">close</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="territory-col" aria-label="Municipios">
            <div className="territory-col__head">
              <h2>Municipios {estadoSel ? `· ${estadoSel.nombre_estado}` : ''}</h2>
              <span className="badge badge--dark">{municipiosVisibles.length}</span>
            </div>
            <div className="territory-list">
              {municipiosVisibles.map((mun) => {
                const activo = municipioSel && claveMun(municipioSel) === claveMun(mun);
                return (
                  <button
                    key={claveMun(mun)}
                    type="button"
                    aria-pressed={!!activo}
                    title={activo ? 'Clic para quitar la selección' : undefined}
                    className={`territory-item${activo ? ' is-active' : ''}`}
                    onClick={() => alternarMunicipio(mun)}
                  >
                    <span className="territory-item__main">
                      <span>{mun.nombre_municipio}</span>
                      {!estadoSel && <span className="territory-item__ctx">{mun.nombre_estado}</span>}
                    </span>
                    <span className="territory-item__side">
                      <span className="territory-item__count">{PARROQUIAS_POR_MUNICIPIO.get(claveMun(mun)) || 0} parr.</span>
                      {activo && <span className="icon territory-item__close" aria-hidden="true">close</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="territory-col" aria-label="Parroquias">
            <div className="territory-col__head">
              <h2>Parroquias {municipioSel ? `· ${municipioSel.nombre_municipio}` : ''}</h2>
              <span className="badge badge--dark">{parroquiasVisibles.length}</span>
            </div>
            <div className="territory-list">
              {parroquiasVisibles.map((par) => {
                const activo = parroquiaSel && clavePar(parroquiaSel) === clavePar(par);
                const ctx = contextoParroquia(par);
                return (
                  <button
                    key={clavePar(par)}
                    type="button"
                    aria-pressed={!!activo}
                    title={activo ? 'Clic para quitar la selección' : undefined}
                    className={`territory-item${activo ? ' is-active' : ''}`}
                    onClick={() => alternarParroquia(par)}
                  >
                    <span className="territory-item__main">
                      <span>{par.nombre_parroquia}</span>
                      {ctx && <span className="territory-item__ctx">{ctx}</span>}
                    </span>
                    <span className="territory-item__side">
                      <span className="territory-item__count">
                        {HITOS_POR_PARROQUIA.get(clavePar(par)) || 0} hitos
                      </span>
                      {activo && <span className="icon territory-item__close" aria-hidden="true">close</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Detalle del nivel seleccionado */}
        {nivel ? (
          <section className="detail-panel" aria-labelledby="territorio-detalle">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
              <div>
                <h2 id="territorio-detalle" style={{ fontSize: '1.4rem' }}>
                  {nivel} {nombreNivel}
                </h2>
                <p style={{ margin: '0.25rem 0 0', opacity: 0.75 }}>
                  {rutaSeleccion} · {hitosSeleccion.length} {hitosSeleccion.length === 1 ? 'hito' : 'hitos'}
                </p>
              </div>
              <Link to="/hitos" className="btn">
                <span className="icon">location_on</span> Ir al catálogo de hitos
              </Link>
            </div>

            {hitosSeleccion.length === 0 ? (
              <p style={{ margin: 0, opacity: 0.75 }}>
                No hay hitos registrados en {nivel === 'Parroquia' ? 'esta parroquia' : nivel === 'Municipio' ? 'este municipio' : 'este estado'} todavía.
              </p>
            ) : (
              <div className="cards-grid">
                {hitosSeleccion.map((h) => (
                  <article key={`${h.id_estado}-${h.id_municipio}-${h.id_parroquia}-${h.id_hito}`} className="media-card">
                    <div className="media-card__img-wrap">
                      <img src={h.imagen_url || h.imagen} alt={h.nombre_hito} className="media-card__img" loading="lazy" />
                      <span className="badge badge--ok media-card__badge">{h.estado_operativo_hito}</span>
                    </div>
                    <div className="media-card__body">
                      <h3 className="media-card__title">{h.nombre_hito}</h3>
                      {nivel !== 'Parroquia' && (
                        <p className="territory-card__where">
                          <span className="icon" aria-hidden="true">location_on</span>
                          {[h.nombre_parroquia, nivel === 'Estado' ? h.nombre_municipio : null].filter(Boolean).join(' · ')}
                        </p>
                      )}
                      <p style={{ margin: 0, fontSize: '0.9rem', opacity: 0.8 }}>{h.descripcion}</p>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        ) : (
          <section className="detail-panel territory-empty" aria-label="Sin selección">
            <span className="icon" aria-hidden="true">travel_explore</span>
            <p>
              Elige un estado, un municipio o una parroquia, o usa el buscador, para ver los hitos de esa demarcación.
            </p>
          </section>
        )}
      </div>
    </Layout>
  );
}
