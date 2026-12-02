import app from './app.js';
import { env } from './config/env.js';
import { initPool, closePool } from './config/db.js';
import { sincronizarImagenesHitos } from './utils/imagenes.js';

async function main() {
  try {
    await initPool();
    console.log('Conectado a PostgreSQL');
    // Sincroniza en segundo plano las imágenes de hitos nuevos vía API de Wikimedia Commons
    sincronizarImagenesHitos();
  } catch (err) {
    console.warn('BD no disponible, la API arranca sin conexión:', err.message);
  }

  const server = app.listen(env.port, () => {
    console.log(`API en http://localhost:${env.port}`);
  });

  const shutdown = async () => {
    server.close();
    await closePool();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main();
