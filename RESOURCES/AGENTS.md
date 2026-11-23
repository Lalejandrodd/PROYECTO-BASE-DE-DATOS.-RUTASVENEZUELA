# Contexto para Asistentes de IA (AI Agents Guide)

Antes de realizar cualquier cambio en la base de datos, el backend, el frontend o los reportes de **RutasVenezuela**, lee la guía maestra ubicada en:

- **[`RESOURCES/README.md`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/RESOURCES/README.md)** — Contexto completo del enunciado (Segunda Entrega), arquitectura, modelo relacional `R1–R36`, reparto de autoría del Equipo 9 (Luis, Lilian y Andrés), reglas de integridad pendientes para PL/pgSQL y guía de diseño UI basada en [`RESOURCES/diseno-ui-mockups.jpg`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/RESOURCES/diseno-ui-mockups.jpg).

## Reglas Rápidas Inquebrantables
1. **PROHIBIDO ejecutar scripts SQL o crear/modificar la base de datos sin permiso explícito**: Ningún agente de IA debe correr `psql`, `npm run db:setup`, `database/run.ps1`, ni conectarse a PostgreSQL para crear, alterar, borrar o insertar en la base de datos a menos que el usuario lo autorice expresamente en ese momento. Limítate a crear o editar los archivos `.sql` cuando se te pida.
2. **Autoría explícita y Rol del Usuario Actual (Andrés Gil)**:
   - El desarrollador en este entorno es **Andrés Gil** (`R26–R36`: `reportante`, `visitante`, `guia`, `guia_especialidades`, `guia_idiomas`, `institucion`, `pasa_por`, `incidencia`, `evaluacion`, `credencial_de_acceso`, `accede_a`; en infraestructura lleva **Autenticación, Roles de PostgreSQL, Login, Rutas Protegidas, estados de carga/error/vacío, Reporte de Incidencias, Reseñas y Mis Credenciales**).
   - **Luis Díaz** lleva `R1–R13` (Territorio, Hitos, AR, Rutas, Recorridos, `RV-01..09`, conexión BD y Tabla reutilizable con paginado/orden/búsqueda).
   - **Lilian Morales** lleva `R14–R25` (Vías, Transporte/Paradas, Comercios, Experiencias, formato JSON/errores de API, Layout Header/Footer, estilos y componentes de formulario).
3. **Cero extensiones espaciales**: Prohibido usar PostGIS o tipos `POINT`/`GEOMETRY`. Usa exclusivamente `NUMERIC(9,6)` y `NUMERIC(8,2)` como está definido en [`/database`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/database).
4. **Claves compuestas en entidades débiles**: Respeta las PK compuestas con IDs por identidad en `municipio` `(id_estado, id_municipio)`, `parroquia` `(id_estado, id_municipio, id_parroquia)`, `hito` `(id_estado, id_municipio, id_parroquia, id_hito)` y `ruta` `(id_estado, id_municipio, id_ruta)`.
5. **Integridad en el SGBD**: Todas las reglas de negocio deben estar automatizadas en PostgreSQL mediante constraints y triggers/funciones PL/pgSQL.
6. **Trazabilidad con la Primera Entrega (`RF-01..79`, `RV/RG/RC/RI/RA` y `W01..W26`)**: Respeta todos los requisitos CRUD, los 31 reportes y los 26 wireframes de [`RESOURCES/primera-entrega-rutasvenezuela.pdf`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/RESOURCES/primera-entrega-rutasvenezuela.pdf) aplicando el estilo visual de [`RESOURCES/diseno-ui-mockups.jpg`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/RESOURCES/diseno-ui-mockups.jpg) y [`frontend/src/styles/theme.css`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/frontend/src/styles/theme.css).
