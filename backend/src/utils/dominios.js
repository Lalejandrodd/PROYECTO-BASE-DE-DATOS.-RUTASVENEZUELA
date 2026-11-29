// backend/src/utils/dominios.js | Autor: Lilian
// Listas cerradas del módulo de vías, transporte, comercios y experiencias.
// Copian exactamente los CHECK de database/05_create_vias_paradas_experiencias.sql: si cambian allá, cambian aquí.

export const TIPOS_INFRAESTRUCTURA = ['calle', 'avenida', 'bulevar', 'caminería', 'sendero', 'puente']; // RD5
export const ESTADOS_TRANSITABILIDAD = ['abierta', 'cierre parcial', 'cierre total'];               // RD5b
export const MODOS_RECORRIDO = ['a pie', 'bicicleta', 'transporte público', 'vehículo adaptado'];    // RD5
export const MODALIDADES = ['metro', 'autobús urbano', 'embarcadero', 'teleférico'];                 // RD6
export const ESTADOS_PARADA = ['activa', 'en mantenimiento', 'fuera de servicio'];                   // RD6
export const INSTALACIONES = ['techo', 'iluminación', 'taquilla', 'vigilancia',
  'estacionamiento de transferencia', 'resguardo de bicicletas'];                                    // RD6

// Ayudas de validación: cada una agrega un mensaje a la lista "errores" si el dato no sirve.
export const texto = (errores, valor, campo, max) => {
  if (typeof valor !== 'string' || !valor.trim()) errores.push(`${campo} es obligatorio.`);
  else if (max && valor.trim().length > max) errores.push(`${campo} admite como máximo ${max} caracteres.`);
};
export const unoDe = (errores, valor, campo, lista) => {
  if (!lista.includes(valor)) errores.push(`${campo} debe ser uno de: ${lista.join(', ')}.`);
};
export const numero = (errores, valor, campo, { min, max, minExclusivo, entero } = {}) => {
  const n = Number(valor);
  if (valor === '' || valor == null || Number.isNaN(n)) return errores.push(`${campo} debe ser un número.`);
  if (entero && !Number.isInteger(n)) errores.push(`${campo} debe ser un número entero.`);
  if (min != null && n < min) errores.push(`${campo} debe ser mayor o igual que ${min}.`);
  if (minExclusivo != null && n <= minExclusivo) errores.push(`${campo} debe ser mayor que ${minExclusivo}.`);
  if (max != null && n > max) errores.push(`${campo} debe ser menor o igual que ${max}.`);
};
export const hora = (errores, valor, campo) => {
  if (!/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(String(valor ?? ''))) errores.push(`${campo} debe tener el formato HH:MM.`);
};
export const fecha = (errores, valor, campo) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(valor ?? '')) || Number.isNaN(Date.parse(valor))) {
    errores.push(`${campo} debe tener el formato AAAA-MM-DD.`);
  }
};
