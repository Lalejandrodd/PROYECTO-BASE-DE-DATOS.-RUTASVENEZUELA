# RutasVenezuela

Plataforma de rutas turísticas y culturales de Venezuela. Sistemas de Bases de Datos, Equipo 9.

## Stack
- Base de datos: PostgreSQL 18 (PL/pgSQL)
- Backend: Node.js + Express (`pg`)
- Frontend: React + Vite
- Reportes: jsreport

## Estructura
- `backend/`  API (conexión a la BD, lógica de negocio)
- `frontend/` Aplicación web
- `reports/`  Servidor jsreport y plantillas (`reports/data/`)
- `database/` Scripts SQL numerados; cada uno indica su autor en el encabezado
- `docs/`     Enunciado, ERE, restricciones y esquema relacional
- `RESOURCES/` Guía maestra de contexto para IAs (`RESOURCES/README.md`), enunciado oficial, documentación de scripts SQL y diseño UI de referencia (`RESOURCES/diseno-ui-mockups.jpg`)

## Puesta en marcha
1. Crear la BD: `psql -U postgres -f database/00_crear_bd.sql` (cambiar antes la contraseña del script)
2. `copy backend\.env.example backend\.env` y completar `DB_PASSWORD`
3. `copy frontend\.env.example frontend\.env`
4. `npm run install:all`
5. `npm run dev`
   - API: http://localhost:3000/api/health
   - Web: http://localhost:5173
   - jsreport Studio: http://localhost:5488

## Ramas
Una rama por integrante o módulo (`feat/<nombre>-<modulo>`) y Pull Request hacia `main`.

## Imágenes patrimoniales (Wikimedia Commons)
Los hitos patrimoniales obtienen fotografías reales y atribución de licencia mediante la API de MediaWiki (Wikimedia Commons) sin hacer *scraping* de HTML:
- **Script:** `backend/scripts/asignar_imagenes_hitos.mjs` (autoría: Luis Díaz).
- **Funcionamiento:** consulta por hito (`<nombre> Venezuela`, `<nombre> <municipio>`, `<nombre>` y búsqueda geográfica a menos de 500 m usando `latitud_hito`/`longitud_hito`), puntúa las candidatas (coincidencia de nombre, país, ubicación, distancia Haversine, resolución y descarte de mapas/logos) y guarda respuestas en caché local (`backend/scripts/.cache-commons/`).
- **Ejecución (con PostgreSQL activo y `backend/.env` configurado):**
  ```powershell
  node --env-file=backend/.env backend/scripts/asignar_imagenes_hitos.mjs
  ```
- **Salidas:**
  - `database/13_update_hitos_imagenes.sql` (`ALTER TABLE hito` + `UPDATE` con `imagen_url`, `imagen_pagina`, `imagen_autor`, `imagen_licencia`, `imagen_score`).
  - `database/imagenes_revision.csv` (hitos con puntaje `< 65` o confianza media `< 105` con hasta 3 candidatas para revisión manual).
- **Atribución en el Frontend:** `Hitos.jsx` y `Territorio.jsx` muestran `imagen_url || imagen` y renderizan automáticamente el crédito (`imagen_autor`, `imagen_licencia` y enlace a `imagen_pagina`) para cumplir con las licencias CC BY / CC BY-SA.