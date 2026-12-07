// Cliente API modular para los módulos de Andrés E. Gil B. (Equipo 9)
// Reutiliza ./client.js (Luis/Lilian) sin modificarlo y normaliza respuestas y fechas.
import { api, qs } from './client.js';

const BASE_URL = import.meta.env.VITE_API_URL ?? '/api';

export const DEMO_LOGIN_PAYLOADS = {
  visitante: {
    rol: 'visitante',
    tipo_doc_visitante: 'cédula',
    nro_doc_visitante: '18456321',
    password: 'demo1234',
  },
  guia: {
    rol: 'guia',
    nro_rtn: 'RTN-0012345',
    licencia: 'LIC-2019-0456',
    password: 'demo1234',
  },
  comercio_aliado: {
    rol: 'comercio_aliado',
    rif_comercio_aliado: 'J-30123456-7',
    password: 'demo1234',
  },
  institucion: {
    rol: 'institucion',
    rif_institucion: 'G-20000001-0',
    password: 'demo1234',
  },
  administrador: {
    rol: 'administrador',
    codigo_admin: 'ADMIN-RV-01',
    password: 'admin1234',
  },
};

export function fmtDate(val) {
  if (val === null || val === undefined || val === '') return '';
  const str = String(val);
  return str.includes('T') ? str.slice(0, 10) : str.slice(0, 10);
}

export function fmtTime(val) {
  if (val === null || val === undefined || val === '') return '';
  return String(val).slice(0, 5);
}

export function fmtDateTime(val) {
  if (val === null || val === undefined || val === '') return '';
  const str = String(val);
  if (str.includes('T')) {
    return `${str.slice(0, 10)} ${str.slice(11, 16)}`;
  }
  return str.slice(0, 16);
}

export function todayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function asArray(res) {
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.data)) return res.data;
  return [];
}

export const authApi = {
  login: (body) => api('/auth/login', { method: 'POST', body }),
  register: (body) => api('/auth/register', { method: 'POST', body }),
  registerInstitucion: (body, token) =>
    api('/auth/instituciones', { method: 'POST', body, token }),
  me: (token) => api('/auth/me', { token }),
  updateMe: (body, token) => api('/auth/me', { method: 'PATCH', body, token }),
  changePassword: (body, token) =>
    api('/auth/password', { method: 'PATCH', body, token }),
  deactivateMe: (token) => api('/auth/me', { method: 'DELETE', token }),
  listGuias: async () => asArray(await api('/auth/guias')),
  listCuentas: (filtros = {}, token) => api(`/auth/cuentas${qs(filtros)}`, { token }),
  updateEstadoCuenta: (rol, identificador, estado, token) =>
    api(
      `/auth/cuentas/${encodeURIComponent(rol)}/${encodeURIComponent(identificador)}/estado`,
      { method: 'PATCH', body: { estado }, token }
    ),
  listAuditoria: (filtros = {}, token) => api(`/auth/auditoria${qs(filtros)}`, { token }),
  sincronizarVigencias: (token) =>
    api('/auth/auditoria/sincronizar', { method: 'POST', token }),
  vistasSeguridad: (token) => api('/auth/vistas-seguridad', { token }),
};

export const incidenciasApi = {
  list: (filtros = {}, token) => api(`/incidencias${qs(filtros)}`, { token }),
  create: (body, token) => api('/incidencias', { method: 'POST', body, token }),
  update: (nro, body, token) =>
    api(`/incidencias/${nro}`, { method: 'PATCH', body, token }),
  remove: (nro, token) =>
    api(`/incidencias/${nro}`, { method: 'DELETE', token }),
  verificar: (nro, body, token) =>
    api(`/incidencias/${nro}/verificar`, { method: 'PATCH', body, token }),
  prorrogar: (nro, body, token) =>
    api(`/incidencias/${nro}/prorrogar`, { method: 'PATCH', body, token }),
  cerrar: (nro, body, token) =>
    api(`/incidencias/${nro}/cerrar`, { method: 'PATCH', body, token }),
  vencer: (token) => api('/incidencias/vencer', { method: 'POST', token }),
};

export const evaluacionesApi = {
  list: (filtros = {}, token) => api(`/evaluaciones${qs(filtros)}`, { token }),
  elegibles: (token) => api('/evaluaciones/elegibles', { token }),
  create: (body, token) => api('/evaluaciones', { method: 'POST', body, token }),
  update: (codigo, body, token) =>
    api(`/evaluaciones/${encodeURIComponent(codigo)}`, {
      method: 'PATCH',
      body,
      token,
    }),
  remove: (codigo, token) =>
    api(`/evaluaciones/${encodeURIComponent(codigo)}`, {
      method: 'DELETE',
      token,
    }),
};

export const credencialesApi = {
  list: (filtros = {}, token) => api(`/credenciales${qs(filtros)}`, { token }),
  create: (body, token) => api('/credenciales', { method: 'POST', body, token }),
  validar: (codigo, token) =>
    api(`/credenciales/${encodeURIComponent(codigo)}/validar`, { token }),
  canjear: (codigo, token) =>
    api(`/credenciales/${encodeURIComponent(codigo)}/canjear`, {
      method: 'POST',
      token,
    }),
  cancelar: (codigo, token) =>
    api(`/credenciales/${encodeURIComponent(codigo)}/cancelar`, {
      method: 'PATCH',
      token,
    }),
  vencer: (token) => api('/credenciales/vencer', { method: 'POST', token }),
};

export const pasaporteApi = {
  get: (filtros = {}, token) => api(`/pasaporte${qs(filtros)}`, { token }),
  registrarPaso: (body, token) =>
    api('/pasaporte/pasos', { method: 'POST', body, token }),
};

export const reportesAndresApi = {
  getData: (codigo, filtros = {}, token) =>
    api(`/reportes/${encodeURIComponent(codigo)}${qs(filtros)}`, { token }),
  exportPdf: async (codigo, body, token) => {
    const res = await fetch(
      `${BASE_URL}/reportes/${encodeURIComponent(codigo)}/pdf`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body ?? {}),
      }
    );
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      const msg =
        (typeof payload.error === 'string'
          ? payload.error
          : payload.error?.message) ?? `Error HTTP ${res.status}`;
      throw new Error(msg);
    }
    return res.blob();
  },
};

export const catalogosApi = {
  hitos: async () => asArray(await api('/hitos')),
  vias: async () => asArray(await api('/vias')),
  rutas: async () => asArray(await api('/rutas')),
  experiencias: async () => asArray(await api('/experiencias')),
  comercios: async () => asArray(await api('/comercios')),
  guias: async () => asArray(await api('/auth/guias')),
};
