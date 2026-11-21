import pg from 'pg';
import { env } from './env.js';

// NUMERIC (latitud, longitud, elevación, montos) se devuelve como número y no como texto
pg.types.setTypeParser(1700, (value) => parseFloat(value));

let pool;

export async function initPool() {
  pool = new pg.Pool(env.db);
  await pool.query('SELECT 1');
}

export function query(text, params) {
  if (!pool) throw new Error('Pool de base de datos no inicializado');
  return pool.query(text, params);
}

export async function withTransaction(callback) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function closePool() {
  if (pool) await pool.end();
}