// Componentes de formulario reutilizables | Autor: Lilian (Equipo 9)
// Usan las clases que ya existen en styles/views.css: .form-grid, .form-field, .input-field, .filter-check.
// Uso:
//   <CampoTexto label="Nombre de la vía" name="nombre_via" value={f.nombre_via} onChange={cambiar} required />
//   <CampoSelect label="Tipo" name="tipo_de_infraestructura" value={...} onChange={cambiar} opciones={TIPOS} />
//   <CampoCasillas label="Modos" name="modos_de_recorrido" value={[...]} onChange={cambiar} opciones={MODOS} />
//   donde cambiar = (name, valor) => setF((f) => ({ ...f, [name]: valor }))

import { useId } from 'react';

// Marco común: etiqueta, el control, una ayuda opcional y el error del campo
export function Campo({ label, ayuda, error, required, htmlFor, children }) {
  return (
    <div className="form-field">
      {label && (
        <label htmlFor={htmlFor}>
          {label}
          {required && <span aria-hidden="true" style={{ color: 'var(--c-orange)' }}> *</span>}
        </label>
      )}
      {children}
      {ayuda && !error && <small style={{ color: 'rgba(14,20,16,.6)' }}>{ayuda}</small>}
      {error && <small role="alert" style={{ color: '#b3261e', fontWeight: 600 }}>{error}</small>}
    </div>
  );
}

// Texto, número, hora, fecha... (type cambia el tipo de input)
export function CampoTexto({ label, name, value, onChange, type = 'text', ayuda, error, required, ...resto }) {
  const id = useId();
  return (
    <Campo label={label} ayuda={ayuda} error={error} required={required} htmlFor={id}>
      <input
        id={id}
        name={name}
        type={type}
        className="input-field"
        value={value ?? ''}
        required={required}
        aria-invalid={Boolean(error)}
        onChange={(e) => onChange(name, type === 'number' && e.target.value !== '' ? Number(e.target.value) : e.target.value)}
        {...resto}
      />
    </Campo>
  );
}

export function CampoArea({ label, name, value, onChange, ayuda, error, required, rows = 3, ...resto }) {
  const id = useId();
  return (
    <Campo label={label} ayuda={ayuda} error={error} required={required} htmlFor={id}>
      <textarea id={id} name={name} rows={rows} className="input-field" value={value ?? ''}
        required={required} aria-invalid={Boolean(error)}
        onChange={(e) => onChange(name, e.target.value)} {...resto} />
    </Campo>
  );
}

// opciones: ['a', 'b'] o [{ value, label }]. Con vacio={null} no se muestra la opción vacía.
export function CampoSelect({ label, name, value, onChange, opciones = [], vacio = 'Selecciona…', ayuda, error, required, disabled }) {
  const id = useId();
  return (
    <Campo label={label} ayuda={ayuda} error={error} required={required} htmlFor={id}>
      <select id={id} name={name} className="input-field" value={value ?? ''} required={required}
        disabled={disabled} aria-invalid={Boolean(error)} onChange={(e) => onChange(name, e.target.value)}>
        {vacio !== null && <option value="">{vacio}</option>}
        {opciones.map((o) => {
          const op = typeof o === 'object' ? o : { value: o, label: o };
          return <option key={op.value} value={op.value}>{op.label}</option>;
        })}
      </select>
    </Campo>
  );
}

// Varias casillas: value es una lista; para atributos multivaluados (modos, instalaciones, hitos)
export function CampoCasillas({ label, name, value = [], onChange, opciones = [], ayuda, error, required }) {
  const alternar = (v) => onChange(name, value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  return (
    <Campo label={label} ayuda={ayuda} error={error} required={required}>
      <div role="group" aria-label={label} style={{ display: 'flex', flexWrap: 'wrap', gap: '.4rem 1rem' }}>
        {opciones.map((o) => {
          const op = typeof o === 'object' ? o : { value: o, label: o };
          return (
            <label key={op.value} className="filter-check">
              <input type="checkbox" checked={value.includes(op.value)} onChange={() => alternar(op.value)} />
              {op.label}
            </label>
          );
        })}
      </div>
    </Campo>
  );
}

// Sí / no
export function CampoInterruptor({ label, name, value, onChange }) {
  return (
    <div className="form-field">
      <label className="filter-check">
        <input type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(name, e.target.checked)} />
        {label}
      </label>
    </div>
  );
}

// Lista de errores que devolvió la API (error.detalles) o un mensaje suelto
export function ErroresFormulario({ error }) {
  if (!error) return null;
  const lista = Array.isArray(error.detalles) ? error.detalles : [];
  return (
    <div className="status-box status-box--error" role="alert" style={{ marginBottom: '1rem' }}>
      <span className="icon status-box__icon">error</span>
      <div className="status-box__body">
        <h3 className="status-box__title">{error.message}</h3>
        {lista.length > 0 && <ul style={{ margin: '.4rem 0 0 1rem' }}>{lista.map((m) => <li key={m}>{m}</li>)}</ul>}
      </div>
    </div>
  );
}