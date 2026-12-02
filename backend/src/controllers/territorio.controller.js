// backend/src/controllers/territorio.controller.js
import { query } from '../config/db.js';
import { asyncHandler, ok, created, badRequest, notFoundError, conflict } from '../utils/http.js';

export const getEstados = asyncHandler(async (_req, res) => {
  const { rows } = await query(`
    SELECT e.id_estado,
           e.nombre_estado,
           COUNT(DISTINCT m.id_municipio)::int AS municipios,
           COUNT(DISTINCT p.id_parroquia)::int AS parroquias
      FROM estado e
      LEFT JOIN municipio m USING (id_estado)
      LEFT JOIN parroquia p USING (id_estado, id_municipio)
     GROUP BY e.id_estado
     ORDER BY e.nombre_estado
  `);
  ok(res, rows);
});

export const createEstado = asyncHandler(async (req, res) => {
  const nombre = req.body.nombre_estado?.trim();
  if (!nombre) throw badRequest('Se requiere nombre_estado.');
  const { rows: dup } = await query('SELECT 1 FROM estado WHERE LOWER(nombre_estado) = LOWER($1)', [nombre]);
  if (dup.length > 0) throw conflict('Ya existe un estado con ese nombre.');
  const { rows: [row] } = await query(
    'INSERT INTO estado (nombre_estado) VALUES ($1) RETURNING *',
    [nombre]
  );
  created(res, row);
});

export const updateEstado = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const nombre = req.body.nombre_estado?.trim();
  if (!nombre) throw badRequest('Se requiere nombre_estado.');
  const { rows: [row] } = await query(
    'UPDATE estado SET nombre_estado = $2 WHERE id_estado = $1 RETURNING *',
    [id, nombre]
  );
  if (!row) throw notFoundError('Estado no encontrado.');
  ok(res, row);
});

export const deleteEstado = asyncHandler(async (req, res) => {
  const { rowCount } = await query('DELETE FROM estado WHERE id_estado = $1', [Number(req.params.id)]);
  if (rowCount === 0) throw notFoundError('Estado no encontrado.');
  ok(res, { eliminado: true, id_estado: Number(req.params.id) });
});

export const getMunicipios = asyncHandler(async (req, res) => {
  const { id_estado } = req.query;
  const cond = id_estado ? 'WHERE m.id_estado = $1' : '';
  const params = id_estado ? [Number(id_estado)] : [];
  const { rows } = await query(`
    SELECT m.id_estado, m.id_municipio, m.nombre_municipio,
           e.nombre_estado,
           COUNT(DISTINCT p.id_parroquia)::int AS parroquias
      FROM municipio m
      JOIN estado e USING (id_estado)
      LEFT JOIN parroquia p USING (id_estado, id_municipio)
     ${cond}
     GROUP BY m.id_estado, m.id_municipio, m.nombre_municipio, e.nombre_estado
     ORDER BY e.nombre_estado, m.nombre_municipio
  `, params);
  ok(res, rows);
});

export const createMunicipio = asyncHandler(async (req, res) => {
  const id_estado = Number(req.body.id_estado);
  const nombre = req.body.nombre_municipio?.trim();
  if (!id_estado || !nombre) throw badRequest('Se requieren id_estado y nombre_municipio.');
  const { rows: dup } = await query(
    'SELECT 1 FROM municipio WHERE id_estado = $1 AND LOWER(nombre_municipio) = LOWER($2)',
    [id_estado, nombre]
  );
  if (dup.length > 0) throw conflict('Ya existe un municipio con ese nombre en el estado.');
  const { rows: [row] } = await query(
    'INSERT INTO municipio (id_estado, nombre_municipio) VALUES ($1, $2) RETURNING *',
    [id_estado, nombre]
  );
  created(res, row);
});

export const updateMunicipio = asyncHandler(async (req, res) => {
  const id_estado = Number(req.params.id_estado);
  const id_municipio = Number(req.params.id_municipio);
  const nombre = req.body.nombre_municipio?.trim();
  if (!nombre) throw badRequest('Se requiere nombre_municipio.');
  const { rows: [row] } = await query(
    'UPDATE municipio SET nombre_municipio = $3 WHERE id_estado = $1 AND id_municipio = $2 RETURNING *',
    [id_estado, id_municipio, nombre]
  );
  if (!row) throw notFoundError('Municipio no encontrado.');
  ok(res, row);
});

export const deleteMunicipio = asyncHandler(async (req, res) => {
  const { rowCount } = await query(
    'DELETE FROM municipio WHERE id_estado = $1 AND id_municipio = $2',
    [Number(req.params.id_estado), Number(req.params.id_municipio)]
  );
  if (rowCount === 0) throw notFoundError('Municipio no encontrado.');
  ok(res, { eliminado: true, id_estado: Number(req.params.id_estado), id_municipio: Number(req.params.id_municipio) });
});

export const getParroquias = asyncHandler(async (req, res) => {
  const { id_estado, id_municipio } = req.query;
  const conds = [];
  const params = [];
  if (id_estado) { params.push(Number(id_estado)); conds.push(`p.id_estado = $${params.length}`); }
  if (id_municipio) { params.push(Number(id_municipio)); conds.push(`p.id_municipio = $${params.length}`); }
  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
  const { rows } = await query(`
    SELECT p.id_estado, p.id_municipio, p.id_parroquia, p.nombre_parroquia,
           m.nombre_municipio, e.nombre_estado,
           COUNT(DISTINCT h.id_hito)::int AS hitos
      FROM parroquia p
      JOIN municipio m USING (id_estado, id_municipio)
      JOIN estado e    USING (id_estado)
      LEFT JOIN hito h USING (id_estado, id_municipio, id_parroquia)
     ${where}
     GROUP BY p.id_estado, p.id_municipio, p.id_parroquia, p.nombre_parroquia,
              m.nombre_municipio, e.nombre_estado
     ORDER BY e.nombre_estado, m.nombre_municipio, p.nombre_parroquia
  `, params);
  ok(res, rows);
});

export const createParroquia = asyncHandler(async (req, res) => {
  const id_estado = Number(req.body.id_estado);
  const id_municipio = Number(req.body.id_municipio);
  const nombre = req.body.nombre_parroquia?.trim();
  if (!id_estado || !id_municipio || !nombre) {
    throw badRequest('Se requieren id_estado, id_municipio y nombre_parroquia.');
  }
  const { rows: dup } = await query(
    'SELECT 1 FROM parroquia WHERE id_estado = $1 AND id_municipio = $2 AND LOWER(nombre_parroquia) = LOWER($3)',
    [id_estado, id_municipio, nombre]
  );
  if (dup.length > 0) throw conflict('Ya existe una parroquia con ese nombre en el municipio.');
  const { rows: [row] } = await query(
    'INSERT INTO parroquia (id_estado, id_municipio, nombre_parroquia) VALUES ($1, $2, $3) RETURNING *',
    [id_estado, id_municipio, nombre]
  );
  created(res, row);
});

export const updateParroquia = asyncHandler(async (req, res) => {
  const id_estado = Number(req.params.id_estado);
  const id_municipio = Number(req.params.id_municipio);
  const id_parroquia = Number(req.params.id_parroquia);
  const nombre = req.body.nombre_parroquia?.trim();
  if (!nombre) throw badRequest('Se requiere nombre_parroquia.');
  const { rows: [row] } = await query(
    'UPDATE parroquia SET nombre_parroquia = $4 WHERE id_estado = $1 AND id_municipio = $2 AND id_parroquia = $3 RETURNING *',
    [id_estado, id_municipio, id_parroquia, nombre]
  );
  if (!row) throw notFoundError('Parroquia no encontrada.');
  ok(res, row);
});

export const deleteParroquia = asyncHandler(async (req, res) => {
  const { rowCount } = await query(
    'DELETE FROM parroquia WHERE id_estado = $1 AND id_municipio = $2 AND id_parroquia = $3',
    [Number(req.params.id_estado), Number(req.params.id_municipio), Number(req.params.id_parroquia)]
  );
  if (rowCount === 0) throw notFoundError('Parroquia no encontrada.');
  ok(res, {
    eliminado: true,
    id_estado: Number(req.params.id_estado),
    id_municipio: Number(req.params.id_municipio),
    id_parroquia: Number(req.params.id_parroquia),
  });
});
