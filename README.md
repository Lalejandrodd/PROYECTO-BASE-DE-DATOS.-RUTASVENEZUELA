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