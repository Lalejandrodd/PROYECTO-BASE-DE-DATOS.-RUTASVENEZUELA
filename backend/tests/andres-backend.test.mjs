// Pruebas unitarias y HTTP (sin PostgreSQL) del Backend de Andrés Gil | Autor: Andrés E. Gil B. (Equipo 9)
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

import app from '../src/app.js';
import { signToken, verifyToken } from '../src/utils/jwt.js';
import { mapPgError } from '../src/utils/httpError.js';
import {
  changeAccountPassword,
  deleteAccount,
  hashPassword,
  registerAccount,
  updateAccountStatus,
  verifyAccountPassword,
  verifyPassword,
} from '../src/utils/credentialStore.js';
import {
  calcularSemaforoCupo,
  getCatalogoForRole,
  maskDocument,
} from '../src/services/reportesAndres.service.js';

describe('Utilidades de Seguridad y Errores (Andrés)', () => {
  it('jwt.js firma, verifica y rechaza tokens manipulados o malformados', () => {
    const token = signToken({
      rol: 'visitante',
      identificador: 'cédula:18456321',
      id_visitante: 1,
      pg_role: 'rol_visitante',
    });

    const decoded = verifyToken(token);
    assert.equal(decoded.rol, 'visitante');
    assert.equal(decoded.pg_role, 'rol_visitante');

    const [h, p, s] = token.split('.');
    const tampered = `${h}.${p}.${s.slice(0, -1)}${s.endsWith('a') ? 'b' : 'a'}`;
    assert.throws(() => verifyToken(tampered), { status: 401 });
    assert.throws(() => verifyToken('invalido'), { status: 401 });
  });

  it('credentialStore.js hashea con scrypt, valida login, cambia clave y gestiona estados', () => {
    const hash = hashPassword('claveSegura1');
    assert.ok(hash.includes(':'));
    assert.equal(verifyPassword('claveSegura1', hash), true);
    assert.equal(verifyPassword('otraClave', hash), false);

    const demoAdmin = verifyAccountPassword('administrador', 'ADMIN-RV-01', 'admin1234');
    assert.equal(demoAdmin.estado, 'Activa');

    assert.throws(() => verifyAccountPassword('administrador', 'ADMIN-RV-01', 'incorrecta'), {
      status: 401,
    });

    const nueva = registerAccount({
      rol: 'guia',
      identificador: 'RTN-TEST|LIC-TEST',
      nombre: 'Guía Prueba',
      password: 'password123',
      estado: 'Pendiente',
    });
    assert.equal(nueva.estado, 'Pendiente');

    assert.throws(() => verifyAccountPassword('guia', 'RTN-TEST|LIC-TEST', 'password123'), {
      status: 403,
    });

    const activa = updateAccountStatus('guia', 'RTN-TEST|LIC-TEST', 'Activa');
    assert.equal(activa.estado, 'Activa');

    changeAccountPassword('guia', 'RTN-TEST|LIC-TEST', 'password123', 'password456');
    const ok = verifyAccountPassword('guia', 'RTN-TEST|LIC-TEST', 'password456');
    assert.equal(ok.identificador, 'RTN-TEST|LIC-TEST');

    const removed = deleteAccount('guia', 'RTN-TEST|LIC-TEST');
    assert.equal(removed.deleted, true);
  });

  it('httpError.js traduce códigos PostgreSQL y RAISE EXCEPTION P0001 de 13_triggers_andres.sql', () => {
    assert.equal(mapPgError({ code: '23505' }).status, 409);
    assert.equal(mapPgError({ code: '23503' }).status, 400);
    assert.equal(mapPgError({ code: '23514' }).status, 400);
    assert.equal(mapPgError({ code: 'P0001', message: 'RF-67: Prohibido borrado' }).status, 409);
    assert.equal(mapPgError({ code: 'P0001', message: 'RC3: Ya fue canjeada' }).status, 409);
    assert.equal(mapPgError({ code: 'P0001', message: 'RV2: Sin recorrido completado' }).status, 400);
    assert.equal(mapPgError({ code: 'P0001', message: 'RI2: Falta verificación' }).status, 400);
  });
});

describe('API HTTP Express — Auth, Roles y Reglas (sin BD)', () => {
  let server;
  let baseUrl;

  before(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}/api`;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
    }
  });

  it('GET /api/health responde 200', async () => {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
  });

  it('POST /api/auth/login como administrador retorna JWT con rol_administrador y GET /me + /cuentas funcionan', async () => {
    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        rol: 'administrador',
        codigo_admin: 'ADMIN-RV-01',
        password: 'admin1234',
      }),
    });
    assert.equal(loginRes.status, 200);
    const loginData = await loginRes.json();
    assert.ok(loginData.token);
    assert.equal(loginData.user.pg_role, 'rol_administrador');

    const meRes = await fetch(`${baseUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${loginData.token}` },
    });
    assert.equal(meRes.status, 200);
    const meData = await meRes.json();
    assert.equal(meData.user.identificador, 'ADMIN-RV-01');

    const cuentasRes = await fetch(`${baseUrl}/auth/cuentas`, {
      headers: { Authorization: `Bearer ${loginData.token}` },
    });
    assert.equal(cuentasRes.status, 200);
    const cuentasData = await cuentasRes.json();
    assert.ok(Array.isArray(cuentasData.data));
    assert.ok(cuentasData.data.length >= 10);

    const delCredRes = await fetch(`${baseUrl}/credenciales/CRD-A1B2C3`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${loginData.token}` },
    });
    assert.equal(delCredRes.status, 403);
    const delCredBody = await delCredRes.json();
    assert.match(delCredBody.error?.message ?? delCredBody.error, /RF-67/);

    const noAuthAuditRes = await fetch(`${baseUrl}/auth/auditoria`);
    assert.equal(noAuthAuditRes.status, 401);
  });

  it('POST /api/incidencias sin token responde 401 y verificar como visitante responde 403', async () => {
    const noAuthRes = await fetch(`${baseUrl}/incidencias`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ narrativa: 'Prueba sin sesión' }),
    });
    assert.equal(noAuthRes.status, 401);

    const visitorToken = signToken({
      rol: 'visitante',
      identificador: 'cédula:18456321',
      id_visitante: 1,
      pg_role: 'rol_visitante',
    });

    const forbiddenAuditRes = await fetch(`${baseUrl}/auth/auditoria`, {
      headers: { Authorization: `Bearer ${visitorToken}` },
    });
    assert.equal(forbiddenAuditRes.status, 403);

    const forbiddenRes = await fetch(`${baseUrl}/incidencias/1/verificar`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${visitorToken}`,
      },
      body: JSON.stringify({ aprobar: true }),
    });
    assert.equal(forbiddenRes.status, 403);

    const futureDateRes = await fetch(`${baseUrl}/incidencias`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${visitorToken}`,
      },
      body: JSON.stringify({
        nivel_de_severidad: 'medio',
        narrativa: 'Prueba fecha futura',
        fecha_deteccion: '2099-01-01',
        hora_deteccion: '10:00:00',
        fecha_estimada_resolucion: '2099-01-05',
        id_via: 1,
      }),
    });
    assert.equal(futureDateRes.status, 400);
    const futureBody = await futureDateRes.json();
    assert.match(futureBody.error?.message ?? futureBody.error, /fecha_deteccion/);
  });

  it('POST /api/evaluaciones con calificación inválida (RD9 = 9) responde 400 antes de tocar BD', async () => {
    const visitorToken = signToken({
      rol: 'visitante',
      identificador: 'cédula:18456321',
      id_visitante: 1,
      pg_role: 'rol_visitante',
    });

    const evalRes = await fetch(`${baseUrl}/evaluaciones`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${visitorToken}`,
      },
      body: JSON.stringify({
        calificacion: 9,
        seguridad_percibida: 4,
        opinion: 'Prueba RD9',
        id_estado_ruta: 1,
        id_municipio_ruta: 1,
        id_ruta: 1,
      }),
    });
    assert.equal(evalRes.status, 400);
    const body = await evalRes.json();
    assert.match(body.error?.message ?? body.error, /RD9/);
  });

  it('Helpers y endpoints de /api/reportes respetan el catálogo por rol (RG-01..05 y RC-01..05)', async () => {
    assert.equal(maskDocument('cédula', '18456321'), 'cédula ****6321');
    assert.equal(
      calcularSemaforoCupo({ diasRestantes: 5, ocupacionPct: 40, cupoDisponible: 5 }),
      'Rojo'
    );
    assert.equal(
      calcularSemaforoCupo({ diasRestantes: 20, ocupacionPct: 82, cupoDisponible: 4, ventanaDias: 45, umbralOcupacion: 80 }),
      'Amarillo'
    );
    assert.equal(
      calcularSemaforoCupo({ diasRestantes: 90, ocupacionPct: 30, cupoDisponible: 10, ventanaDias: 45, umbralOcupacion: 80 }),
      'Verde'
    );

    assert.equal(getCatalogoForRole('guia').length, 5);
    assert.equal(getCatalogoForRole('comercio_aliado').length, 5);
    assert.equal(getCatalogoForRole('administrador').length, 10);

    const adminToken = signToken({
      rol: 'administrador',
      identificador: 'ADMIN-RV-01',
      pg_role: 'rol_administrador',
    });
    const guiaToken = signToken({
      rol: 'guia',
      identificador: 'RTN-0012345|LIC-2019-0456',
      id_guia: 1,
      pg_role: 'rol_guia',
    });
    const visitorToken = signToken({
      rol: 'visitante',
      identificador: 'cédula:18456321',
      id_visitante: 1,
      pg_role: 'rol_visitante',
    });

    const okAdmin = await fetch(`${baseUrl}/reportes`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(okAdmin.status, 200);
    const catBody = await okAdmin.json();
    assert.equal(catBody.data.length, 10);

    const forbiddenVisitor = await fetch(`${baseUrl}/reportes`, {
      headers: { Authorization: `Bearer ${visitorToken}` },
    });
    assert.equal(forbiddenVisitor.status, 403);

    const forbiddenCrossRole = await fetch(`${baseUrl}/reportes/RC-01`, {
      headers: { Authorization: `Bearer ${guiaToken}` },
    });
    assert.equal(forbiddenCrossRole.status, 403);

    const notFoundRep = await fetch(`${baseUrl}/reportes/NOEXISTE`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(notFoundRep.status, 404);
  });
});
