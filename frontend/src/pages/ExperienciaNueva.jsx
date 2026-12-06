// Formulario para crear una experiencia promocional (RF-57) | Autor: Lilian
// Al elegir la ruta, solo se ofrecen sus hitos (RX3) y los guías que la encabezan (RX4).
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/layout/Layout';
import { ProtectedRoute } from '../components/auth/ProtectedRoute';
import { CampoTexto, CampoArea, CampoSelect, CampoCasillas, ErroresFormulario } from '../components/form/Campos';
import { useApi } from '../hooks/useApi';
import { qs } from '../api/client';
import { experienciasApi } from '../api/transporte';
import { useAuth } from '../context/AuthContext';
import '../styles/views.css';

const VACIA = {
  titulo_exper_promo: '', fecha_activacion: '', fecha_vencimiento: '', descripcion_exper_promo: '',
  precio: '', cupo_maximo: '', porcentaje_descuento: 0, codigo_promocional: '',
  rif_comercio_aliado: '', ruta: '', id_guia: '', hitos: [],
};

export default function ExperienciaNueva() {
  const navegar = useNavigate();
  const { user } = useAuth();
  // Un comercio aliado solo publica experiencias de su propio comercio: se elige solo.
  const esComercio = user?.rol === 'comercio_aliado';
  const [f, setF] = useState(() => ({ ...VACIA, rif_comercio_aliado: esComercio ? user.rif_comercio_aliado : '' }));
  const [error, setError] = useState(null);
  const cambiar = (name, valor) => setF((x) => ({
    ...x, [name]: valor,
    ...(name === 'ruta' && { id_guia: '', hitos: [] }), // al cambiar de ruta se reinician guía e hitos
  }));

  const [id_estado, id_municipio, id_ruta] = f.ruta ? f.ruta.split('-').map(Number) : [];
  const generales = useApi('/experiencias/opciones');
  const deRuta = useApi(f.ruta ? `/experiencias/opciones${qs({ id_estado, id_municipio, id_ruta })}` : null);

  const rutas = (generales.data?.rutas ?? []).map((r) => ({
    value: `${r.id_estado}-${r.id_municipio}-${r.id_ruta}`, label: `${r.nombre_ruta} (${r.nombre_estado})`,
  }));
  const comercios = (generales.data?.comercios ?? []).map((c) => ({ value: c.rif_comercio_aliado, label: c.razon_social }));
  const guias = (deRuta.data?.guias ?? []).map((g) => ({ value: String(g.id_guia), label: `${g.acreditacion} (${g.nro_rtn})` }));
  const hitosRuta = deRuta.data?.hitos ?? [];
  const claveHito = (h) => `${h.id_estado}-${h.id_municipio}-${h.id_parroquia}-${h.id_hito}`;

  const enviar = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      const nueva = await experienciasApi.crear({
        titulo_exper_promo: f.titulo_exper_promo,
        fecha_activacion: f.fecha_activacion,
        fecha_vencimiento: f.fecha_vencimiento,
        descripcion_exper_promo: f.descripcion_exper_promo,
        precio: f.precio,
        cupo_maximo: f.cupo_maximo,
        porcentaje_descuento: f.porcentaje_descuento,
        codigo_promocional: f.codigo_promocional || null,
        rif_comercio_aliado: f.rif_comercio_aliado,
        id_guia: Number(f.id_guia),
        id_estado, id_municipio, id_ruta,
        hitos: hitosRuta.filter((h) => f.hitos.includes(claveHito(h))),
      });
      navegar('/experiencias', { state: { creada: nueva.titulo_exper_promo } });
    } catch (err) {
      setError(err);
    }
  };

  return (
    <Layout>
      <ProtectedRoute allowedRoles={['comercio_aliado', 'guia', 'administrador']}>
        <div className="wrap" style={{ paddingBlock: '2rem', maxWidth: 900 }}>
          <h1 className="page-banner__title" style={{ marginBottom: '1rem' }}>Nueva experiencia promocional</h1>
          <form className="filter-panel" onSubmit={enviar} noValidate>
            <ErroresFormulario error={error} />
            <CampoTexto label="Título" name="titulo_exper_promo" value={f.titulo_exper_promo} onChange={cambiar} required maxLength={150} />
            <CampoArea label="Descripción" name="descripcion_exper_promo" value={f.descripcion_exper_promo} onChange={cambiar} required maxLength={500} />
            <div className="form-grid">
              <CampoTexto type="date" label="Fecha de activación" name="fecha_activacion" value={f.fecha_activacion} onChange={cambiar} required />
              <CampoTexto type="date" label="Fecha de vencimiento" name="fecha_vencimiento" value={f.fecha_vencimiento} onChange={cambiar} required
                ayuda="Debe ser posterior a la fecha de activación" />
              <CampoTexto type="number" label="Precio" name="precio" value={f.precio} onChange={cambiar} required min={0} step="0.01" />
              <CampoTexto type="number" label="Cupo máximo" name="cupo_maximo" value={f.cupo_maximo} onChange={cambiar} required min={1} />
              <CampoTexto type="number" label="Descuento (%)" name="porcentaje_descuento" value={f.porcentaje_descuento} onChange={cambiar} min={0} max={100} />
              <CampoTexto label="Código promocional" name="codigo_promocional" value={f.codigo_promocional} onChange={cambiar}
                maxLength={30} ayuda="Opcional; si se usa, no puede repetirse" />
              <CampoSelect label="Comercio que la promueve" name="rif_comercio_aliado" value={f.rif_comercio_aliado}
                onChange={cambiar} opciones={comercios} required disabled={esComercio} />
              <CampoSelect label="Ruta" name="ruta" value={f.ruta} onChange={cambiar} opciones={rutas} required />
              <CampoSelect label="Guía que la dirige" name="id_guia" value={f.id_guia} onChange={cambiar} opciones={guias}
                required disabled={!f.ruta} vacio={f.ruta ? 'Selecciona…' : 'Primero elige la ruta'}
                ayuda="Solo guías que encabezan la ruta" />
            </div>
            {f.ruta && (
              <CampoCasillas label="Hitos que incluye" name="hitos" value={f.hitos} onChange={cambiar} required
                opciones={hitosRuta.map((h) => ({ value: claveHito(h), label: `${h.orden_recorrido}. ${h.nombre_hito}` }))}
                ayuda="Solo hitos de la ruta elegida" />
            )}
            <button type="submit" className="btn btn--forest">Guardar experiencia</button>
          </form>
        </div>
      </ProtectedRoute>
    </Layout>
  );
}