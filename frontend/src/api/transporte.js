// Llamadas a la API del módulo de vías, transporte, comercios y experiencias | Autor: Lilian
import { api, qs } from './client';

export const dominios = {
  tipos: ['calle', 'avenida', 'bulevar', 'caminería', 'sendero', 'puente'],
  transitabilidad: ['abierta', 'cierre parcial', 'cierre total'],
  modos: ['a pie', 'bicicleta', 'transporte público', 'vehículo adaptado'],
  modalidades: ['metro', 'autobús urbano', 'embarcadero', 'teleférico'],
  estadosParada: ['activa', 'en mantenimiento', 'fuera de servicio'],
  instalaciones: ['techo', 'iluminación', 'taquilla', 'vigilancia', 'estacionamiento de transferencia', 'resguardo de bicicletas'],
};

export const viasApi = {
  listar: (f) => api(`/vias${qs(f)}`),
  obtener: (id) => api(`/vias/${id}`),
  crear: (datos) => api('/vias', { method: 'POST', body: datos }),
  actualizar: (id, datos) => api(`/vias/${id}`, { method: 'PUT', body: datos }),
  cambiarTransitabilidad: (id, estado) =>
    api(`/vias/${id}/transitabilidad`, { method: 'PATCH', body: { estado_transitabilidad: estado } }),
  eliminar: (id) => api(`/vias/${id}`, { method: 'DELETE' }),
};

export const paradasApi = {
  listar: (f) => api(`/paradas${qs(f)}`),
  porRuta: (r) => api(`/paradas/por-ruta${qs(r)}`),
  cercanasAHito: (idHito) => api(`/paradas/cercanas-a-hito/${idHito}`),
  obtener: (codigo) => api(`/paradas/${encodeURIComponent(codigo)}`),
  crear: (datos) => api('/paradas', { method: 'POST', body: datos }),
  actualizar: (codigo, datos) => api(`/paradas/${encodeURIComponent(codigo)}`, { method: 'PUT', body: datos }),
  eliminar: (codigo) => api(`/paradas/${encodeURIComponent(codigo)}`, { method: 'DELETE' }),
};

export const comerciosApi = {
  listar: (f) => api(`/comercios${qs(f)}`),
  crear: (datos) => api('/comercios', { method: 'POST', body: datos }),
  actualizar: (rif, datos) => api(`/comercios/${rif}`, { method: 'PUT', body: datos }),
  eliminar: (rif) => api(`/comercios/${rif}`, { method: 'DELETE' }),
};

export const experienciasApi = {
  listar: (f) => api(`/experiencias${qs(f)}`),
  obtener: (id) => api(`/experiencias/${id}`),
  opciones: (ruta) => api(`/experiencias/opciones${qs(ruta)}`),
  crear: (datos) => api('/experiencias', { method: 'POST', body: datos }),
  actualizar: (id, datos) => api(`/experiencias/${id}`, { method: 'PUT', body: datos }),
  eliminar: (id) => api(`/experiencias/${id}`, { method: 'DELETE' }),
};
