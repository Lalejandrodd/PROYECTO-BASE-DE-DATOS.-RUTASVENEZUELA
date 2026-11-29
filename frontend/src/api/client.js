// Cliente HTTP adaptado al formato JSON común (Luis y Lilian)
// Acepta respuestas nuevas { ok, data, meta } y las viejas (lista o objeto suelto), para no romper nada.
const BASE_URL = import.meta.env.VITE_API_URL ?? '/api';

export class ApiError extends Error {
  constructor(status, error = {}) {
    super(error.message ?? `Error ${status}`);
    this.status = status;
    this.code = error.code;
    this.detalles = error.detalles; // lista de mensajes de validación, o datos del conflicto
  }
}

export async function api(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (res.status === 204) return null; // borrado exitoso: no hay cuerpo

  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.ok === false) {
    // formato nuevo: { ok:false, error:{ code, message, detalles } } | formato viejo: { error: 'texto' }
    const error = typeof json.error === 'string' ? { message: json.error } : json.error;
    throw new ApiError(res.status, error);
  }
  return 'ok' in json ? json.data : json;
}

// Arma "?a=1&b=2" ignorando los filtros vacíos.
export const qs = (filtros = {}) => {
  const p = new URLSearchParams();
  Object.entries(filtros).forEach(([k, v]) => { if (v !== '' && v != null) p.append(k, v); });
  const s = p.toString();
  return s ? `?${s}` : '';
};