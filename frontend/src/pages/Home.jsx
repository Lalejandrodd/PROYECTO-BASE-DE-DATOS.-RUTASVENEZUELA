import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Layout from '../components/layout/Layout';
import { useApi } from '../hooks/useApi';
import logo from '../assets/rv-logo-beige.svg';
import bgTrinidad from '../assets/bg-hacienda-la-trinidad.jpg';
import bgGuacamayas from '../assets/bg-guacamayas.jpg';
import bgMapa from '../assets/bg-mapa.jpg';
import './Home.css';

const HERO_SLIDES = [
  { src: bgTrinidad, alt: 'Hacienda La Trinidad, Venezuela' },
  { src: bgGuacamayas, alt: 'Guacamayas sobre Caracas, Venezuela' },
  { src: bgMapa, alt: 'Mapa patrimonial de Venezuela' },
];

const RUTAS_DESTACADAS_FALLBACK = [
  {
    id: 1,
    nombre: 'Ruta del Cacao',
    ubicacion: 'Santiago Mariño, Aragua',
    duracion: '240 min',
    dificultad: 'Media',
    hitos: 3,
    calificacion: 4.8,
    descripcion: 'Recorrido patrimonial por las haciendas cacaoteras históricas y sus tradiciones artesanales.',
  },
  {
    id: 2,
    nombre: 'Coro Colonial',
    ubicacion: 'Miranda, Falcón',
    duracion: '120 min',
    dificultad: 'Baja',
    hitos: 6,
    calificacion: 4.8,
    descripcion: 'Paseo por las calles empedradas, iglesias coloniales y arquitectura de barro patrimonio de la humanidad.',
  },
  {
    id: 3,
    nombre: 'Caracas de Bolívar',
    ubicacion: 'Libertador, Distrito Capital',
    duracion: '150 min',
    dificultad: 'Baja',
    hitos: 5,
    calificacion: 4.7,
    descripcion: 'Itinerario por el casco histórico de la capital reviviendo los hitos de la gesta independentista.',
  },
];

export default function Home() {
  const [q, setQ] = useState('');
  const [slide, setSlide] = useState(0);
  const navigate = useNavigate();
  const { data: rutasApi } = useApi('/rutas');

  const rutasDestacadas = useMemo(() => {
    if (!Array.isArray(rutasApi) || rutasApi.length === 0) {
      return RUTAS_DESTACADAS_FALLBACK;
    }
    return [...rutasApi]
      .sort(
        (a, b) =>
          Number(b.calificacion ?? 0) - Number(a.calificacion ?? 0) ||
          (b.hitos?.length ?? 0) - (a.hitos?.length ?? 0)
      )
      .slice(0, 3)
      .map((r) => {
        const dif = r.nivel_dificultad
          ? r.nivel_dificultad.charAt(0).toUpperCase() + r.nivel_dificultad.slice(1)
          : 'Media';
        const hitosArr = Array.isArray(r.hitos) ? r.hitos : [];
        const resumenHitos = hitosArr.length
          ? `Incluye ${hitosArr.slice(0, 3).map((h) => h.nombre_hito).join(', ')}${hitosArr.length > 3 ? '…' : ''}.`
          : `Ruta ${r.tipo?.toLowerCase() ?? 'turística'} en ${r.nombre_estado}.`;
        return {
          id: `${r.id_estado}-${r.id_municipio}-${r.id_ruta}`,
          nombre: r.nombre_ruta,
          ubicacion: `${r.nombre_municipio}, ${r.nombre_estado}`,
          duracion: `${r.duracion_estimada} min`,
          dificultad: dif,
          hitos: hitosArr.length,
          calificacion: r.calificacion ?? '—',
          descripcion: r.objetivo || resumenHitos,
          to: `/rutas?ruta=${r.id_estado}-${r.id_municipio}-${r.id_ruta}`,
        };
      });
  }, [rutasApi]);

  useEffect(() => {
    const timer = setInterval(() => {
      setSlide((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const buscar = (e) => {
    e.preventDefault();
    if (q.trim()) {
      navigate(`/rutas?q=${encodeURIComponent(q.trim())}`);
    }
  };

  return (
    <Layout flush>
      {/* Sección Hero con slider suave cada 5 s, overlay ink y logo grande */}
      <section className="hero" aria-labelledby="hero-titulo">
        <div className="hero__slides" aria-hidden="true">
          {HERO_SLIDES.map((s, idx) => (
            <img
              key={s.alt}
              src={s.src}
              alt=""
              className={`hero__slide${idx === slide ? ' is-active' : ''}`}
            />
          ))}
        </div>

        <div className="hero__content">
          <h1 id="hero-titulo">
            <img src={logo} alt="RutasVenezuela" className="hero__logo" />
          </h1>
          <p className="hero__subtitle">
            Explora Venezuela, sus rutas, historia y paisajes
          </p>

          {/* Barra de búsqueda con efecto Liquid Glass reservado */}
          <form className="search glass" role="search" onSubmit={buscar}>
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="¿Qué ruta quieres conocer?"
              aria-label="Buscar rutas, hitos o experiencias"
            />
            <button type="submit" aria-label="Buscar">
              <span className="icon">search</span>
            </button>
          </form>
        </div>

        <div className="hero__dots" role="tablist" aria-label="Imágenes destacadas">
          {HERO_SLIDES.map((s, idx) => (
            <button
              key={s.alt}
              type="button"
              role="tab"
              aria-selected={idx === slide}
              aria-label={`Ver imagen ${idx + 1}: ${s.alt}`}
              className={`hero__dot${idx === slide ? ' is-active' : ''}`}
              onClick={() => setSlide(idx)}
            />
          ))}
        </div>
      </section>

      {/* Sección de Rutas Destacadas sobre el fondo arena */}
      <section className="wrap featured" aria-labelledby="destacadas">
        <div className="featured__head">
          <div>
            <h2 id="destacadas" className="featured__title">RUTAS DESTACADAS</h2>
            <p className="featured__sub">Descubre los recorridos mejor valorados por visitantes y guías</p>
          </div>
          <Link to="/rutas" className="featured__more">
            Ver todas <span className="icon">arrow_forward</span>
          </Link>
        </div>

        <div className="featured__grid">
          {rutasDestacadas.map((ruta) => (
            <article
              key={ruta.id}
              className="route-card"
              onClick={() => navigate(ruta.to ?? `/rutas?q=${encodeURIComponent(ruta.nombre)}`)}
              style={{ cursor: 'pointer' }}
            >
              <div className="route-card__header">
                <span className="route-card__tag">{ruta.dificultad}</span>
                <span className="route-card__rating">
                  <span className="icon">star</span> {ruta.calificacion}
                </span>
              </div>
              <div className="route-card__body">
                <h3 className="route-card__title">{ruta.nombre}</h3>
                <p className="route-card__location">
                  <span className="icon">location_on</span> {ruta.ubicacion}
                </p>
                <p className="route-card__desc">{ruta.descripcion}</p>
              </div>
              <div className="route-card__footer">
                <span className="route-card__meta">
                  <span className="icon">schedule</span> {ruta.duracion}
                </span>
                <span className="route-card__meta">
                  <span className="icon">place</span> {ruta.hitos} hitos
                </span>
              </div>
            </article>
          ))}
        </div>
      </section>
    </Layout>
  );
}
