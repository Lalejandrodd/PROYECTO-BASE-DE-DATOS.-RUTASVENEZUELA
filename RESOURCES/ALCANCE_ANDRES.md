# Alcance Oficial de Andrés Gil (Equipo 9 — Segunda Entrega)

> **Para cualquier IA que trabaje en este entorno**: El desarrollador en esta máquina es **Andrés E. Gil B. (C.I. 29.851.688)**. Todo código, script SQL, endpoint, vista y reporte debe respetar este alcance y llevar la autoría de **Andrés** cuando corresponda.
>
> **Capturas de referencia del reparto**: [`RESOURCES/reparto-andres-modulo.jpg`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/RESOURCES/reparto-andres-modulo.jpg) y [`RESOURCES/reparto-andres-infraestructura.jpg`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/RESOURCES/reparto-andres-infraestructura.jpg).

---

## 1. Módulo de Dominio (`4 + actores`: Usuarios, Incidencias, Evaluaciones y Credenciales)

### Base de Datos (`R26–R36`)
- **Tablas**: `reportante`, `visitante`, `guia` (con `guia_especialidades` e `guia_idiomas`), `institucion`, `pasa_por`, `incidencia`, `evaluacion`, `credencial_de_acceso`, `accede_a`.
- **Scripts SQL base** (ya creados en [`/database`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/database)):
  - [x] [`03_drop_andres.sql`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/database/03_drop_andres.sql)
  - [x] [`06_create_andres.sql`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/database/06_create_andres.sql)
  - [x] [`09_insert_andres_actores.sql`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/database/09_insert_andres_actores.sql)
  - [x] [`12_insert_andres_operacion.sql`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/database/12_insert_andres_operacion.sql)
- **PostgreSQL / PL/pgSQL**:
  - [x] [`14_triggers_andres.sql`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/database/14_triggers_andres.sql): Triggers, funciones y procedimientos PL/pgSQL para restricciones explícitas (`RI1`, `RI2`, `RI4`, `RI4b`, `RV2`, `RV2b`, `RV3`, `RX5`, `RC3`, `RC4`, exclusividad de categoría `reportante` `R26`, participación total `(1,n)` en `accede_a`, bloqueo de borrado físico de credenciales `RF-67`, vencimiento automático `RF-66` y flujo institucional `RF-70`–`RF-74`), **esquema protegido `seguridad`** (`seguridad.cuenta_usuario` `[usuario | clave_cifrada | rol]` con hashes `scrypt` y `seguridad.auditoria_operaciones` como **Audit Trail** con triggers `NEW/OLD` y cláusula `WHEN`), procedimiento con **`CURSOR` explícito e `INOUT`** (`sp_andres_sincronizar_vigencias_cursor`), **5 vistas de seguridad** (`v_andres_visitantes_publico`, `v_andres_alertas_activas_publico`, `v_andres_evaluaciones_publico`, `v_andres_credenciales_validador`, `v_andres_audit_trail_admin`) y **16 índices secundarios B-Tree**.
  - [x] [`15_roles_andres.sql`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/database/15_roles_andres.sql): Seguridad lógica en PostgreSQL: roles de grupo (`rol_invitado`, `rol_visitante`, `rol_guia`, `rol_comercio`, `rol_institucion`, `rol_administrador`), cuentas de usuario (`LOGIN`) **no-DBA** (`usr_app_rv` sin `SUPERUSER` para la aplicación web y `usr_gestor_accesos` con `CREATEROLE`), blindaje del esquema `seguridad` (`REVOKE ALL` + acceso exclusivo vía rutinas `SECURITY DEFINER`), principio de mínimo privilegio por vista/tabla/columna y compatibilidad con las vistas/rutinas de Luis (`14_views_indices_plpgsql_luis.sql`).

### Backend: Endpoints y Reglas *(conectado y verificado contra PostgreSQL 19)*
- [x] **Registro y roles**: [`auth.routes.js`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/backend/src/routes/auth.routes.js) (`/api/auth` — `visitante`, `guia`, `comercio_aliado`, `institucion` y `administrador` mapeados a `pg_role`).
- [x] **Incidencias**: [`incidencias.routes.js`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/backend/src/routes/incidencias.routes.js) (`/api/incidencias` — creación por reportante, alertas paginadas y flujo de verificación, prórroga y cierre exclusivo por institución).
- [x] **Evaluaciones**: [`evaluaciones.routes.js`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/backend/src/routes/evaluaciones.routes.js) (`/api/evaluaciones` — consulta, elegibles `RV2`, registro, edición y moderación).
- [x] **Credenciales de acceso y Pasaporte**: [`credenciales.routes.js`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/backend/src/routes/credenciales.routes.js) y [`pasaporte.routes.js`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/backend/src/routes/pasaporte.routes.js) (`/api/credenciales` y `/api/pasaporte` — emisión, consulta, validación, canje único, cancelación, bloqueo `RF-67` y pasaporte `RV-09`).

### Frontend: Pantallas *(conectadas al backend real vía `andresApi.js`)*
- [x] **Registro e inicio de sesión por rol**: [`Login.jsx`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/frontend/src/pages/Login.jsx) (`/iniciar-sesion`) y [`CrearCuenta.jsx`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/frontend/src/pages/CrearCuenta.jsx) (`/crear-cuenta`).
- [x] **Reporte de incidencias y alertas activas**: [`Incidencias.jsx`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/frontend/src/pages/Incidencias.jsx) (`/reportar-incidencia`, `/incidencias` — `W22`, `W23` bandeja institucional).
- [x] **Reseñas por ruta o hito**: [`Resenas.jsx`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/frontend/src/pages/Resenas.jsx) (`/resenas` — `W24`, `W25` moderación).
- [x] **Pasaporte, Mi Panel, Mi Perfil y Mis Credenciales**: [`MiPanel.jsx`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/frontend/src/pages/MiPanel.jsx) (`/panel`, `/pasaporte`, `/mi-perfil`) y [`Credenciales.jsx`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/frontend/src/pages/Credenciales.jsx) (`/credenciales`, `/validar-credencial` — `W19–W21`).

---

## 2. Infraestructura Transversal (Responsabilidad de Andrés)

- **Backend** *(conectado y verificado contra PostgreSQL 19)*:
  - [x] **Autenticación y roles**: [`jwt.js`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/backend/src/utils/jwt.js), [`credentialStore.js`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/backend/src/utils/credentialStore.js), [`auth.middleware.js`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/backend/src/middlewares/auth.middleware.js) y `/api/auth` (hashing `scrypt`, JWT HS256 y autorización por rol + `pg_role`).
- **Frontend**:
  - [x] **Login, JWT y rutas protegidas**: [`andresApi.js`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/frontend/src/api/andresApi.js), [`AuthContext.jsx`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/frontend/src/context/AuthContext.jsx) y [`ProtectedRoute.jsx`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/frontend/src/components/auth/ProtectedRoute.jsx).
  - [x] **Estados de carga, error y vacío**: [`StatusFeedback.jsx`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/frontend/src/components/feedback/StatusFeedback.jsx) (`StatusFeedback`, `LoadingState`, `ErrorState`, `EmptyState`).

---

## 3. Reportes Asignados en Primera Entrega *(plantillas jsreport, SQL backend y vista `/mis-reportes` listos)*
- [x] **Guía (`RG-01` a `RG-05`)**: Agenda de experiencias y cupos, Desempeño de mis rutas, Ingresos por credenciales validadas, Incidencias activas en mis rutas, Perfil de los visitantes de mis rutas — plantillas en [`reports/data/`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/reports/data), rutas [`reportesAndres.routes.js`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/backend/src/routes/reportesAndres.routes.js), consultas en [`reportesAndres.service.js`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/backend/src/services/reportesAndres.service.js) y vista [`ReportesAndres.jsx`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/frontend/src/pages/ReportesAndres.jsx).
- [x] **Comercio aliado (`RC-01` a `RC-05`)**: Rendimiento de experiencias promocionales, Conciliación de canjes, Tráfico de visitantes en mis rutas, Perfil del cliente, Alertas de vencimiento y cupo — plantillas en [`reports/data/`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/reports/data), rutas [`reportesAndres.routes.js`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/backend/src/routes/reportesAndres.routes.js), consultas en [`reportesAndres.service.js`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/backend/src/services/reportesAndres.service.js) y vista [`ReportesAndres.jsx`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/frontend/src/pages/ReportesAndres.jsx).

---

## 4. Qué NO Tocar sin Coordinar con el Equipo
- **Luis Díaz**: Tablas `R1–R13` (territorio, hitos, puntos de anclaje AR, rutas, recorridos), reportes `RV-01..09`, conexión a PostgreSQL (`db.js`), variables de entorno (`env.js`), CORS, `db:setup`, cliente HTTP (`api/client.js`) y tabla reutilizable con paginado/orden/búsqueda.
- **Lilian Morales**: Tablas `R14–R25` (vías, transporte/paradas, comercios, experiencias promocionales), formato JSON común y manejo de errores del contrato de API (`errorHandler.js`, `notFound.js`), Layout (`Header`/`Footer`), estilos (`theme.css`) y componentes de formulario.
