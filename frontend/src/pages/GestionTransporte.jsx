// Gestión (CRUD) de vías: crear, editar, cambiar transitabilidad y borrar (RF-28 a RF-32) | Autor: Lilian
// Las paradas y los comercios se gestionan con el mismo patrón (formulario + tabla + api).
import { useState } from 'react';
import Layout from '../components/layout/Layout';
import DataTable from '../components/common/DataTable';
import { ProtectedRoute, StatusFeedback } from '../components/auth/ProtectedRoute';
import { CampoTexto, CampoSelect, CampoCasillas, ErroresFormulario } from '../components/form/Campos';
import { useApi } from '../hooks/useApi';
import { dominios, viasApi } from '../api/transporte';
import { useAuth } from '../context/AuthContext';
import '../styles/views.css';

const VIA_VACIA = {
  nombre_via: '', tipo_de_infraestructura: '', condiciones_de_terreno: '', tridimensionalidad: '',
  estado_transitabilidad: 'abierta', modos_de_recorrido: [],
};

function FormularioVia({ inicial, onGuardado, onCancelar }) {
  const [f, setF] = useState(inicial ?? VIA_VACIA);
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const cambiar = (name, valor) => setF((x) => ({ ...x, [name]: valor }));
  const esEdicion = Boolean(inicial?.id_via);

  const enviar = async (e) => {
    e.preventDefault();
    // Validación rápida en el navegador; la definitiva la hace el backend
    if (f.modos_de_recorrido.length === 0) {
      setError({ message: 'Revisa los datos de la vía.', detalles: ['Elige al menos un modo de recorrido.'] });
      return;
    }
    setGuardando(true);
    setError(null);
    try {
      const datos = {
        nombre_via: f.nombre_via, tipo_de_infraestructura: f.tipo_de_infraestructura,
        condiciones_de_terreno: f.condiciones_de_terreno, tridimensionalidad: f.tridimensionalidad,
        estado_transitabilidad: f.estado_transitabilidad, modos_de_recorrido: f.modos_de_recorrido,
      };
      const guardada = esEdicion ? await viasApi.actualizar(inicial.id_via, datos) : await viasApi.crear(datos);
      onGuardado(guardada);
    } catch (err) {
      setError(err); // err.message y err.detalles vienen del formato JSON común
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form className="filter-panel" onSubmit={enviar} noValidate style={{ marginBottom: '1.5rem' }}>
      <h2 style={{ fontSize: '1.2rem', marginBottom: '1rem' }}>{esEdicion ? `Editar: ${inicial.nombre_via}` : 'Nueva vía'}</h2>
      <ErroresFormulario error={error} />
      <div className="form-grid">
        <CampoTexto label="Nombre de la vía" name="nombre_via" value={f.nombre_via} onChange={cambiar} required maxLength={100} />
        <CampoSelect label="Tipo de infraestructura" name="tipo_de_infraestructura" value={f.tipo_de_infraestructura}
          onChange={cambiar} opciones={dominios.tipos} required />
        <CampoTexto label="Condiciones de terreno" name="condiciones_de_terreno" value={f.condiciones_de_terreno}
          onChange={cambiar} required maxLength={150} ayuda="Ej.: asfalto, pendiente leve" />
        <CampoTexto label="Tridimensionalidad" name="tridimensionalidad" value={f.tridimensionalidad}
          onChange={cambiar} required maxLength={100} ayuda="Ej.: plano, desnivel, escalinatas" />
        <CampoSelect label="Estado de transitabilidad" name="estado_transitabilidad" value={f.estado_transitabilidad}
          onChange={cambiar} opciones={dominios.transitabilidad} required />
      </div>
      <CampoCasillas label="Modos de recorrido permitidos" name="modos_de_recorrido" value={f.modos_de_recorrido}
        onChange={cambiar} opciones={dominios.modos} required ayuda="Elige al menos uno" />
      <div style={{ display: 'flex', gap: '.6rem' }}>
        <button type="submit" className="btn btn--forest" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</button>
        <button type="button" className="btn btn--outline" onClick={onCancelar}>Cancelar</button>
      </div>
    </form>
  );
}

function GestionVias() {
  const { data, cargando, error, recargar } = useApi('/vias');
  const [editando, setEditando] = useState(null); // null = cerrado, {} = nueva, {via} = edición
  // La institución solo cambia la transitabilidad; crear, editar y eliminar vías es del administrador.
  const { user } = useAuth();
  const esAdmin = user?.rol === 'administrador';
  const [aviso, setAviso] = useState(null);

  const ejecutar = async (accion, exito) => {
    setAviso(null);
    try {
      await accion();
      setAviso({ type: 'success', title: exito });
      recargar();
    } catch (err) {
      // Ej.: 409 al cerrar una vía con trasbordos, o 409 al borrar una vía con incidencias
      setAviso({ type: 'error', title: err.message });
    }
  };

  return (
    <>
      {aviso && <StatusFeedback {...aviso} />}
      {editando ? (
        <FormularioVia
          inicial={editando.id_via ? editando : null}
          onGuardado={(v) => { setEditando(null); setAviso({ type: 'success', title: `Vía «${v.nombre_via}» guardada.` }); recargar(); }}
          onCancelar={() => setEditando(null)}
        />
      ) : esAdmin && (
        <button type="button" className="btn btn--forest" style={{ marginBottom: '1rem' }} onClick={() => setEditando({})}>
          <span className="icon">add</span>Nueva vía
        </button>
      )}

      {cargando && <StatusFeedback type="loading" title="Cargando vías…" />}
      {error && <StatusFeedback type="error" title={error.message} onRetry={recargar} />}
      {data && (
        <DataTable
          rows={data}
          rowKey="id_via"
          ariaLabel="Gestión de vías"
          columns={[
            { key: 'nombre_via', label: 'Vía' },
            { key: 'tipo_de_infraestructura', label: 'Tipo' },
            { key: 'estado_transitabilidad', label: 'Transitabilidad', sortable: false, render: (v) => (
              <select className="select-pill" value={v.estado_transitabilidad} aria-label={`Transitabilidad de ${v.nombre_via}`}
                onChange={(e) => ejecutar(() => viasApi.cambiarTransitabilidad(v.id_via, e.target.value), 'Transitabilidad actualizada.')}>
                {dominios.transitabilidad.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            ) },
            esAdmin && { key: 'acciones', label: 'Acciones', sortable: false, searchable: false, render: (v) => (
              <div style={{ display: 'flex', gap: '.4rem' }}>
                <button type="button" className="btn btn--outline btn--sm" onClick={() => setEditando(v)}>Editar</button>
                <button type="button" className="btn btn--outline btn--sm"
                  onClick={() => window.confirm(`¿Eliminar «${v.nombre_via}»?`) && ejecutar(() => viasApi.eliminar(v.id_via), 'Vía eliminada.')}>
                  Eliminar
                </button>
              </div>
            ) },
          ].filter(Boolean)}
        />
      )}
    </>
  );
}

export default function GestionTransporte() {
  return (
    <Layout>
      <ProtectedRoute allowedRoles={['administrador', 'institucion']}>
        <div className="wrap" style={{ paddingBlock: '2rem' }}>
          <h1 className="page-banner__title" style={{ marginBottom: '1rem' }}>Gestión de vías</h1>
          <GestionVias />
        </div>
      </ProtectedRoute>
    </Layout>
  );
}