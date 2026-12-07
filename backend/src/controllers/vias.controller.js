// backend/src/controllers/vias.controller.js | Autor: Lilian | Equipo 9 - RutasVenezuela
// CRUD de VIA (R14), sus modos de recorrido (R15) y sus conexiones (R16). RF-28 a RF-34.
// Las reglas RD5 y RT2 las hace cumplir la base de datos con triggers; aquí solo se validan
// los datos del formulario para dar mensajes claros antes de llegar a la base.
import { query, withTransaction } from '../config/db.js';
import { ok, created, noContent, badRequest, notFoundError } from '../utils/http.js';
import {
  TIPOS_INFRAESTRUCTURA, ESTADOS_TRANSITABILIDAD, MODOS_RECORRIDO, texto, unoDe,
} from '../utils/dominios.js';

// La vista v_vias_publico (14_triggers_views_lilian.sql) arma cada vía con sus modos,
// sus conexiones y cuántas paradas tiene.
const SELECT_VIA = 'SELECT * FROM v_vias_publico v';

const leerId = (valor) => {
  const id = Number(valor);
  if (!Number.isInteger(id) || id < 1) throw badRequest('El id de la vía debe ser un número entero positivo.');
  return id;
};

// Revisa los datos de una vía y devuelve la lista de errores (vacía si todo está bien).
function validarVia(b) {
  const errores = [];
  texto(errores, b.nombre_via, 'nombre_via', 100);
  unoDe(errores, b.tipo_de_infraestructura, 'tipo_de_infraestructura', TIPOS_INFRAESTRUCTURA); // RD5
  texto(errores, b.condiciones_de_terreno, 'condiciones_de_terreno', 150);
  texto(errores, b.tridimensionalidad, 'tridimensionalidad', 100);
  unoDe(errores, b.estado_transitabilidad, 'estado_transitabilidad', ESTADOS_TRANSITABILIDAD); // RD5b
  // RD5: toda vía permite al menos un modo de recorrido, y cada modo es de la lista
  if (!Array.isArray(b.modos_de_recorrido) || b.modos_de_recorrido.length === 0) {
    errores.push('Elige al menos un modo de recorrido.');
  } else {
    b.modos_de_recorrido.forEach((m) => unoDe(errores, m, `El modo "${m}"`, MODOS_RECORRIDO));
  }
  return errores;
}

async function guardarModos(client, idVia, modos) {
  await client.query('DELETE FROM via_modos_de_recorrido WHERE id_via = $1', [idVia]);
  for (const modo of new Set(modos)) {
    await client.query(
      'INSERT INTO via_modos_de_recorrido (id_via, modos_de_recorrido) VALUES ($1, $2)', [idVia, modo]);
  }
}

// GET /api/vias?nombre=&tipo=&estado=&modo=   (RF-29)
export async function listarVias(req, res) {
  const { nombre, tipo, estado, modo } = req.query;
  const conds = [];
  const params = [];
  if (nombre) { params.push(nombre); conds.push(`v.nombre_via ILIKE '%' || $${params.length} || '%'`); }
  if (tipo)   { params.push(tipo);   conds.push(`v.tipo_de_infraestructura = $${params.length}`); }
  if (estado) { params.push(estado); conds.push(`v.estado_transitabilidad = $${params.length}`); }
  if (modo)   {
    params.push(modo);
    conds.push(`EXISTS (SELECT 1 FROM via_modos_de_recorrido mm
                         WHERE mm.id_via = v.id_via AND mm.modos_de_recorrido = $${params.length})`);
  }
  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
  const { rows } = await query(`${SELECT_VIA} ${where} ORDER BY v.nombre_via`, params);
  ok(res, rows, { total: rows.length });
}

// GET /api/vias/:id
export async function obtenerVia(req, res) {
  const id = leerId(req.params.id);
  const { rows } = await query(`${SELECT_VIA} WHERE v.id_via = $1`, [id]);
  if (rows.length === 0) throw notFoundError('Vía no encontrada.');
  ok(res, rows[0]);
}

// POST /api/vias   (RF-28)
export async function crearVia(req, res) {
  const b = req.body;
  const errores = validarVia(b);
  if (errores.length) throw badRequest('Revisa los datos de la vía.', errores);

  const idVia = await withTransaction(async (client) => {
    const { rows: [nueva] } = await client.query(`
      INSERT INTO via (nombre_via, tipo_de_infraestructura, condiciones_de_terreno,
                       tridimensionalidad, estado_transitabilidad)
      VALUES ($1, $2, $3, $4, $5) RETURNING id_via`,
    [b.nombre_via.trim(), b.tipo_de_infraestructura, b.condiciones_de_terreno.trim(),
      b.tridimensionalidad.trim(), b.estado_transitabilidad]);
    await guardarModos(client, nueva.id_via, b.modos_de_recorrido);
    return nueva.id_via;
  });

  const { rows } = await query(`${SELECT_VIA} WHERE v.id_via = $1`, [idVia]);
  created(res, rows[0]);
}

// PUT /api/vias/:id   (RF-30) — reemplaza todos los datos y los modos
export async function actualizarVia(req, res) {
  const id = leerId(req.params.id);
  const b = req.body;
  const errores = validarVia(b);
  if (errores.length) throw badRequest('Revisa los datos de la vía.', errores);

  await withTransaction(async (client) => {
    const { rowCount } = await client.query(`
      UPDATE via SET nombre_via = $2, tipo_de_infraestructura = $3, condiciones_de_terreno = $4,
                     tridimensionalidad = $5, estado_transitabilidad = $6
       WHERE id_via = $1`,
    [id, b.nombre_via.trim(), b.tipo_de_infraestructura, b.condiciones_de_terreno.trim(),
      b.tridimensionalidad.trim(), b.estado_transitabilidad]);
    if (rowCount === 0) throw notFoundError('Vía no encontrada.');
    await guardarModos(client, id, b.modos_de_recorrido);
  });

  const { rows } = await query(`${SELECT_VIA} WHERE v.id_via = $1`, [id]);
  ok(res, rows[0]);
}

// PATCH /api/vias/:id/transitabilidad  { estado_transitabilidad }   (RF-31: administrador o institución)
// Lo hace el procedimiento almacenado sp_lilian_cambiar_transitabilidad; si la vía tiene paradas de
// trasbordo y se intenta cerrar totalmente, el trigger de RT2 lo impide y errorHandler responde 409.
export async function cambiarTransitabilidad(req, res) {
  const id = leerId(req.params.id);
  const { estado_transitabilidad: estado } = req.body;
  const errores = [];
  unoDe(errores, estado, 'estado_transitabilidad', ESTADOS_TRANSITABILIDAD);
  if (errores.length) throw badRequest('Estado de transitabilidad inválido.', errores);

  await query('CALL sp_lilian_cambiar_transitabilidad($1, $2)', [id, estado]);

  const { rows } = await query(`${SELECT_VIA} WHERE v.id_via = $1`, [id]);
  ok(res, rows[0]);
}

// DELETE /api/vias/:id   (RF-32)
// Si una incidencia apunta a la vía, PostgreSQL lo impide y errorHandler responde 409.
// Si alguna parada quedaría sin vías, el trigger de participación total también lo impide.
export async function eliminarVia(req, res) {
  const id = leerId(req.params.id);
  const { rowCount } = await query('DELETE FROM via WHERE id_via = $1', [id]);
  if (rowCount === 0) throw notFoundError('Vía no encontrada.');
  noContent(res);
}

// POST /api/vias/:id/conexiones  { id_via_siguiente }   (RF-33)
export async function conectarVias(req, res) {
  const anterior = leerId(req.params.id);
  const siguiente = leerId(req.body.id_via_siguiente);
  if (anterior === siguiente) throw badRequest('Una vía no puede conectarse consigo misma.');
  await query('INSERT INTO conecta (id_via_anterior, id_via_siguiente) VALUES ($1, $2)', [anterior, siguiente]);
  created(res, { id_via_anterior: anterior, id_via_siguiente: siguiente });
}

// DELETE /api/vias/:id/conexiones/:idSiguiente   (RF-34)
export async function desconectarVias(req, res) {
  const anterior = leerId(req.params.id);
  const siguiente = leerId(req.params.idSiguiente);
  const { rowCount } = await query(
    'DELETE FROM conecta WHERE id_via_anterior = $1 AND id_via_siguiente = $2', [anterior, siguiente]);
  if (rowCount === 0) throw notFoundError('Esa conexión no existe.');
  noContent(res);
}