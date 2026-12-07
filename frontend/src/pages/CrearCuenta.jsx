// Vista de Registro / Crear Cuenta por Actor (W02, W03, W04 y W07 - RF-01 a RF-04) | Autor: Andrés Gil (Equipo 9)
// Incluye la pantalla de selección de actor del mockup ("Crear cuenta: Soy un visitante / guía / comercio / institución")
// y los formularios completos con todas las columnas y restricciones de R27, R28-R30, R23 y R31.

import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import Layout from '../components/layout/Layout';
import { authApi } from '../api/andresApi';
import { useAuth } from '../context/AuthContext';
import { StatusFeedback } from '../components/auth/ProtectedRoute';
import '../styles/auth.css';

const ACTORES_REGISTRO = [
  {
    id: 'visitante',
    title: 'Soy un visitante',
    desc: 'Turistas nacionales e internacionales (Cédula o Pasaporte · R27)',
    icon: 'person',
    rf: 'RF-01',
  },
  {
    id: 'guia',
    title: 'Soy un guía turístico',
    desc: 'Guías acreditados y baquianos comunitarios (RTN + Licencia · R28)',
    icon: 'hiking',
    rf: 'RF-02',
  },
  {
    id: 'comercio_aliado',
    title: 'Soy un comercio',
    desc: 'Restaurantes, posadas, artesanías y aliados en ruta (RIF · R23)',
    icon: 'storefront',
    rf: 'RF-03',
  },
  {
    id: 'institucion',
    title: 'Soy una institución',
    desc: 'Entes públicos patrimoniales y alcaldías (RIF Institucional · R31)',
    icon: 'account_balance',
    rf: 'RF-04',
  },
];

const GRUPOS_SANGUINEOS = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];
const ESPECIALIDADES_SUGERIDAS = [
  'historia colonial',
  'patrimonio urbano',
  'gastronomía',
  'montañismo',
  'flora andina',
  'arquitectura colonial',
  'cacao',
];
const IDIOMAS_SUGERIDOS = ['español', 'inglés', 'francés', 'portugués', 'alemán', 'italiano'];

export default function CrearCuenta() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialRol = searchParams.get('rol') || null;
  const { user, token, isAuthenticated, login } = useAuth();

  // Si es null muestra la pantalla "Crear cuenta — Únete a RutasVenezuela" con los 4 botones del mockup
  const [actorActivo, setActorActivo] = useState(initialRol);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // R27 VISITANTE (RF-01)
  const [visitanteForm, setVisitanteForm] = useState({
    tipo_doc_visitante: 'cédula',
    nro_doc_visitante: '',
    nombres_visitante: '',
    apellidos_visitante: '',
    pais_de_origen: 'Venezuela',
    idioma_nativo: 'español',
    grupo_sanguineo: 'O+',
    telefono_visitante: '+58-412-',
    accesibilidad_visitante: 'ninguna',
    password: '',
    confirmPassword: '',
  });

  // R28-R30 GUIA (RF-02)
  const [guiaForm, setGuiaForm] = useState({
    nro_rtn: '',
    licencia: '',
    acreditacion: '',
    anos_de_trayectoria: 0,
    tarifa_horaria: '15.00',
    zona: 'Distrito Capital',
    especialidades: ['historia colonial'],
    idiomas: ['español'],
    nuevaEspecialidad: '',
    nuevoIdioma: '',
    password: '',
    confirmPassword: '',
  });

  // R23 COMERCIO_ALIADO (RF-03)
  const [comercioForm, setComercioForm] = useState({
    rif_comercio_aliado: '',
    razon_social: '',
    categoria_comercio_aliado: 'restaurante',
    aforo: 30,
    nro_permiso_sanitario: '',
    hora_apertura_comercio_aliado: '08:00',
    hora_cierre_comercio_aliado: '18:00',
    cuenta_bancaria: '',
    password: '',
    confirmPassword: '',
  });

  // R31 INSTITUCION (RF-04)
  const [institucionForm, setInstitucionForm] = useState({
    rif_institucion: '',
    denominacion_oficial: '',
    nivel_de_competencia: 'nacional',
    funcionario_designado: '',
    decreto_de_adscripcion: '',
    password: '',
  });

  const toggleItemEnLista = (lista, item) =>
    lista.includes(item) ? lista.filter((x) => x !== item) : [...lista, item];

  const handleSubmitVisitante = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (
      visitanteForm.tipo_doc_visitante === 'cédula' &&
      !/^[0-9]*[1-9][0-9]*$/.test(visitanteForm.nro_doc_visitante.trim())
    ) {
      setErrorMsg(
        'Restricción RU7: Una cédula de identidad solo puede contener dígitos y su valor debe ser mayor que cero.'
      );
      return;
    }
    if (
      !visitanteForm.nombres_visitante.trim() ||
      !visitanteForm.apellidos_visitante.trim()
    ) {
      setErrorMsg('Los nombres y apellidos del visitante son obligatorios.');
      return;
    }
    if (visitanteForm.password.length < 6) {
      setErrorMsg('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (visitanteForm.password !== visitanteForm.confirmPassword) {
      setErrorMsg('Las contraseñas no coinciden.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.register({
        rol: 'visitante',
        tipo_doc_visitante: visitanteForm.tipo_doc_visitante,
        nro_doc_visitante: visitanteForm.nro_doc_visitante.trim(),
        nombres_visitante: visitanteForm.nombres_visitante.trim(),
        apellidos_visitante: visitanteForm.apellidos_visitante.trim(),
        pais_de_origen: visitanteForm.pais_de_origen.trim(),
        idioma_nativo: visitanteForm.idioma_nativo.trim(),
        grupo_sanguineo: visitanteForm.grupo_sanguineo,
        accesibilidad_visitante: visitanteForm.accesibilidad_visitante.trim() || 'ninguna',
        telefono_visitante: visitanteForm.telefono_visitante.trim(),
        password: visitanteForm.password,
      });

      if (res.token && res.user) {
        login(res.user, res.token);
        navigate('/panel', { replace: true });
        return;
      }

      setSuccessMsg(
        'Cuenta de visitante registrada y activada en PostgreSQL (RF-01 · Tabla R27 VISITANTE).'
      );
    } catch (err) {
      setErrorMsg(err.message || 'No se pudo registrar el visitante.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitGuia = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!guiaForm.nro_rtn.trim() || !guiaForm.licencia.trim()) {
      setErrorMsg('El par (Número RTN, Código de licencia) es obligatorio (R28).');
      return;
    }
    if (Number(guiaForm.anos_de_trayectoria) < 0) {
      setErrorMsg('Restricción RD11: Los años de trayectoria deben ser >= 0.');
      return;
    }
    if (Number(guiaForm.tarifa_horaria) <= 0) {
      setErrorMsg('Restricción RD11: La tarifa horaria debe ser mayor que 0.');
      return;
    }
    if (guiaForm.especialidades.length === 0 || guiaForm.idiomas.length === 0) {
      setErrorMsg('Selecciona al menos una especialidad (R29) y un idioma (R30).');
      return;
    }
    if (guiaForm.password.length < 6 || guiaForm.password !== guiaForm.confirmPassword) {
      setErrorMsg('Verifica que las contraseñas coincidan y tengan al menos 6 caracteres.');
      return;
    }

    setSubmitting(true);
    try {
      await authApi.register({
        rol: 'guia',
        nro_rtn: guiaForm.nro_rtn.trim(),
        licencia: guiaForm.licencia.trim(),
        acreditacion: guiaForm.acreditacion.trim(),
        zona: guiaForm.zona.trim(),
        anos_de_trayectoria: Number(guiaForm.anos_de_trayectoria),
        tarifa_horaria: Number(guiaForm.tarifa_horaria),
        especialidades: guiaForm.especialidades,
        idiomas: guiaForm.idiomas,
        password: guiaForm.password,
      });
      setSuccessMsg(
        `Solicitud de registro de guía (${guiaForm.nro_rtn} · ${guiaForm.licencia}) guardada en PostgreSQL (RF-02). La cuenta queda en estado «Pendiente» hasta aprobación del Administrador.`
      );
    } catch (err) {
      setErrorMsg(err.message || 'No se pudo registrar la solicitud de guía.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitComercio = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!comercioForm.rif_comercio_aliado.trim() || !comercioForm.razon_social.trim()) {
      setErrorMsg('El RIF y la razón social (única por RU1) son obligatorios.');
      return;
    }
    if (Number(comercioForm.aforo) <= 0) {
      setErrorMsg('Restricción RD11: El aforo de personas debe ser mayor que 0.');
      return;
    }
    if (
      comercioForm.hora_apertura_comercio_aliado >=
      comercioForm.hora_cierre_comercio_aliado
    ) {
      setErrorMsg(
        'Restricción RD12: La hora de apertura debe ser estrictamente anterior a la hora de cierre.'
      );
      return;
    }
    if (
      comercioForm.password.length < 6 ||
      comercioForm.password !== comercioForm.confirmPassword
    ) {
      setErrorMsg('Verifica que las contraseñas coincidan y tengan al menos 6 caracteres.');
      return;
    }

    setSubmitting(true);
    try {
      await authApi.register({
        rol: 'comercio_aliado',
        rif_comercio_aliado: comercioForm.rif_comercio_aliado.trim(),
        razon_social: comercioForm.razon_social.trim(),
        categoria_comercio_aliado: comercioForm.categoria_comercio_aliado,
        aforo: Number(comercioForm.aforo),
        nro_permiso_sanitario: comercioForm.nro_permiso_sanitario.trim(),
        hora_apertura_comercio_aliado: comercioForm.hora_apertura_comercio_aliado,
        hora_cierre_comercio_aliado: comercioForm.hora_cierre_comercio_aliado,
        cuenta_bancaria: comercioForm.cuenta_bancaria.trim(),
        password: comercioForm.password,
      });
      setSuccessMsg(
        `Solicitud del comercio aliado «${comercioForm.razon_social}» (${comercioForm.rif_comercio_aliado}) guardada en PostgreSQL (RF-03). Queda «Pendiente» de aprobación.`
      );
    } catch (err) {
      setErrorMsg(err.message || 'No se pudo registrar la solicitud del comercio aliado.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitInstitucion = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (user?.rol !== 'administrador' || !token) {
      setErrorMsg(
        'RF-04: El alta de instituciones públicas requiere sesión activa de Administrador. Inicia sesión como administrador e inténtalo nuevamente.'
      );
      return;
    }

    if (
      !institucionForm.rif_institucion.trim() ||
      !institucionForm.denominacion_oficial.trim() ||
      !institucionForm.funcionario_designado.trim() ||
      !institucionForm.decreto_de_adscripcion.trim()
    ) {
      setErrorMsg('Todos los campos oficiales de la institución (R31) son obligatorios.');
      return;
    }
    if (!institucionForm.password || institucionForm.password.length < 6) {
      setErrorMsg('La contraseña inicial debe tener al menos 6 caracteres.');
      return;
    }

    setSubmitting(true);
    try {
      await authApi.registerInstitucion(
        {
          rif_institucion: institucionForm.rif_institucion.trim(),
          denominacion_oficial: institucionForm.denominacion_oficial.trim(),
          nivel_de_competencia: institucionForm.nivel_de_competencia,
          funcionario_designado: institucionForm.funcionario_designado.trim(),
          decreto_de_adscripcion: institucionForm.decreto_de_adscripcion.trim(),
          password: institucionForm.password,
        },
        token
      );
      setSuccessMsg(
        `Institución «${institucionForm.denominacion_oficial}» (${institucionForm.rif_institucion}) registrada en PostgreSQL (RF-04 · Tabla R31 INSTITUCION).`
      );
    } catch (err) {
      setErrorMsg(err.message || 'No se pudo registrar la institución pública.');
    } finally {
      setSubmitting(false);
    }
  };

  if (isAuthenticated && user?.rol !== 'administrador') {
    return <Navigate to="/panel" replace />;
  }

  return (
    <Layout>
      <div className="auth-wrap">
        <section className="auth-card" aria-labelledby="register-heading">
          {/* Columna izquierda con paisaje natural venezolano como en el mockup "Crear cuenta" */}
          <div className="auth-card__hero auth-card__hero--nature">
            <span className="auth-card__hero-badge">
              Ecosistema Turístico Nacional
            </span>

            <div className="auth-card__hero-footer">
              <h2>Únete a RutasVenezuela</h2>
              <p>
                Forma parte de la red que conecta a visitantes, guías y
                baquianos locales, comercios aliados e instituciones
                patrimoniales en todo el país.
              </p>
            </div>
          </div>

          {/* Columna derecha */}
          <div className="auth-card__panel">
            {/* Selector superior de actor cuando ya entró a un formulario (W02 / W03 / W04) */}
            {actorActivo && (
              <div style={{ marginBottom: '1rem' }}>
                <div className="role-tabs" role="tablist">
                  {ACTORES_REGISTRO.map((ac) => (
                    <button
                      key={ac.id}
                      type="button"
                      className={`role-tab${
                        actorActivo === ac.id ? ' is-active' : ''
                      }`}
                      onClick={() => {
                        setActorActivo(ac.id);
                        setErrorMsg('');
                        setSuccessMsg('');
                      }}
                    >
                      {ac.id === 'visitante' && 'Visitante'}
                      {ac.id === 'guia' && 'Guía'}
                      {ac.id === 'comercio_aliado' && 'Comercio aliado'}
                      {ac.id === 'institucion' && 'Institución'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Pantalla 1: Selección de Actor idéntica al mockup inferior izquierdo */}
            {!actorActivo && (
              <>
                <div className="auth-brand" style={{ textAlign: 'left', alignItems: 'flex-start' }}>
                  <h1 id="register-heading" className="auth-brand__title">
                    Crear cuenta
                  </h1>
                  <p className="auth-brand__sub">Únete a RutasVenezuela</p>
                </div>

                <div className="actor-cards">
                  {ACTORES_REGISTRO.map((ac) => (
                    <button
                      key={ac.id}
                      type="button"
                      className="actor-card-btn"
                      onClick={() => {
                        setActorActivo(ac.id);
                        setErrorMsg('');
                        setSuccessMsg('');
                      }}
                    >
                      <div className="actor-card-btn__left">
                        <span className="actor-card-btn__icon">
                          <span className="icon">{ac.icon}</span>
                        </span>
                        <div>
                          <span className="actor-card-btn__title">
                            {ac.title}
                          </span>
                          <span className="actor-card-btn__desc">
                            {ac.desc}
                          </span>
                        </div>
                      </div>
                      <span className="icon" style={{ color: 'var(--c-forest)' }}>
                        chevron_right
                      </span>
                    </button>
                  ))}
                </div>

                <div className="auth-footer-links">
                  <div>
                    ¿Ya tienes una cuenta?{' '}
                    <Link to="/iniciar-sesion" className="auth-link">
                      Inicia sesión
                    </Link>
                  </div>
                </div>
              </>
            )}

            {errorMsg && (
              <StatusFeedback
                type="error"
                title="Revisa los datos del formulario"
                message={errorMsg}
              />
            )}

            {successMsg && (
              <StatusFeedback
                type="success"
                title="Operación completada"
                message={successMsg}
              />
            )}

            {/* Formulario W02: Registro de Visitante (RF-01 / R27) */}
            {actorActivo === 'visitante' && (
              <form onSubmit={handleSubmitVisitante} noValidate>
                <h1 id="register-heading" style={{ fontSize: '1.5rem', marginBottom: '.9rem' }}>
                  Registro de visitante (W02 · RF-01)
                </h1>

                <div className="auth-row-2">
                  <div className="auth-input-group">
                    <label>Tipo de documento * (RU6)</label>
                    <div className="auth-input-wrap">
                      <select
                        value={visitanteForm.tipo_doc_visitante}
                        onChange={(e) =>
                          setVisitanteForm({
                            ...visitanteForm,
                            tipo_doc_visitante: e.target.value,
                          })
                        }
                      >
                        <option value="cédula">Cédula</option>
                        <option value="pasaporte">Pasaporte</option>
                      </select>
                    </div>
                  </div>

                  <div className="auth-input-group">
                    <label>Número de documento * (RU7/RU8)</label>
                    <div className="auth-input-wrap">
                      <input
                        type="text"
                        value={visitanteForm.nro_doc_visitante}
                        onChange={(e) =>
                          setVisitanteForm({
                            ...visitanteForm,
                            nro_doc_visitante: e.target.value,
                          })
                        }
                        placeholder="Ej. 00000000"
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="auth-row-2">
                  <div className="auth-input-group">
                    <label>Nombres *</label>
                    <div className="auth-input-wrap">
                      <input
                        type="text"
                        value={visitanteForm.nombres_visitante}
                        onChange={(e) =>
                          setVisitanteForm({
                            ...visitanteForm,
                            nombres_visitante: e.target.value,
                          })
                        }
                        placeholder="Ej. Ana"
                        required
                      />
                    </div>
                  </div>

                  <div className="auth-input-group">
                    <label>Apellidos *</label>
                    <div className="auth-input-wrap">
                      <input
                        type="text"
                        value={visitanteForm.apellidos_visitante}
                        onChange={(e) =>
                          setVisitanteForm({
                            ...visitanteForm,
                            apellidos_visitante: e.target.value,
                          })
                        }
                        placeholder="Ej. Pérez"
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="auth-row-3">
                  <div className="auth-input-group">
                    <label>País de origen *</label>
                    <div className="auth-input-wrap">
                      <input
                        type="text"
                        value={visitanteForm.pais_de_origen}
                        onChange={(e) =>
                          setVisitanteForm({
                            ...visitanteForm,
                            pais_de_origen: e.target.value,
                          })
                        }
                        required
                      />
                    </div>
                  </div>

                  <div className="auth-input-group">
                    <label>Idioma nativo *</label>
                    <div className="auth-input-wrap">
                      <input
                        type="text"
                        value={visitanteForm.idioma_nativo}
                        onChange={(e) =>
                          setVisitanteForm({
                            ...visitanteForm,
                            idioma_nativo: e.target.value,
                          })
                        }
                        required
                      />
                    </div>
                  </div>

                  <div className="auth-input-group">
                    <label>Grupo sanguíneo * (RD11)</label>
                    <div className="auth-input-wrap">
                      <select
                        value={visitanteForm.grupo_sanguineo}
                        onChange={(e) =>
                          setVisitanteForm({
                            ...visitanteForm,
                            grupo_sanguineo: e.target.value,
                          })
                        }
                      >
                        {GRUPOS_SANGUINEOS.map((gs) => (
                          <option key={gs} value={gs}>
                            {gs}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="auth-row-2">
                  <div className="auth-input-group">
                    <label>Teléfono de emergencia *</label>
                    <div className="auth-input-wrap">
                      <input
                        type="text"
                        value={visitanteForm.telefono_visitante}
                        onChange={(e) =>
                          setVisitanteForm({
                            ...visitanteForm,
                            telefono_visitante: e.target.value,
                          })
                        }
                        placeholder="+58 412 000 0000"
                        required
                      />
                    </div>
                  </div>

                  <div className="auth-input-group">
                    <label>Accesibilidad física o sensorial *</label>
                    <div className="auth-input-wrap">
                      <input
                        type="text"
                        value={visitanteForm.accesibilidad_visitante}
                        onChange={(e) =>
                          setVisitanteForm({
                            ...visitanteForm,
                            accesibilidad_visitante: e.target.value,
                          })
                        }
                        placeholder="Indique «ninguna» si no aplica"
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="auth-row-2">
                  <div className="auth-input-group">
                    <label>Contraseña *</label>
                    <div className="auth-input-wrap">
                      <input
                        type="password"
                        value={visitanteForm.password}
                        onChange={(e) =>
                          setVisitanteForm({
                            ...visitanteForm,
                            password: e.target.value,
                          })
                        }
                        required
                      />
                    </div>
                  </div>

                  <div className="auth-input-group">
                    <label>Confirmar contraseña *</label>
                    <div className="auth-input-wrap">
                      <input
                        type="password"
                        value={visitanteForm.confirmPassword}
                        onChange={(e) =>
                          setVisitanteForm({
                            ...visitanteForm,
                            confirmPassword: e.target.value,
                          })
                        }
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="auth-rule-note" style={{ marginBottom: '1rem' }}>
                  <strong>Regla RU7 / RU8:</strong> El par (tipo de documento,
                  número de documento) identifica al visitante. Si el tipo es
                  cédula, el número solo admite dígitos y es mayor que cero.
                </div>

                <div style={{ display: 'flex', gap: '.75rem' }}>
                  <button
                    type="button"
                    className="btn btn--outline"
                    onClick={() => setActorActivo(null)}
                  >
                    Volver
                  </button>
                  <button type="submit" className="btn auth-submit-btn" disabled={submitting}>
                    {submitting ? 'Registrando...' : 'Crear cuenta de visitante'}
                  </button>
                </div>
              </form>
            )}

            {/* Formulario W03: Solicitud de registro de Guía (RF-02 / R28, R29, R30) */}
            {actorActivo === 'guia' && (
              <form onSubmit={handleSubmitGuia} noValidate>
                <h1 id="register-heading" style={{ fontSize: '1.5rem', marginBottom: '.9rem' }}>
                  Solicitud de registro de guía (W03 · RF-02)
                </h1>

                <div className="auth-row-3">
                  <div className="auth-input-group">
                    <label>Número RTN *</label>
                    <div className="auth-input-wrap">
                      <input
                        type="text"
                        value={guiaForm.nro_rtn}
                        onChange={(e) =>
                          setGuiaForm({ ...guiaForm, nro_rtn: e.target.value })
                        }
                        placeholder="Ej. RTN-0000000"
                        required
                      />
                    </div>
                  </div>

                  <div className="auth-input-group">
                    <label>Código de licencia *</label>
                    <div className="auth-input-wrap">
                      <input
                        type="text"
                        value={guiaForm.licencia}
                        onChange={(e) =>
                          setGuiaForm({ ...guiaForm, licencia: e.target.value })
                        }
                        placeholder="Ej. LIC-0000-0000"
                        required
                      />
                    </div>
                  </div>

                  <div className="auth-input-group">
                    <label>Acreditación oficial *</label>
                    <div className="auth-input-wrap">
                      <input
                        type="text"
                        value={guiaForm.acreditacion}
                        onChange={(e) =>
                          setGuiaForm({
                            ...guiaForm,
                            acreditacion: e.target.value,
                          })
                        }
                        placeholder="Ej. Guía Certificado de Turismo"
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="auth-row-3">
                  <div className="auth-input-group">
                    <label>Años de trayectoria * (≥ 0)</label>
                    <div className="auth-input-wrap">
                      <input
                        type="number"
                        min="0"
                        value={guiaForm.anos_de_trayectoria}
                        onChange={(e) =>
                          setGuiaForm({
                            ...guiaForm,
                            anos_de_trayectoria: e.target.value,
                          })
                        }
                        required
                      />
                    </div>
                  </div>

                  <div className="auth-input-group">
                    <label>Tarifa horaria (Bs) * (&gt; 0)</label>
                    <div className="auth-input-wrap">
                      <input
                        type="number"
                        step="0.50"
                        min="0.5"
                        value={guiaForm.tarifa_horaria}
                        onChange={(e) =>
                          setGuiaForm({
                            ...guiaForm,
                            tarifa_horaria: e.target.value,
                          })
                        }
                        required
                      />
                    </div>
                  </div>

                  <div className="auth-input-group">
                    <label>Zona asignada *</label>
                    <div className="auth-input-wrap">
                      <input
                        type="text"
                        value={guiaForm.zona}
                        onChange={(e) =>
                          setGuiaForm({ ...guiaForm, zona: e.target.value })
                        }
                        placeholder="Ej. Distrito Capital"
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="auth-input-group">
                  <label>Especialidades temáticas * (R29 — una o más)</label>
                  <div className="chip-selector">
                    {ESPECIALIDADES_SUGERIDAS.map((esp) => (
                      <button
                        key={esp}
                        type="button"
                        className={`chip-toggle${
                          guiaForm.especialidades.includes(esp)
                            ? ' is-selected'
                            : ''
                        }`}
                        onClick={() =>
                          setGuiaForm({
                            ...guiaForm,
                            especialidades: toggleItemEnLista(
                              guiaForm.especialidades,
                              esp
                            ),
                          })
                        }
                      >
                        {esp}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="auth-input-group">
                  <label>Idiomas que domina * (R30 — uno o más)</label>
                  <div className="chip-selector">
                    {IDIOMAS_SUGERIDOS.map((id) => (
                      <button
                        key={id}
                        type="button"
                        className={`chip-toggle${
                          guiaForm.idiomas.includes(id) ? ' is-selected' : ''
                        }`}
                        onClick={() =>
                          setGuiaForm({
                            ...guiaForm,
                            idiomas: toggleItemEnLista(guiaForm.idiomas, id),
                          })
                        }
                      >
                        {id}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="auth-row-2">
                  <div className="auth-input-group">
                    <label>Contraseña *</label>
                    <div className="auth-input-wrap">
                      <input
                        type="password"
                        value={guiaForm.password}
                        onChange={(e) =>
                          setGuiaForm({ ...guiaForm, password: e.target.value })
                        }
                        required
                      />
                    </div>
                  </div>

                  <div className="auth-input-group">
                    <label>Confirmar contraseña *</label>
                    <div className="auth-input-wrap">
                      <input
                        type="password"
                        value={guiaForm.confirmPassword}
                        onChange={(e) =>
                          setGuiaForm({
                            ...guiaForm,
                            confirmPassword: e.target.value,
                          })
                        }
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="auth-rule-note" style={{ marginBottom: '1rem' }}>
                  <strong>Regla R28 / RD11:</strong> El par (número RTN, código
                  de licencia) es clave candidata única. Años de trayectoria ≥ 0
                  y tarifa horaria &gt; 0. La cuenta queda Pendiente hasta que el
                  administrador la apruebe.
                </div>

                <div style={{ display: 'flex', gap: '.75rem' }}>
                  <button
                    type="button"
                    className="btn btn--outline"
                    onClick={() => setActorActivo(null)}
                  >
                    Volver
                  </button>
                  <button type="submit" className="btn auth-submit-btn" disabled={submitting}>
                    {submitting ? 'Enviando solicitud...' : 'Enviar solicitud de guía'}
                  </button>
                </div>
              </form>
            )}

            {/* Formulario W04: Solicitud de registro de Comercio Aliado (RF-03 / R23) */}
            {actorActivo === 'comercio_aliado' && (
              <form onSubmit={handleSubmitComercio} noValidate>
                <h1 id="register-heading" style={{ fontSize: '1.5rem', marginBottom: '.9rem' }}>
                  Solicitud de registro de comercio aliado (W04 · RF-03)
                </h1>

                <div className="auth-row-2">
                  <div className="auth-input-group">
                    <label>RIF jurídico * (PK)</label>
                    <div className="auth-input-wrap">
                      <input
                        type="text"
                        value={comercioForm.rif_comercio_aliado}
                        onChange={(e) =>
                          setComercioForm({
                            ...comercioForm,
                            rif_comercio_aliado: e.target.value,
                          })
                        }
                        placeholder="Ej. J-00000000-0"
                        required
                      />
                    </div>
                  </div>

                  <div className="auth-input-group">
                    <label>Razón social * (Única · RU1)</label>
                    <div className="auth-input-wrap">
                      <input
                        type="text"
                        value={comercioForm.razon_social}
                        onChange={(e) =>
                          setComercioForm({
                            ...comercioForm,
                            razon_social: e.target.value,
                          })
                        }
                        placeholder="Ej. Posada El Mirador C.A."
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="auth-row-3">
                  <div className="auth-input-group">
                    <label>Categoría comercial *</label>
                    <div className="auth-input-wrap">
                      <select
                        value={comercioForm.categoria_comercio_aliado}
                        onChange={(e) =>
                          setComercioForm({
                            ...comercioForm,
                            categoria_comercio_aliado: e.target.value,
                          })
                        }
                      >
                        <option value="restaurante">Restaurante / Gastronómico</option>
                        <option value="artesanías">Artesanías</option>
                        <option value="chocolatería">Chocolatería</option>
                        <option value="posada">Posada</option>
                        <option value="alquiler de equipos">Alquiler de equipos</option>
                      </select>
                    </div>
                  </div>

                  <div className="auth-input-group">
                    <label>Aforo (personas) * (&gt; 0)</label>
                    <div className="auth-input-wrap">
                      <input
                        type="number"
                        min="1"
                        value={comercioForm.aforo}
                        onChange={(e) =>
                          setComercioForm({
                            ...comercioForm,
                            aforo: e.target.value,
                          })
                        }
                        required
                      />
                    </div>
                  </div>

                  <div className="auth-input-group">
                    <label>Número de permiso sanitario *</label>
                    <div className="auth-input-wrap">
                      <input
                        type="text"
                        value={comercioForm.nro_permiso_sanitario}
                        onChange={(e) =>
                          setComercioForm({
                            ...comercioForm,
                            nro_permiso_sanitario: e.target.value,
                          })
                        }
                        placeholder="Ej. PS-XX-0000-0000"
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="auth-row-3">
                  <div className="auth-input-group">
                    <label>Hora de apertura * (RD12)</label>
                    <div className="auth-input-wrap">
                      <input
                        type="time"
                        value={comercioForm.hora_apertura_comercio_aliado}
                        onChange={(e) =>
                          setComercioForm({
                            ...comercioForm,
                            hora_apertura_comercio_aliado: e.target.value,
                          })
                        }
                        required
                      />
                    </div>
                  </div>

                  <div className="auth-input-group">
                    <label>Hora de cierre * (RD12)</label>
                    <div className="auth-input-wrap">
                      <input
                        type="time"
                        value={comercioForm.hora_cierre_comercio_aliado}
                        onChange={(e) =>
                          setComercioForm({
                            ...comercioForm,
                            hora_cierre_comercio_aliado: e.target.value,
                          })
                        }
                        required
                      />
                    </div>
                  </div>

                  <div className="auth-input-group">
                    <label>Cuenta bancaria (20 dígitos) *</label>
                    <div className="auth-input-wrap">
                      <input
                        type="text"
                        maxLength={20}
                        value={comercioForm.cuenta_bancaria}
                        onChange={(e) =>
                          setComercioForm({
                            ...comercioForm,
                            cuenta_bancaria: e.target.value,
                          })
                        }
                        placeholder="Ej. 00000000000000000000"
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="auth-row-2">
                  <div className="auth-input-group">
                    <label>Contraseña *</label>
                    <div className="auth-input-wrap">
                      <input
                        type="password"
                        value={comercioForm.password}
                        onChange={(e) =>
                          setComercioForm({
                            ...comercioForm,
                            password: e.target.value,
                          })
                        }
                        required
                      />
                    </div>
                  </div>

                  <div className="auth-input-group">
                    <label>Confirmar contraseña *</label>
                    <div className="auth-input-wrap">
                      <input
                        type="password"
                        value={comercioForm.confirmPassword}
                        onChange={(e) =>
                          setComercioForm({
                            ...comercioForm,
                            confirmPassword: e.target.value,
                          })
                        }
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="auth-rule-note" style={{ marginBottom: '1rem' }}>
                  <strong>Regla RU1 / RD11 / RD12:</strong> La razón social es
                  única; aforo &gt; 0; hora de apertura anterior a la de cierre.
                  La cuenta queda Pendiente hasta aprobación.
                </div>

                <div style={{ display: 'flex', gap: '.75rem' }}>
                  <button
                    type="button"
                    className="btn btn--outline"
                    onClick={() => setActorActivo(null)}
                  >
                    Volver
                  </button>
                  <button type="submit" className="btn auth-submit-btn" disabled={submitting}>
                    {submitting ? 'Enviando solicitud...' : 'Enviar solicitud de comercio'}
                  </button>
                </div>
              </form>
            )}

            {/* Formulario W07: Registro de Institución (RF-04 / R31) */}
            {actorActivo === 'institucion' && (
              <form onSubmit={handleSubmitInstitucion} noValidate>
                <h1 id="register-heading" style={{ fontSize: '1.5rem', marginBottom: '.9rem' }}>
                  Registrar institución patrimonial (W07 · RF-04)
                </h1>

                <div className="auth-row-2">
                  <div className="auth-input-group">
                    <label>RIF institucional * (PK)</label>
                    <div className="auth-input-wrap">
                      <input
                        type="text"
                        value={institucionForm.rif_institucion}
                        onChange={(e) =>
                          setInstitucionForm({
                            ...institucionForm,
                            rif_institucion: e.target.value,
                          })
                        }
                        placeholder="Ej. G-00000000-0"
                        required
                      />
                    </div>
                  </div>

                  <div className="auth-input-group">
                    <label>Nivel territorial de competencia * (RD11)</label>
                    <div className="auth-input-wrap">
                      <select
                        value={institucionForm.nivel_de_competencia}
                        onChange={(e) =>
                          setInstitucionForm({
                            ...institucionForm,
                            nivel_de_competencia: e.target.value,
                          })
                        }
                      >
                        <option value="nacional">Nacional</option>
                        <option value="estadal">Estadal</option>
                        <option value="municipal">Municipal</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="auth-input-group">
                  <label>Denominación oficial * (Única · RU2)</label>
                  <div className="auth-input-wrap">
                    <input
                      type="text"
                      value={institucionForm.denominacion_oficial}
                      onChange={(e) =>
                        setInstitucionForm({
                          ...institucionForm,
                          denominacion_oficial: e.target.value,
                        })
                      }
                      placeholder="Ej. Dirección de Turismo Municipal"
                      required
                    />
                  </div>
                </div>

                <div className="auth-row-2">
                  <div className="auth-input-group">
                    <label>Funcionario designado como enlace *</label>
                    <div className="auth-input-wrap">
                      <input
                        type="text"
                        value={institucionForm.funcionario_designado}
                        onChange={(e) =>
                          setInstitucionForm({
                            ...institucionForm,
                            funcionario_designado: e.target.value,
                          })
                        }
                        placeholder="Ej. Lic. Nombre Apellido"
                        required
                      />
                    </div>
                  </div>

                  <div className="auth-input-group">
                    <label>Decreto oficial de adscripción *</label>
                    <div className="auth-input-wrap">
                      <input
                        type="text"
                        value={institucionForm.decreto_de_adscripcion}
                        onChange={(e) =>
                          setInstitucionForm({
                            ...institucionForm,
                            decreto_de_adscripcion: e.target.value,
                          })
                        }
                        placeholder="Ej. Decreto N.º 0000, Gaceta Oficial 00.000"
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="auth-input-group">
                  <label>Contraseña inicial *</label>
                  <div className="auth-input-wrap">
                    <input
                      type="password"
                      value={institucionForm.password}
                      onChange={(e) =>
                        setInstitucionForm({
                          ...institucionForm,
                          password: e.target.value,
                        })
                      }
                      required
                    />
                  </div>
                </div>

                <div className="auth-rule-note" style={{ marginBottom: '1rem' }}>
                  <strong>Regla RU2 / RD11:</strong> La denominación oficial es
                  única; el nivel de competencia admite únicamente
                  «nacional», «estadal» o «municipal».
                </div>

                <div style={{ display: 'flex', gap: '.75rem' }}>
                  <button
                    type="button"
                    className="btn btn--outline"
                    onClick={() => setActorActivo(null)}
                  >
                    Volver
                  </button>
                  <button type="submit" className="btn auth-submit-btn" disabled={submitting}>
                    {submitting ? 'Registrando institución...' : 'Registrar institución'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </section>
      </div>
    </Layout>
  );
}
