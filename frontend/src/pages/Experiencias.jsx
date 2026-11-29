// Pantalla Experiencias: catálogo de experiencias promocionales y comercios (RF-58, RV-07) | Autor: Lilian
import { useState } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../components/layout/Layout';
import { StatusFeedback } from '../components/auth/ProtectedRoute';
import { useApi } from '../hooks/useApi';
import { qs } from '../api/client';
import '../styles/views.css';
import banner from '../assets/bg-playa.jpg';
import foto1 from '../assets/bg-casco-historico.jpg';
import foto2 from '../assets/bg-hacienda-la-trinidad.jpg';
import foto3 from '../assets/bg-camineria.jpg';
import foto4 from '../assets/bg-casco-historico-hatillo.jpg';

// La tabla no guarda imagen: se alterna una foto decorativa por experiencia.
const FOTOS = [foto1, foto2, foto3, foto4];
const ESTADOS = [
  { value: 'vigente', label: 'Vigentes' },
  { value: 'por activar', label: 'Por activar' },
  { value: 'vencida', label: 'Vencidas' },
  { value: '', label: 'Todas' },
];

export default function Experiencias() {
  const [estado, setEstado] = useState('vigente');
  const { data, cargando, error, recargar } = useApi(`/experiencias${qs({ estado })}`);

  return (
    <Layout flush>
      <section className="page-banner page-banner--full" style={{ '--banner-img': `url(${banner})` }}>
        <div className="page-banner__inner wrap">
          <div className="page-banner__content">
            <h1 className="page-banner__title">Experiencias</h1>
            <p className="page-banner__sub">Vive Venezuela de una forma diferente: paquetes de comercios aliados y guías locales.</p>
          </div>
        </div>
      </section>

      <div className="wrap" style={{ paddingBlock: '2rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.25rem' }}>
          <div className="tabs-bar" role="tablist" aria-label="Estado de la promoción">
            {ESTADOS.map((e) => (
              <button key={e.label} type="button" role="tab" aria-selected={estado === e.value}
                className={`tab-btn${estado === e.value ? ' is-active' : ''}`} onClick={() => setEstado(e.value)}>
                {e.label}
              </button>
            ))}
          </div>
          <Link to="/experiencias/nueva" className="btn btn--outline btn--sm"><span className="icon">add</span>Nueva experiencia</Link>
        </div>

        {cargando && <StatusFeedback type="loading" title="Cargando experiencias…" />}
        {error && <StatusFeedback type="error" title="No se pudieron cargar" message={error.message} onRetry={recargar} />}
        {data?.length === 0 && <StatusFeedback type="empty" title="No hay experiencias en este estado." />}

        <div className="cards-grid">
          {data?.map((x, i) => (
            <article key={x.id_exper_promo} className="media-card">
              <div className="media-card__img-wrap">
                <img src={FOTOS[i % FOTOS.length]} alt="" className="media-card__img" />
                <span className="badge badge--dark media-card__badge">{x.estado_promo} · {x.nombre_estado}</span>
              </div>
              <div className="media-card__body">
                <h2 className="media-card__title">{x.titulo_exper_promo}</h2>
                <div className="media-card__meta">
                  <span><span className="icon">storefront</span>{x.razon_social}</span>
                  <span><span className="icon">route</span>{x.nombre_ruta}</span>
                </div>
                <p>{x.descripcion_exper_promo}</p>
                <p style={{ fontSize: '.9rem' }}>
                  Hitos: {x.hitos.map((h) => h.nombre_hito).join(', ')}<br />
                  Guía: {x.guia_acreditacion} ({x.nro_rtn})
                </p>
                <div className="media-card__footer" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '.5rem', flexWrap: 'wrap' }}>
                  <div>
                    {x.porcentaje_descuento > 0 && <s style={{ opacity: 0.6, marginRight: 6 }}>{x.precio.toFixed(2)}</s>}
                    <strong style={{ fontSize: '1.2rem' }}>{x.precio_final.toFixed(2)}</strong>
                    {x.porcentaje_descuento > 0 && <span className="badge badge--warn" style={{ marginLeft: 6 }}>-{x.porcentaje_descuento}%</span>}
                  </div>
                  <small>
                    {x.cupo_disponible} de {x.cupo_maximo} cupos
                    {x.estado_promo === 'vigente' && ` · vence en ${x.dias_para_vencer} días`}
                    {x.codigo_promocional && <> · código <code>{x.codigo_promocional}</code></>}
                  </small>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </Layout>
  );
}