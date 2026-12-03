// Almacén de credenciales y estado de cuentas (RF-01..RF-12) | Autor: Andrés E. Gil B. (Equipo 9)
// Adaptador persistente en PostgreSQL (esquema seguridad.cuenta_usuario via rutinas SECURITY DEFINER)
// con respaldo en memoria (scrypt + timingSafeEqual) para pruebas unitarias sin pool de BD.
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { query } from '../config/db.js';
import { createHttpError, mapPgError } from './httpError.js';

export const ESTADOS_CUENTA = ['Activa', 'Pendiente', 'Suspendida', 'Rechazada', 'Baja'];

export function hashPassword(plain) {
  if (!plain || typeof plain !== 'string' || plain.length < 6) {
    throw createHttpError(400, 'La contraseña debe tener al menos 6 caracteres.');
  }
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(plain, stored) {
  if (!plain || !stored || !stored.includes(':')) return false;
  const [salt, expectedHex] = stored.split(':');
  try {
    const expected = Buffer.from(expectedHex, 'hex');
    const actual = scryptSync(String(plain), salt, 64);
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

function makeKey(rol, identificador) {
  return `${String(rol).trim()}::${String(identificador).trim()}`;
}

function sanitizeAccount(account) {
  if (!account) return null;
  const { passwordHash: _omitted, ...safe } = account;
  return { ...safe };
}

const accounts = new Map();

function seedAccount({ rol, identificador, nombre, password, estado = 'Activa', extra = {} }) {
  const key = makeKey(rol, identificador);
  accounts.set(key, {
    rol,
    identificador,
    nombre,
    estado,
    passwordHash: hashPassword(password),
    createdAt: '2026-10-01T09:00:00.000Z',
    ...extra,
  });
}

// Pre-siembra alineada con 09_insert_andres_actores.sql, 11_insert_lilian.sql y AuthContext.jsx
[
  ['visitante', 'cédula:18456321', 'María Fernanda Rodríguez Pérez'],
  ['visitante', 'cédula:21789456', 'José Gregorio Salazar Mora'],
  ['visitante', 'pasaporte:12345678', 'Emma Johnson'],
  ['visitante', 'pasaporte:XK987654', 'Pierre Dubois'],
  ['visitante', 'cédula:24123987', 'Andrea Colmenares Díaz'],
  ['visitante', 'cédula:12345678', 'Carlos Mendoza Rojas'],
  ['guia', 'RTN-0012345|LIC-2019-0456', 'Guía Nacional de Turismo'],
  ['guia', 'RTN-0023456|LIC-2018-0789', 'Baquiano certificado Sierra Nevada'],
  ['guia', 'RTN-0034567|LIC-2021-0123', 'Guía local de patrimonio colonial'],
  ['guia', 'RTN-0045678|LIC-2020-0345', 'Guía de turismo gastronómico'],
  ['comercio_aliado', 'J-30123456-7', 'Arepera La Candelaria C.A.'],
  ['comercio_aliado', 'J-30234567-1', 'Artesanías Los Andes C.A.'],
  ['comercio_aliado', 'J-30345678-5', 'Cacao Oriente Chocolatería C.A.'],
  ['comercio_aliado', 'J-30456789-9', 'Posada Colonial Ventanas de Hierro C.A.'],
  ['institucion', 'G-20000001-0', 'Instituto Nacional de Turismo'],
  ['institucion', 'G-20000002-5', 'Instituto del Patrimonio Cultural'],
  ['institucion', 'G-20000003-9', 'Dirección de Turismo de la Alcaldía de Mérida'],
].forEach(([rol, identificador, nombre]) => {
  seedAccount({ rol, identificador, nombre, password: 'demo1234', estado: 'Activa' });
});

seedAccount({
  rol: 'administrador',
  identificador: 'ADMIN-RV-01',
  nombre: 'Administrador de Plataforma',
  password: 'admin1234',
  estado: 'Activa',
});

export function registerAccount({ rol, identificador, nombre, password, estado = 'Activa', extra = {} }) {
  const key = makeKey(rol, identificador);
  if (accounts.has(key)) {
    throw createHttpError(409, 'Ya existe una cuenta registrada con ese rol e identificador.');
  }
  const record = {
    rol,
    identificador,
    nombre: nombre ?? identificador,
    estado,
    passwordHash: hashPassword(password),
    createdAt: new Date().toISOString(),
    ...extra,
  };
  accounts.set(key, record);
  return sanitizeAccount(record);
}

export function getAccount(rol, identificador) {
  return sanitizeAccount(accounts.get(makeKey(rol, identificador)));
}

export function verifyAccountPassword(rol, identificador, plainPassword) {
  const account = accounts.get(makeKey(rol, identificador));
  if (!account) {
    throw createHttpError(401, 'Credenciales inválidas para el rol seleccionado.');
  }
  if (!verifyPassword(plainPassword, account.passwordHash)) {
    throw createHttpError(401, 'Credenciales inválidas para el rol seleccionado.');
  }
  if (account.estado !== 'Activa') {
    throw createHttpError(
      403,
      `Tu cuenta se encuentra en estado "${account.estado}" y no puede iniciar sesión.`
    );
  }
  return sanitizeAccount(account);
}

export function changeAccountPassword(rol, identificador, currentPassword, newPassword) {
  const key = makeKey(rol, identificador);
  const account = accounts.get(key);
  if (!account) {
    throw createHttpError(404, 'Cuenta de acceso no encontrada.');
  }
  if (!verifyPassword(currentPassword, account.passwordHash)) {
    throw createHttpError(401, 'La contraseña actual ingresada es incorrecta.');
  }
  account.passwordHash = hashPassword(newPassword);
  accounts.set(key, account);
  return sanitizeAccount(account);
}

export function updateAccountStatus(rol, identificador, nuevoEstado) {
  if (!ESTADOS_CUENTA.includes(nuevoEstado)) {
    throw createHttpError(
      400,
      `Estado inválido. Valores permitidos: ${ESTADOS_CUENTA.join(', ')}.`
    );
  }
  const key = makeKey(rol, identificador);
  const account = accounts.get(key);
  if (!account) {
    throw createHttpError(404, 'Cuenta de acceso no encontrada.');
  }
  account.estado = nuevoEstado;
  accounts.set(key, account);
  return sanitizeAccount(account);
}

export function listAccounts({ rol, estado, q } = {}) {
  let result = Array.from(accounts.values()).map(sanitizeAccount);
  if (rol) {
    result = result.filter((a) => a.rol === rol);
  }
  if (estado) {
    result = result.filter((a) => a.estado === estado);
  }
  if (q) {
    const term = String(q).toLowerCase();
    result = result.filter(
      (a) =>
        a.identificador.toLowerCase().includes(term) ||
        a.nombre.toLowerCase().includes(term)
    );
  }
  return result;
}

export function deleteAccount(rol, identificador) {
  const key = makeKey(rol, identificador);
  if (!accounts.has(key)) {
    throw createHttpError(404, 'Cuenta de acceso no encontrada.');
  }
  accounts.delete(key);
  return { deleted: true, rol, identificador };
}

function isPoolUnavailableError(err) {
  return err?.message?.includes('Pool de base de datos no inicializado');
}

function mapCuentaPgError(err) {
  if (err?.code === 'P0001') {
    const msg = err.message ?? '';
    if (/^(CUENTA_DUPLICADA|CUENTA_PROTEGIDA):/.test(msg)) {
      return createHttpError(409, msg.replace(/^[A-Z_]+:\s*/, ''));
    }
    if (/^CUENTA_NO_ENCONTRADA:/.test(msg)) {
      return createHttpError(404, msg.replace(/^[A-Z_]+:\s*/, ''));
    }
  }
  return mapPgError(err);
}

function mapDbRowToAccount(row) {
  if (!row) return null;
  return {
    rol: row.rol,
    identificador: row.usuario,
    pg_role: row.rol_bd,
    nombre: row.nombre_mostrar,
    estado: row.estado_cuenta,
    createdAt: row.fecha_registro,
    ultimoAcceso: row.ultimo_acceso ?? null,
  };
}

function syncCacheFromDbRow(row, plainOrHash = null) {
  if (!row) return null;
  const key = makeKey(row.rol, row.usuario);
  const existing = accounts.get(key);
  const passwordHash =
    plainOrHash && plainOrHash.includes(':')
      ? plainOrHash
      : row.clave_cifrada ?? existing?.passwordHash ?? hashPassword('placeholder_sync');
  accounts.set(key, {
    rol: row.rol,
    identificador: row.usuario,
    pg_role: row.rol_bd,
    nombre: row.nombre_mostrar,
    estado: row.estado_cuenta,
    passwordHash,
    createdAt: row.fecha_registro ?? existing?.createdAt ?? new Date().toISOString(),
    ultimoAcceso: row.ultimo_acceso ?? null,
  });
  return mapDbRowToAccount(row);
}

export async function getAccountDb(rol, identificador) {
  try {
    const { rows } = await query(
      'SELECT * FROM seguridad.fn_obtener_cuenta_publica($1::VARCHAR, $2::VARCHAR)',
      [String(rol).trim(), String(identificador).trim()]
    );
    if (!rows.length) return null;
    return syncCacheFromDbRow(rows[0]);
  } catch (err) {
    if (isPoolUnavailableError(err)) return getAccount(rol, identificador);
    throw mapCuentaPgError(err);
  }
}

export async function verifyAccountPasswordDb(rol, identificador, plainPassword) {
  try {
    const { rows } = await query(
      'SELECT * FROM seguridad.fn_obtener_cuenta_login($1::VARCHAR, $2::VARCHAR)',
      [String(rol).trim(), String(identificador).trim()]
    );
    if (!rows.length) {
      throw createHttpError(401, 'Credenciales inválidas para el rol seleccionado.');
    }
    const row = rows[0];
    if (!verifyPassword(plainPassword, row.clave_cifrada)) {
      throw createHttpError(401, 'Credenciales inválidas para el rol seleccionado.');
    }
    if (row.estado_cuenta !== 'Activa') {
      syncCacheFromDbRow(row);
      throw createHttpError(
        403,
        `Tu cuenta se encuentra en estado "${row.estado_cuenta}" y no puede iniciar sesión.`
      );
    }
    await query('CALL seguridad.sp_registrar_acceso_usuario($1::VARCHAR, $2::VARCHAR)', [
      row.rol,
      row.usuario,
    ]);
    return syncCacheFromDbRow({ ...row, ultimo_acceso: new Date().toISOString() });
  } catch (err) {
    if (isPoolUnavailableError(err)) {
      return verifyAccountPassword(rol, identificador, plainPassword);
    }
    throw mapCuentaPgError(err);
  }
}

export async function registerAccountDb({
  rol,
  rolBd,
  identificador,
  nombre,
  password,
  estado = 'Activa',
}) {
  const claveCifrada = hashPassword(password);
  try {
    await query(
      'CALL seguridad.sp_registrar_cuenta_usuario($1::VARCHAR, $2::VARCHAR, $3::VARCHAR, $4::VARCHAR, $5::VARCHAR, $6::VARCHAR)',
      [
        String(identificador).trim(),
        claveCifrada,
        String(rol).trim(),
        rolBd,
        String(nombre ?? identificador).trim(),
        estado,
      ]
    );
    const created = await getAccountDb(rol, identificador);
    syncCacheFromDbRow(
      {
        usuario: identificador,
        rol,
        rol_bd: rolBd,
        nombre_mostrar: nombre ?? identificador,
        estado_cuenta: estado,
        fecha_registro: created?.createdAt ?? new Date().toISOString(),
        ultimo_acceso: null,
      },
      claveCifrada
    );
    return created;
  } catch (err) {
    if (isPoolUnavailableError(err)) {
      return registerAccount({ rol, identificador, nombre, password, estado });
    }
    throw mapCuentaPgError(err);
  }
}

export async function changeAccountPasswordDb(rol, identificador, currentPassword, newPassword) {
  const newHash = hashPassword(newPassword);
  try {
    const { rows } = await query(
      'SELECT * FROM seguridad.fn_obtener_cuenta_login($1::VARCHAR, $2::VARCHAR)',
      [String(rol).trim(), String(identificador).trim()]
    );
    if (!rows.length) {
      throw createHttpError(404, 'Cuenta de acceso no encontrada.');
    }
    if (!verifyPassword(currentPassword, rows[0].clave_cifrada)) {
      throw createHttpError(401, 'La contraseña actual ingresada es incorrecta.');
    }
    await query('CALL seguridad.sp_cambiar_clave_usuario($1::VARCHAR, $2::VARCHAR, $3::VARCHAR)', [
      String(rol).trim(),
      String(identificador).trim(),
      newHash,
    ]);
    return syncCacheFromDbRow(rows[0], newHash);
  } catch (err) {
    if (isPoolUnavailableError(err)) {
      return changeAccountPassword(rol, identificador, currentPassword, newPassword);
    }
    throw mapCuentaPgError(err);
  }
}

export async function updateAccountStatusDb(rol, identificador, nuevoEstado) {
  if (!ESTADOS_CUENTA.includes(nuevoEstado)) {
    throw createHttpError(
      400,
      `Estado inválido. Valores permitidos: ${ESTADOS_CUENTA.join(', ')}.`
    );
  }
  try {
    await query('CALL seguridad.sp_actualizar_estado_cuenta($1::VARCHAR, $2::VARCHAR, $3::VARCHAR)', [
      String(rol).trim(),
      String(identificador).trim(),
      nuevoEstado,
    ]);
    return await getAccountDb(rol, identificador);
  } catch (err) {
    if (isPoolUnavailableError(err)) {
      return updateAccountStatus(rol, identificador, nuevoEstado);
    }
    throw mapCuentaPgError(err);
  }
}

export async function listAccountsDb({ rol, estado, q } = {}) {
  try {
    const { rows } = await query(
      'SELECT * FROM seguridad.fn_listar_cuentas_usuario($1::VARCHAR, $2::VARCHAR, $3::VARCHAR)',
      [rol ?? null, estado ?? null, q ? String(q).trim() : null]
    );
    return rows.map((row) => syncCacheFromDbRow(row));
  } catch (err) {
    if (isPoolUnavailableError(err)) {
      return listAccounts({ rol, estado, q });
    }
    throw mapCuentaPgError(err);
  }
}

export async function deleteAccountDb(rol, identificador) {
  try {
    await query('CALL seguridad.sp_eliminar_cuenta_usuario($1::VARCHAR, $2::VARCHAR)', [
      String(rol).trim(),
      String(identificador).trim(),
    ]);
    accounts.delete(makeKey(rol, identificador));
    return { deleted: true, rol, identificador };
  } catch (err) {
    if (isPoolUnavailableError(err)) {
      return deleteAccount(rol, identificador);
    }
    throw mapCuentaPgError(err);
  }
}
