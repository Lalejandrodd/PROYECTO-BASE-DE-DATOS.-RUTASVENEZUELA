// backend/src/controllers/paradas.controller.js | Autor: Lilian | Equipo 9 - RutasVenezuela
// PARADA_TRASBORDO (R18) con instalaciones (R19), vías (R20), hitos cercanos (R21) y trasbordos (R22).
// RF-35 a RF-40 y RF-44. Regla de negocio principal: RT2.
import { query, withTransaction } from '../config/db.js';
import {
  ok, created, noContent, badRequest, notFoundError, conflict, idCompuesto,
} from '../utils/http.js';
import {
  MODALIDADES, ESTADOS_PARADA, INSTALACIONES, texto, unoDe, numero, hora,
} from '../utils/dominios.js';

// apta_trasbordo = RT2: ninguna de sus vías está en "cierre total".
const SELECT_PARADA = `
  SELECT p.codigo_oficial, p.nombre_parada, p.modalidad_transporte, p.tarifa_basica, p.capac_maxima,
         p.frecuencia_paso_min, p.accesibilidad_parada, p.latitud_parada, p.longitud_parada,
         p.elevacion_parada,
         to_char(p.hora_apertura_parada, 'HH24:MI') AS hora_apertura_parada,
         to_char(p.hora_cierre_parada, 'HH24:MI')   AS hora_cierre_parada,
         p.estado_parada, p.tiene_estacionamiento,
         p.id_estado, p.id_municipio, p.id_parroquia,
         pq.nombre_parroquia, m.nombre_municipio, e.nombre_estado,
         COALESCE((SELECT json_agg(i.instalaciones ORDER BY i.instalaciones)
                     FROM parada_instalaciones i WHERE i.codigo_oficial = p.codigo_oficial), '[]') AS instalaciones,
         COALESCE((SELECT json_agg(json_build_object('id_via', v.id_via, 'nombre_via', v.nombre_via,
                                                     'estado_transitabilidad', v.estado_transitabilidad)
                                   ORDER BY v.nombre_via)
                     FROM se_ubica_en s JOIN via v ON v.id_via = s.id_via
                    WHERE s.codigo_oficial = p.codigo_oficial), '[]') AS vias,
         NOT EXISTS (SELECT 1 FROM se_ubica_en s JOIN via v ON v.id_via = s.id_via
                      WHERE s.codigo_oficial = p.codigo_oficial
                        AND v.estado_transitabilidad = 'cierre total') AS apta_trasbordo
    FROM parada_trasbordo p
    JOIN parroquia pq ON (pq.id_estado, pq.id_municipio, pq.id_parroquia) = (p.id_estado, p.id_municipio, p.id_parroquia)
    JOIN municipio m  ON (m.id_estado, m.id_municipio) = (p.id_estado, p.id_municipio)
    JOIN estado e     ON e.id_estado = p.id_estado`;

const leerCodigo = (codigo) => String(codigo ?? '').trim().toUpperCase();

function validarParada(b, { esNueva }) {
  const errores = [];
  if (esNueva) texto(errores, b.codigo_oficial, 'codigo_oficial', 20);
  texto(errores, b.nombre_parada, 'nombre_parada', 120);
  numero(errores, b.capac_maxima, 'capac_maxima', { minExclusivo: 0, entero: true });           // RD6
  unoDe(errores, b.modalidad_transporte, 'modalidad_transporte', MODALIDADES);                 // RD6
  numero(errores, b.tarifa_basica, 'tarifa_basica', { min: 0 });                                 // RD6
  texto(errores, b.accesibilidad_parada, 'accesibilidad_parada', 50);
  numero(errores, b.latitud_parada, 'latitud_parada', { min: -90, max: 90 });                    // RD2
  numero(errores, b.longitud_parada, 'longitud_parada', { min: -180, max: 180 });                // RD2
  numero(errores, b.elevacion_parada, 'elevacion_parada');
  hora(errores, b.hora_apertura_parada, 'hora_apertura_parada');
  hora(errores, b.hora_cierre_parada, 'hora_cierre_parada');
  if (b.hora_apertura_parada && b.hora_cierre_parada && b.hora_apertura_parada >= b.hora_cierre_parada) {
    errores.push('La hora de apertura debe ser anterior a la de cierre (RD12).');
  }
  unoDe(errores, b.estado_parada, 'estado_parada', ESTADOS_PARADA);                             // RD6
  numero(errores, b.frecuencia_paso_min, 'frecuencia_paso_min', { minExclusivo: 0, entero: true }); // RD6
  if (typeof b.tiene_estacionamiento !== 'boolean') errores.push('tiene_estacionamiento debe ser true o false.');
  ['id_estado', 'id_municipio', 'id_parroquia'].forEach((c) => numero(errores, b[c], c, { min: 1, entero: true }));
  if (!Array.isArray(b.instalaciones)) errores.push('instalaciones debe ser una lista (puede estar vacía).');
  else b.instalaciones.forEach((i) => unoDe(errores, i, `La instalación "${i}"`, INSTALACIONES));
  // Toda parada se ubica en al menos una vía (SE_UBICA_EN es (1,n) del lado de la parada en el ERE V1.1)
  if (!Array.isArray(b.vias) || b.vias.length === 0) errores.push('vias debe tener al menos un id_via.');
  return errores;
}

// RT2 al agregar trasbordos: la parada no puede estar en una vía con cierre total.
async function verificarParadaAptaRT2(db, codigo) {
  const { rows } = await db.query(`
    SELECT v.nombre_via FROM se_ubica_en s JOIN via v ON v.id_via = s.id_via
     WHERE s.codigo_oficial = $1 AND v.estado_transitabilidad = 'cierre total'`, [codigo]);
  if (rows.length > 0) {
    throw conflict(`La parada no puede ser de transbordo porque su vía "${rows[0].nombre_via}" tiene cierre total (RT2).`);
  }
}

// RT2 al cambiar las vías de una parada que ya es transbordo de alguna ruta.
async function verificarViasRT2(db, codigo, idsVias) {
  const { rows: [{ es_trasbordo }] } = await db.query(
    'SELECT EXISTS (SELECT 1 FROM transborda_en WHERE codigo_oficial = $1) AS es_trasbordo', [codigo]);
  if (!es_trasbordo) return;
  const { rows } = await db.query(
    `SELECT nombre_via FROM via WHERE id_via = ANY($1::int[]) AND estado_transitabilidad = 'cierre total'`,
    [idsVias]);
  if (rows.length > 0) {
    throw conflict(`La parada es transbordo de una ruta y no puede ubicarse en "${rows[0].nombre_via}", que tiene cierre total (RT2).`);
  }
}

async function guardarHijos(client, codigo, b) {
  await client.query('DELETE FROM parada_instalaciones WHERE codigo_oficial = $1', [codigo]);
  for (const inst of new Set(b.instalaciones)) {
    await client.query('INSERT INTO parada_instalaciones (codigo_oficial, instalaciones) VALUES ($1, $2)', [codigo, inst]);
  }
  const vias = [...new Set(b.vias.map(Number))];
  await verificarViasRT2(client, codigo, vias);
  await client.query('DELETE FROM se_ubica_en WHERE codigo_oficial = $1', [codigo]);
  for (const idVia of vias) {
    await client.query('INSERT INTO se_ubica_en (codigo_oficial, id_via) VALUES ($1, $2)', [codigo, idVia]);
  }
}

const valoresParada = (codigo, b) => [
  codigo, b.nombre_parada.trim(), b.capac_maxima, b.modalidad_transporte, b.tarifa_basica,
  b.accesibilidad_parada.trim(), b.latitud_parada, b.longitud_parada, b.elevacion_parada,
  b.hora_apertura_parada, b.hora_cierre_parada, b.estado_parada, b.frecuencia_paso_min,
  b.tiene_estacionamiento, b.id_estado, b.id_municipio, b.id_parroquia,
];

async function buscarParada(codigo) {
  const { rows } = await query(`${SELECT_PARADA} WHERE p.codigo_oficial = $1`, [codigo]);
  if (rows.length === 0) throw notFoundError('Parada no encontrada.');
  return rows[0];
}

// GET /api/paradas?q=&modalidad=&estado=&accesibilidad=&id_estado=&id_municipio=&id_parroquia=&solo_aptas=true  (RF-36)
export async function listarParadas(req, res) {
  const { q, modalidad, estado, accesibilidad, id_estado, id_municipio, id_parroquia, solo_aptas } = req.query;
  const conds = [];
  const params = [];
  // agregar(valor, sql): guarda el valor como $n y pone ese $n en cada "?" del pedazo de SQL
  const agregar = (valor, sql) => { params.push(valor); conds.push(sql.replaceAll('?', `$${params.length}`)); };
  if (q)             agregar(q, `(x.codigo_oficial ILIKE '%' || ? || '%' OR x.nombre_parada ILIKE '%' || ? || '%')`);
  if (modalidad)     agregar(modalidad, 'x.modalidad_transporte = ?');
  if (estado)        agregar(estado, 'x.estado_parada = ?');
  if (accesibilidad) agregar(accesibilidad, `x.accesibilidad_parada ILIKE '%' || ? || '%'`);
  if (id_estado)     agregar(Number(id_estado), 'x.id_estado = ?');
  if (id_municipio)  agregar(Number(id_municipio), 'x.id_municipio = ?');
  if (id_parroquia)  agregar(Number(id_parroquia), 'x.id_parroquia = ?');
  if (solo_aptas === 'true') conds.push('x.apta_trasbordo');
  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
  const { rows } = await query(`SELECT * FROM (${SELECT_PARADA}) AS x ${where} ORDER BY x.nombre_parada`, params);
  ok(res, rows, { total: rows.length });
}

// GET /api/paradas/por-ruta?id_estado=&id_municipio=&id_ruta=&incluir_no_aptas=true
// Paradas de transbordo de una ruta en orden. Por RT2 no se ofrecen las que están en una vía cerrada.
export async function paradasPorRuta(req, res) {
  const ids = ['id_estado', 'id_municipio', 'id_ruta'].map((c) => Number(req.query[c]));
  if (ids.some((n) => !Number.isInteger(n) || n < 1)) throw badRequest('Indica id_estado, id_municipio e id_ruta.');
  const filtro = req.query.incluir_no_aptas === 'true' ? '' : 'AND x.apta_trasbordo';
  const { rows } = await query(`
    SELECT x.*, t.orden_trasbordo
      FROM (${SELECT_PARADA}) AS x
      JOIN transborda_en t ON t.codigo_oficial = x.codigo_oficial
     WHERE (t.id_estado, t.id_municipio, t.id_ruta) = ($1, $2, $3) ${filtro}
     ORDER BY t.orden_trasbordo`, ids);
  ok(res, rows, { total: rows.length });
}

// GET /api/paradas/rutas-con-trasbordo — rutas que tienen al menos una parada de transbordo (para el selector)
export async function rutasConTrasbordo(req, res) {
  const { rows } = await query(`
    SELECT r.id_estado, r.id_municipio, r.id_ruta, r.nombre_ruta, m.nombre_municipio, e.nombre_estado,
           COUNT(*)::int AS total_paradas
      FROM transborda_en t
      JOIN ruta r      ON (r.id_estado, r.id_municipio, r.id_ruta) = (t.id_estado, t.id_municipio, t.id_ruta)
      JOIN municipio m ON (m.id_estado, m.id_municipio) = (r.id_estado, r.id_municipio)
      JOIN estado e    ON e.id_estado = r.id_estado
     GROUP BY r.id_estado, r.id_municipio, r.id_ruta, r.nombre_ruta, m.nombre_municipio, e.nombre_estado
     ORDER BY e.nombre_estado, r.nombre_ruta`);
  ok(res, rows, { total: rows.length });
}

// GET /api/paradas/hitos-con-paradas — hitos que tienen al menos una parada cercana (para el selector)
export async function hitosConParadas(req, res) {
  const { rows } = await query(`
    SELECT h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito, h.nombre_hito, e.nombre_estado,
           COUNT(*)::int AS total_paradas
      FROM cercana_a c
      JOIN hito h   ON (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito)
                     = (c.id_estado, c.id_municipio, c.id_parroquia, c.id_hito)
      JOIN estado e ON e.id_estado = h.id_estado
     GROUP BY h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito, h.nombre_hito, e.nombre_estado
     ORDER BY e.nombre_estado, h.nombre_hito`);
  ok(res, rows, { total: rows.length });
}

// GET /api/paradas/cercanas-a-hito/:idHito   (idHito = "estado-municipio-parroquia-hito")
export async function paradasCercanasAHito(req, res) {
  const ids = idCompuesto(req.params.idHito, 4, 'id del hito');
  const filtro = req.query.incluir_no_aptas === 'true' ? '' : 'AND x.apta_trasbordo';
  const { rows } = await query(`
    SELECT x.*, c.distancia
      FROM (${SELECT_PARADA}) AS x
      JOIN cercana_a c ON c.codigo_oficial = x.codigo_oficial
     WHERE (c.id_estado, c.id_municipio, c.id_parroquia, c.id_hito) = ($1, $2, $3, $4) ${filtro}
     ORDER BY c.distancia`, ids);
  ok(res, rows, { total: rows.length });
}

// GET /api/paradas/:codigo  — ficha completa con hitos cercanos y rutas donde es transbordo
export async function obtenerParada(req, res) {
  const codigo = leerCodigo(req.params.codigo);
  const parada = await buscarParada(codigo);
  const { rows: hitos } = await query(`
    SELECT c.id_estado, c.id_municipio, c.id_parroquia, c.id_hito, h.nombre_hito, c.distancia
      FROM cercana_a c
      JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito)
                   = (c.id_estado, c.id_municipio, c.id_parroquia, c.id_hito)
     WHERE c.codigo_oficial = $1 ORDER BY c.distancia`, [codigo]);
  const { rows: rutas } = await query(`
    SELECT t.id_estado, t.id_municipio, t.id_ruta, r.nombre_ruta, t.orden_trasbordo
      FROM transborda_en t
      JOIN ruta r ON (r.id_estado, r.id_municipio, r.id_ruta) = (t.id_estado, t.id_municipio, t.id_ruta)
     WHERE t.codigo_oficial = $1 ORDER BY r.nombre_ruta`, [codigo]);
  ok(res, { ...parada, hitos_cercanos: hitos, rutas_trasbordo: rutas });
}

// POST /api/paradas   (RF-35) — la parada con sus instalaciones y sus vías, todo junto
export async function crearParada(req, res) {
  const b = req.body;
  const errores = validarParada(b, { esNueva: true });
  if (errores.length) throw badRequest('Revisa los datos de la parada.', errores);
  const codigo = leerCodigo(b.codigo_oficial);

  await withTransaction(async (client) => {
    await client.query(`
      INSERT INTO parada_trasbordo (codigo_oficial, nombre_parada, capac_maxima, modalidad_transporte,
        tarifa_basica, accesibilidad_parada, latitud_parada, longitud_parada, elevacion_parada,
        hora_apertura_parada, hora_cierre_parada, estado_parada, frecuencia_paso_min,
        tiene_estacionamiento, id_estado, id_municipio, id_parroquia)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`, valoresParada(codigo, b));
    await guardarHijos(client, codigo, b);
  });
  created(res, await buscarParada(codigo));
}

// PUT /api/paradas/:codigo   (RF-37, RF-38) — reemplaza datos, instalaciones y vías
export async function actualizarParada(req, res) {
  const codigo = leerCodigo(req.params.codigo);
  const b = req.body;
  const errores = validarParada(b, { esNueva: false });
  if (errores.length) throw badRequest('Revisa los datos de la parada.', errores);

  await withTransaction(async (client) => {
    const { rowCount } = await client.query(`
      UPDATE parada_trasbordo SET nombre_parada = $2, capac_maxima = $3, modalidad_transporte = $4,
        tarifa_basica = $5, accesibilidad_parada = $6, latitud_parada = $7, longitud_parada = $8,
        elevacion_parada = $9, hora_apertura_parada = $10, hora_cierre_parada = $11, estado_parada = $12,
        frecuencia_paso_min = $13, tiene_estacionamiento = $14, id_estado = $15, id_municipio = $16,
        id_parroquia = $17
       WHERE codigo_oficial = $1`, valoresParada(codigo, b));
    if (rowCount === 0) throw notFoundError('Parada no encontrada.');
    await guardarHijos(client, codigo, b);
  });
  ok(res, await buscarParada(codigo));
}

// PATCH /api/paradas/:codigo/estado  { estado_parada }   (RF-37: administrador o institución)
export async function cambiarEstadoParada(req, res) {
  const codigo = leerCodigo(req.params.codigo);
  const errores = [];
  unoDe(errores, req.body.estado_parada, 'estado_parada', ESTADOS_PARADA);
  if (errores.length) throw badRequest('Estado de parada inválido.', errores);
  const { rowCount } = await query(
    'UPDATE parada_trasbordo SET estado_parada = $2 WHERE codigo_oficial = $1', [codigo, req.body.estado_parada]);
  if (rowCount === 0) throw notFoundError('Parada no encontrada.');
  ok(res, await buscarParada(codigo));
}

// DELETE /api/paradas/:codigo   (RF-40) — instalaciones, vías, hitos cercanos y trasbordos se borran en cascada
export async function eliminarParada(req, res) {
  const codigo = leerCodigo(req.params.codigo);
  const { rowCount } = await query('DELETE FROM parada_trasbordo WHERE codigo_oficial = $1', [codigo]);
  if (rowCount === 0) throw notFoundError('Parada no encontrada.');
  noContent(res);
}

// PUT /api/paradas/:codigo/hitos-cercanos/:idHito  { distancia }   (RF-39: asocia o corrige la distancia)
export async function guardarHitoCercano(req, res) {
  const codigo = leerCodigo(req.params.codigo);
  const [ie, im, ip, ih] = idCompuesto(req.params.idHito, 4, 'id del hito');
  const errores = [];
  numero(errores, req.body.distancia, 'distancia', { min: 0 }); // RD13
  if (errores.length) throw badRequest('Distancia inválida.', errores);
  await query(`
    INSERT INTO cercana_a (codigo_oficial, id_estado, id_municipio, id_parroquia, id_hito, distancia)
    VALUES ($1, $2, $3, $4, $5, $6)
    ON CONFLICT (codigo_oficial, id_estado, id_municipio, id_parroquia, id_hito)
    DO UPDATE SET distancia = EXCLUDED.distancia`, [codigo, ie, im, ip, ih, req.body.distancia]);
  ok(res, { codigo_oficial: codigo, id_estado: ie, id_municipio: im, id_parroquia: ip, id_hito: ih,
    distancia: Number(req.body.distancia) });
}

// DELETE /api/paradas/:codigo/hitos-cercanos/:idHito   (RF-39: desasociar)
export async function quitarHitoCercano(req, res) {
  const codigo = leerCodigo(req.params.codigo);
  const ids = idCompuesto(req.params.idHito, 4, 'id del hito');
  const { rowCount } = await query(`
    DELETE FROM cercana_a
     WHERE codigo_oficial = $1 AND (id_estado, id_municipio, id_parroquia, id_hito) = ($2, $3, $4, $5)`,
  [codigo, ...ids]);
  if (rowCount === 0) throw notFoundError('Ese hito no estaba asociado a la parada.');
  noContent(res);
}

// POST /api/paradas/:codigo/trasbordos  { id_estado, id_municipio, id_ruta, orden_trasbordo }   (RF-44, RT2, RR4)
export async function agregarTrasbordo(req, res) {
  const codigo = leerCodigo(req.params.codigo);
  const b = req.body;
  const errores = [];
  ['id_estado', 'id_municipio', 'id_ruta'].forEach((c) => numero(errores, b[c], c, { min: 1, entero: true }));
  numero(errores, b.orden_trasbordo, 'orden_trasbordo', { min: 1, entero: true });
  if (errores.length) throw badRequest('Revisa los datos del trasbordo.', errores);

  await withTransaction(async (client) => {
    await verificarParadaAptaRT2(client, codigo);
    // Si el orden ya está ocupado en esa ruta, PostgreSQL responde 23505 (RR4) y errorHandler da 409.
    await client.query(`
      INSERT INTO transborda_en (codigo_oficial, id_estado, id_municipio, id_ruta, orden_trasbordo)
      VALUES ($1, $2, $3, $4, $5)`, [codigo, b.id_estado, b.id_municipio, b.id_ruta, b.orden_trasbordo]);
  });
  created(res, { codigo_oficial: codigo, id_estado: b.id_estado, id_municipio: b.id_municipio,
    id_ruta: b.id_ruta, orden_trasbordo: b.orden_trasbordo });
}

// DELETE /api/paradas/:codigo/trasbordos/:idRuta   (idRuta = "estado-municipio-ruta")
export async function quitarTrasbordo(req, res) {
  const codigo = leerCodigo(req.params.codigo);
  const ids = idCompuesto(req.params.idRuta, 3, 'id de la ruta');
  const { rowCount } = await query(`
    DELETE FROM transborda_en
     WHERE codigo_oficial = $1 AND (id_estado, id_municipio, id_ruta) = ($2, $3, $4)`, [codigo, ...ids]);
  if (rowCount === 0) throw notFoundError('La parada no es transbordo de esa ruta.');
  noContent(res);
}
