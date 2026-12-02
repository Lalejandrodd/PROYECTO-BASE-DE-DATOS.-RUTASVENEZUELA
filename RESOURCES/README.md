# Guía Maestra y Contexto del Proyecto — RutasVenezuela (Segunda Entrega)

> **Propósito de este documento**: Servir como fuente de verdad (`Single Source of Truth`) para cualquier asistente de Inteligencia Artificial o desarrollador del equipo que trabaje en la **Segunda Entrega** del proyecto **RutasVenezuela**. Antes de generar código SQL, endpoints de backend, vistas de frontend o plantillas de reportes, **lee y respeta estrictamente las reglas, la trazabilidad de la Primera Entrega y el esquema aquí documentados**.
>
> **REGLA DE SEGURIDAD PARA IAs — NO EJECUTAR SCRIPTS NI CREAR LA BASE DE DATOS SIN PERMISO**:
> Queda **estrictamente prohibido** ejecutar comandos `psql`, correr `npm run db:setup`, ejecutar `database/run.ps1`, crear la base de datos o aplicar scripts (`DROP`, `CREATE`, `ALTER`, `INSERT`, etc.) contra una instancia de PostgreSQL sin **pedir permiso y recibir confirmación explícita del usuario**. Las IAs deben limitarse a leer, redactar o editar los archivos `.sql` en disco hasta que el usuario autorice su ejecución.

---

## 1. Identificación del Proyecto y Equipo

- **Universidad**: Universidad Católica Andrés Bello (UCAB) — Escuela de Ingeniería Informática
- **Asignatura**: Sistemas de Bases de Datos (NRC: 16375) — **Prof.ª Marlene Goncalves D.**
- **Proyecto**: Plataforma de Rutas Turísticas y Culturales de Venezuela (**RutasVenezuela**)
- **Fase Actual**: **Segunda Entrega** (Implementación Transaccional OLTP, PL/pgSQL, Seguridad Lógica, Aplicación Web y Reportes)
- **Esquema Base**: Esquema Relacional `R1–R36` derivado del **ERE V1.1 corregido** (con IDs por secuencia y claves compuestas en entidades débiles por indicación de la profesora).
- **Equipo 9**:
  1. **Luis A. Díaz D.** (C.I. 31.768.842) — Responsable del Bloque **R1–R13** (*Módulos 1 + 2: Territorio, Hitos, Realidad Aumentada y Rutas*).
  2. **Lilian S. Morales Q.** (C.I. 30.411.834) — Responsable del Bloque **R14–R25** (*Módulo 3 + parte del 4: Vías, Transporte, Comercios y Experiencias*).
  3. **Andrés E. Gil B.** (C.I. 29.851.688) **(Usuario actual de este entorno)** — Responsable del Bloque **R26–R36** (*Módulo 4 + Actores: Usuarios, Incidencias, Evaluaciones y Credenciales*).

> **Regla Crítica de Evaluación**: Todo script SQL (`DROP`, `CREATE`, `ALTER`, `INSERT`, `TRIGGER`, `FUNCTION`, `PROCEDURE`, `VIEW`, roles/seguridad) y todo reporte o módulo debe **indicar explícitamente en comentarios y en la documentación la autoría individual de cada integrante**.

### 1.1. Matriz Oficial de Roles y Responsabilidades en la Segunda Entrega (BD, Backend y Frontend)

#### A. Reparto de Módulos de Dominio (Tablas, Endpoints, Reglas y Pantallas)

| Integrante | Módulo | Tablas (`R1–R36`) | Backend: Endpoints y Reglas | Frontend: Pantallas |
| :--- | :--- | :--- | :--- | :--- |
| **Luis** | **1 + 2**: Territorio, hitos, realidad aumentada y rutas | **R1–R13**: `estado`, `municipio`, `parroquia`, `hito`, `hito_categoria`, `punto_de_anclaje`, `ruta`, `ruta_fija`, `ruta_dinamica`, `ruta_dinamica_preferencias`, `incluye`, `encabeza`, `completa` | CRUD de territorio, hitos, anclajes y rutas. Búsqueda por categoría, estado operativo y territorio. Reglas: orden de hitos (`RR1`, `RR2`, `RR3`), libre acceso o horario (`RH2`), inicio y fin del recorrido (`RR5`). Recomendador y consulta de AR por radio (`RV-05`, `RV-08`). | Explorador territorial (`estado → municipio → parroquia`), ficha del hito con sus anclajes, catálogo de rutas con filtros y orden, constructor de rutas, bitácora de recorridos y reportes `RV-01` a `RV-09`. |
| **Lilian** | **3 + parte del 4**: Vías, transporte, comercios y experiencias | **R14–R25**: `via`, `via_modos_de_recorrido`, `conecta`, `comprende`, `parada_trasbordo`, `parada_instalaciones`, `se_ubica_en`, `cercana_a`, `transborda_en`, `comercio_aliado`, `experiencia_promocional`, `engloba` | CRUD de vías, paradas, comercios y experiencias. Transitabilidad y modos permitidos. Reglas: no ofrecer una parada si su vía tiene cierre total (`RT2`), vigencia de la experiencia (`RX1`) y sus hitos y guía (`RX3`, `RX4`). | Consulta de vías y transitabilidad, paradas por ruta o por hito cercano, catálogo de comercios y de experiencias vigentes. |
| **Andrés** *(Tú)* | **4 + actores**: Usuarios, incidencias, evaluaciones y credenciales | **R26–R36**: `reportante`, `visitante`, `guia` (con `guia_especialidades` y `guia_idiomas`), `institucion`, `pasa_por`, `incidencia`, `evaluacion`, `credencial_de_acceso`, `accede_a` | Registro y roles (`visitante`, `guía`, `institución`; **roles de PostgreSQL**). Incidencias verificadas y cerradas por una institución (`RI1–RI7`). Evaluaciones solo si hubo recorrido (`RV2`). Credenciales con canje único y vigencia (`RX5`, `RC1–RC4`). | Registro e inicio de sesión por rol, reporte de incidencias y alertas activas, reseñas por ruta o hito, pasaporte y mis credenciales. |

#### B. Reparto de Infraestructura Transversal (Base Compartida)

| Integrante | Backend (Infraestructura) | Frontend (Infraestructura) |
| :--- | :--- | :--- |
| **Luis** | Conexión a PostgreSQL (`db.js`), variables de entorno (`env.js`), CORS y `db:setup` (`database/run.ps1`). | Cliente HTTP (`api/client.js`) y componente de tabla reutilizable con paginado, ordenamiento dinámico y búsqueda. |
| **Lilian** | Formato JSON común y manejo de errores del contrato de API (`middlewares/errorHandler.js`, `notFound.js`). | Layout (`Header` y `Footer`), estilos globales (`theme.css`) y componentes de formulario. |
| **Andrés** *(Tú)* | **Autenticación y roles** (login, verificación de sesión/JWT y mapeo con roles/privilegios de PostgreSQL). | **Login, rutas protegidas por rol** y componentes de estados de carga (`loading`), error y vacío (`empty state`). |

---

## 2. Resumen del Dominio y Reglas del Enunciado

**RutasVenezuela** es un ecosistema digital transaccional (OLTP) que cataloga y articula el patrimonio cultural, histórico, natural y urbano de Venezuela junto con su red vial, transporte, guías comunitarios, comercios locales y entes públicos.

### Restricciones Técnicas Fundamentales del Enunciado
1. **Prohibido usar extensiones espaciales o tipos abstractos**: No se permite PostGIS ni tipos `POINT`/`GEOMETRY`. Toda ubicación espacial tridimensional (hitos, puntos de anclaje AR, paradas de transporte) debe almacenarse **única y exclusivamente con tipos numéricos decimales primitivos** (`NUMERIC(9,6)` para latitud/longitud y `NUMERIC(8,2)` para elevación/altitud).
2. **Coordenadas compartidas y unicidad territorial**:
   - Dos o más hitos **pueden compartir exactamente la misma coordenada espacial** (`RU3`, ej. la Plaza Bolívar y la Estatua Ecuestre, o locales en distintos pisos).
   - Existen múltiples municipios con el mismo nombre en distintos estados (ej. *Sucre*, *Libertador*) y múltiples parroquias con el mismo nombre (ej. *San José*, *Altagracia*) (`RU4`).
   - **Ningún hito puede repetir su nombre dentro de una misma delimitación territorial** (Estado + Municipio + Parroquia) (`RU5`).
   - Las rutas se distinguen por su nombre junto con el municipio y estado de su punto de origen (`ES_ORIGEN_DE`, ej. puede existir *"Ruta del Cacao"* en Sucre y otra en Zulia o Aragua) (`RU9`).
3. **Autenticación y Roles del Sistema**:
   - Actores del dominio en el ERE: **Visitante** (`visitante`), **Guía** (`guia`), **Comercio Aliado** (`comercio_aliado`), **Institución** (`institucion`), más los roles operativos de plataforma **Administrador** e **Invitado**.
   - Para el acceso a la plataforma Web, cada actor se autentica mediante la combinación de su identificador oficial (`tipo + número de documento` para Visitante, `RTN + licencia` para Guía, `RIF` para Comercio Aliado e Institución) y una contraseña.

---

## 3. Arquitectura y Stack Tecnológico Unificado

El repositorio es un monorepo que coordina cuatro capas:

| Capa | Directorio | Tecnología | Puerto Local |
| :--- | :--- | :--- | :--- |
| **Base de Datos** | [`/database`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/database) | PostgreSQL 18 + PL/pgSQL | `5432` |
| **Backend API** | [`/backend`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/backend) | Node.js (ESM) + Express 4 + `pg` (Pool nativo, sin ORM) | `3000` (`/api`) |
| **Frontend Web** | [`/frontend`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/frontend) | React 18 + Vite 5 + React Router 6 + CSS nativo con variables | `5173` |
| **Motor de Reportes** | [`/reports`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/reports) | `jsreport` integrado vía `backend/src/services/report.service.js` | `5488` |
| **Recursos y Guías** | [`/RESOURCES`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/RESOURCES) | Enunciado, 1.ª Entrega, ERE V1.1, scripts v2, diseño UI y guía IA | N/A |

- **Nota del driver `pg`**: En [`backend/src/config/db.js`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/backend/src/config/db.js) está configurado `pg.types.setTypeParser(1700, parseFloat)` para que las columnas `NUMERIC` (latitud, longitud, elevación, precios) se devuelvan como números de JavaScript y no como strings.

---

## 4. Entregables Requeridos para la Segunda Entrega

Según la sección **2.2. Segunda Entrega** del enunciado, el equipo debe implementar y entregar:

1. **Modelo Entidad-Relación Extendido (ERE) corregido** (Versión 1.1, documentado en [`RESOURCES/actualizacion-modelo-relacional-ere-v1.1.pdf`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/RESOURCES/actualizacion-modelo-relacional-ere-v1.1.pdf)).
2. **Scripts de creación de la base de datos** (`DROP`, `CREATE`, `ALTER`, `INSERT`), especificando explícitamente la autoría de cada integrante sobre los scripts, tablas y sentencias.
3. **Automatización de TODAS las reglas de integridad (implícitas y explícitas) en el SGBD**:
   - Uso de `PRIMARY KEY`, `FOREIGN KEY` (con `ON UPDATE/DELETE CASCADE`, `SET NULL` o `RESTRICT` y `MATCH FULL` en FKs compuestas opcionales), `UNIQUE` y `CHECK`.
   - Cada miembro del equipo debe desarrollar **triggers, funciones y procedimientos almacenados en PL/pgSQL** para las reglas explícitas inter-tabla o dependientes del tiempo, documentando la autoría de cada componente.
4. **Generación de Reportes (31 reportes definidos en la Primera Entrega)**:
   - Generados mediante `jsreport` o integrados nativamente en la interfaz web, especificando qué reportes desarrolló cada integrante y la tecnología empleada.
5. **Carga de Datos de Prueba**:
   - Volumen significativo, realista y coherente con el contexto turístico y urbano venezolano en **todas** las 36 tablas.
6. **Implementación de la Aplicación Web (CRUDs `RF-01` a `RF-79`, Interfaces, Algoritmos y Consultas)**:
   - Componentes de interacción con tablas de datos que incluyan **paginado**, **ordenamiento dinámico por columnas** y **motores de búsqueda avanzados**.
7. **Seguridad Lógica en PostgreSQL**:
   - Diseño e implementación de **roles, cuentas de usuario, privilegios de sistema y privilegios sobre objetos** acordes a los actores del negocio (*Visitante*, *Guía*, *Comercio Aliado*, *Institución Pública*, *Administrador*, *Invitado*).

---

## 5. Evolución del Modelo: Primera Entrega $\to$ ERE V1.1 $\to$ Scripts SQL v2 (con IDs)

Para mantener coherencia total entre la Primera Entrega ([`RESOURCES/primera-entrega-rutasvenezuela.pdf`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/RESOURCES/primera-entrega-rutasvenezuela.pdf)), la actualización ERE V1.1 ([`RESOURCES/actualizacion-modelo-relacional-ere-v1.1.pdf`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/RESOURCES/actualizacion-modelo-relacional-ere-v1.1.pdf)) y los scripts físicos en [`/database`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/database):

1. **5 Correcciones del ERE V1.1 respecto a la 1.ª Entrega**:
   - **Cambio 1 (`ES_ORIGEN_DE`)**: Nueva interrelación identificante `RUTA (1,1) — MUNICIPIO (0,n)`. `RUTA` es entidad débil de `MUNICIPIO`. Se reescribe `RR3` (el municipio de origen de la ruta es el municipio de la parroquia donde está el hito de `orden_recorrido = 1`) y se agrega `RU9` (pueden existir rutas con el mismo nombre en municipios distintos).
   - **Cambio 2 (`PARADA_TRASBORDO` pasa a fuerte)**: `codigo_oficial` pasa a ser clave primaria única en todo el país (R18). Las tablas `R19` a `R22` reducen su clave primaria.
   - **Cambio 3 (`SE_SITÚA_EN` deja de ser identificante)**: La FK de `parada_trasbordo` hacia `parroquia` sale de la PK y queda como FK obligatoria (`NOT NULL`).
   - **Cambio 4 (`VÍA` pasa a fuerte)**: `SE_UBICA_EN` y `COMPRENDE` pasan a rombo simple.
   - **Cambio 5 (`REPORTANTE`)**: Notación de categoría ($\cup$) con clave sustituta `id_reportante`.
2. **Paso al Diseño Físico en PostgreSQL (Indicación de la Profesora — Scripts v2 con IDs)**:
   - En lugar de arrastrar cadenas de texto (`nombre_estado`, `nombre_municipio`, etc.) en las claves primarias y foráneas, se introdujeron **IDs numéricos generados por secuencia** (`INTEGER GENERATED BY DEFAULT AS IDENTITY`), manteniendo las **claves compuestas en las entidades débiles**:
     - `estado`: PK `(id_estado)` | `nombre_estado` es `UNIQUE`.
     - `municipio`: PK `(id_estado, id_municipio)` | `nombre_municipio` sin `UNIQUE` (`RU4`).
     - `parroquia`: PK `(id_estado, id_municipio, id_parroquia)` | `nombre_parroquia` sin `UNIQUE` (`RU4`).
     - `hito`: PK `(id_estado, id_municipio, id_parroquia, id_hito)` | `UNIQUE (id_estado, id_municipio, id_parroquia, nombre_hito)` (`RU5`).
     - `ruta`: PK `(id_estado, id_municipio, id_ruta)` | `nombre_ruta` sin `UNIQUE` (`RU9`).
   - `via` usa PK `(id_via)` con `nombre_via UNIQUE`.
   - `visitante` usa PK `(id_visitante)` con `UNIQUE (tipo_doc_visitante, nro_doc_visitante)` (`RU8`).
   - `guia` usa PK `(id_guia)` con `UNIQUE (nro_rtn, licencia)`.
   - `experiencia_promocional` usa PK `(id_exper_promo)` con `UNIQUE (titulo_exper_promo, fecha_activacion)`.
   - Conservan su clave natural como PK: `parada_trasbordo` (`codigo_oficial`), `punto_de_anclaje` (`id_recurso_tridimensional`), `comercio_aliado` (`rif_comercio_aliado`), `institucion` (`rif_institucion`), `evaluacion` (`codigo_resena`) y `credencial_de_acceso` (`codigo_verificacion`).
   - **Nota sobre códigos de restricciones explícitas de Experiencias**:
     - En el documento de 1.ª Entrega se numeraron `RX1` (vencimiento > activación), `RX2` (hitos englobados pertenecen a la ruta), `RX3` (guía encabeza la ruta) y `RX4` (credencial promocional dentro de vigencia y solo para hitos englobados).
     - En los scripts SQL v2 ([`05_create_vias_paradas_experiencias.sql`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/database/05_create_vias_paradas_experiencias.sql)), se llamó `RX2` a `codigo_promocional UNIQUE`, desplazando las tres reglas inter-tabla a `RX3` (hitos en ruta), `RX4` (guía encabeza ruta) y `RX5` (credencial dentro de vigencia e hitos englobados). ¡Tener presente esta equivalencia al documentar triggers!

---

## 6. Esquema Relacional Completo (R1–R36) en `/database`

### Bloque 1: Luis Díaz (`R1–R13` · Territorio, Hitos, Anclajes y Rutas)
- **Scripts**: [`01_drop_luis.sql`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/database/01_drop_luis.sql), [`04_create_luis.sql`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/database/04_create_luis.sql), [`07_alter_luis.sql`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/database/07_alter_luis.sql), [`10_insert_luis.sql`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/database/10_insert_luis.sql)

| Código | Tabla | Clave Primaria (PK) | Claves Candidatas / Checks / FKs Destacadas |
| :--- | :--- | :--- | :--- |
| **R1** | `estado` | `(id_estado)` | `nombre_estado` `UNIQUE NOT NULL` |
| **R2** | `municipio` | `(id_estado, id_municipio)` | `nombre_municipio` (sin `UNIQUE` por `RU4`); FK a `estado` `CASCADE` |
| **R3** | `parroquia` | `(id_estado, id_municipio, id_parroquia)` | `nombre_parroquia` (sin `UNIQUE` por `RU4`); FK a `municipio` `CASCADE` |
| **R4** | `hito` | `(id_estado, id_municipio, id_parroquia, id_hito)` | `UNIQUE (id_estado, id_municipio, id_parroquia, nombre_hito)` (`RU5`). `latitud_hito` `[-90,90]`, `longitud_hito` `[-180,180]`, `elevacion_hito`. `estado_operativo_hito IN ('disponible', 'en restauración', 'clausurado temporalmente', 'cerrado permanentemente')` (`RD1`). Check `ck_rh2_rd12_horario_hito` (`es_libre_acceso` vs horas de apertura/cierre). |
| **R5** | `hito_categoria` | `(id_estado, id_municipio, id_parroquia, id_hito, categoria_hito)` | Multivaluado de `hito` (`CASCADE`) |
| **R6** | `punto_de_anclaje` | `(id_recurso_tridimensional)` | `latitud`, `longitud`, `altitud`, `azimut [0,360)`, `inclinacion [-90,90]`, `rotacion [0,360)`, `radio_activacion > 0`, `escala > 0` (`RD2`, `RD3`). FK obligatoria a `hito` (`CASCADE`). |
| **R7** | `ruta` | `(id_estado, id_municipio, id_ruta)` | `nombre_ruta` (sin `UNIQUE` por `RU9`), `duracion_estimada > 0` (min), `nivel_dificultad IN ('bajo', 'medio', 'alto')` (`RD4`), `mejor_horario_inicio`. FK a `municipio` de origen (`CASCADE`). |
| **R8** | `ruta_fija` | `(id_estado, id_municipio, id_ruta)` | Especialización de `ruta`; atributo `guia_curador`. |
| **R9** | `ruta_dinamica` | `(id_estado, id_municipio, id_ruta)` | Especialización de `ruta`; FK `id_visitante` hacia `visitante` (agregada en `07_alter_luis.sql`). |
| **R10** | `ruta_dinamica_preferencias` | `(id_estado, id_municipio, id_ruta, preferencias_de_transporte)` | `preferencias_de_transporte IN ('a pie', 'bicicleta', 'transporte público', 'vehículo adaptado')`. |
| **R11** | `incluye` | `(id_estado_ruta, id_municipio_ruta, id_ruta, id_estado_hito, id_municipio_hito, id_parroquia, id_hito)` | `orden_recorrido >= 1`. `UNIQUE (id_estado_ruta, id_municipio_ruta, id_ruta, orden_recorrido)` (`RR1`). |
| **R12** | `encabeza` | `(id_guia, id_estado, id_municipio, id_ruta)` | Relación M:N entre `guia` y `ruta`. |
| **R13** | `completa` | `(id_visitante, id_estado, id_municipio, id_ruta, fecha_hora_inicio)` | Historial de recorridos. `fecha_hora_fin` opcional (`NULL` si está en curso; `fecha_hora_fin > fecha_hora_inicio`, `RR5`). |

### Bloque 2: Lilian Morales (`R14–R25` · Vías, Paradas, Comercios y Experiencias)
- **Scripts**: [`02_drop_vias_paradas_experiencias.sql`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/database/02_drop_vias_paradas_experiencias.sql), [`05_create_vias_paradas_experiencias.sql`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/database/05_create_vias_paradas_experiencias.sql), [`08_alter_experiencias_fk.sql`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/database/08_alter_experiencias_fk.sql), [`11_insert_vias_paradas_experiencias.sql`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/database/11_insert_vias_paradas_experiencias.sql)

| Código | Tabla | Clave Primaria (PK) | Claves Candidatas / Checks / FKs Destacadas |
| :--- | :--- | :--- | :--- |
| **R14** | `via` | `(id_via)` | `nombre_via UNIQUE`. `tipo_de_infraestructura IN ('calle', 'avenida', 'bulevar', 'caminería', 'sendero', 'puente')` (`RD5`). `estado_transitabilidad IN ('abierta', 'cierre parcial', 'cierre total')` (`RD5b`). |
| **R15** | `via_modos_de_recorrido` | `(id_via, modos_de_recorrido)` | `modos_de_recorrido IN ('a pie', 'bicicleta', 'transporte público', 'vehículo adaptado')` (`RD5`). |
| **R16** | `conecta` | `(id_via_anterior, id_via_siguiente)` | Relación recursiva de `via`. `CHECK (id_via_anterior <> id_via_siguiente)` (`RT1`). |
| **R17** | `comprende` | `(id_estado, id_municipio, id_ruta, id_via)` | Vías por las que se despliega una `ruta`. |
| **R18** | `parada_trasbordo` | `(codigo_oficial)` | `modalidad_transporte IN ('metro', 'autobús urbano', 'embarcadero', 'teleférico')`, `estado_parada IN ('activa', 'en mantenimiento', 'fuera de servicio')`, `capac_maxima > 0`, `tarifa_basica >= 0`, `frecuencia_paso_min > 0` (`RD6`), coordenadas decimales (`RD2`), `hora_apertura_parada < hora_cierre_parada` (`RD12`), FK obligatoria a `parroquia`. |
| **R19** | `parada_instalaciones` | `(codigo_oficial, instalaciones)` | `instalaciones IN ('techo', 'iluminación', 'taquilla', 'vigilancia', 'estacionamiento de transferencia', 'resguardo de bicicletas')` (`RD6`). |
| **R20** | `se_ubica_en` | `(codigo_oficial, id_via)` | Relación entre `parada_trasbordo` y `via`. |
| **R21** | `cercana_a` | `(codigo_oficial, id_estado, id_municipio, id_parroquia, id_hito)` | Hitos cercanos a una parada con `distancia >= 0` en metros (`RD13`). |
| **R22** | `transborda_en` | `(codigo_oficial, id_estado, id_municipio, id_ruta)` | `orden_trasbordo >= 1`. `UNIQUE (id_estado, id_municipio, id_ruta, orden_trasbordo)` (`RR4`). |
| **R23** | `comercio_aliado` | `(rif_comercio_aliado)` | `razon_social UNIQUE` (`RU1`), `aforo > 0` (`RD11`), horario apertura < cierre (`RD12`). |
| **R24** | `experiencia_promocional` | `(id_exper_promo)` | `UNIQUE (titulo_exper_promo, fecha_activacion)`. `precio >= 0`, `cupo_maximo >= 1`, `porcentaje_descuento BETWEEN 0 AND 100` (`RD7`), `fecha_vencimiento > fecha_activacion` (`RX1`), `codigo_promocional UNIQUE` opcional (`RX2`). FKs obligatorias a `comercio_aliado`, `guia` y `ruta`. |
| **R25** | `engloba` | `(id_estado, id_municipio, id_parroquia, id_hito, id_exper_promo)` | Hitos incluidos en una experiencia promocional. |

### Bloque 3: Andrés Gil (`R26–R36` · Actores, Incidencias, Evaluaciones y Credenciales)
- **Scripts**: [`03_drop_andres.sql`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/database/03_drop_andres.sql), [`06_create_andres.sql`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/database/06_create_andres.sql), [`09_insert_andres_actores.sql`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/database/09_insert_andres_actores.sql), [`12_insert_andres_operacion.sql`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/database/12_insert_andres_operacion.sql)

| Código | Tabla | Clave Primaria (PK) | Claves Candidatas / Checks / FKs Destacadas |
| :--- | :--- | :--- | :--- |
| **R26** | `reportante` | `(id_reportante)` | Categoría ($\cup$) de `visitante`, `guia` e `institucion`. |
| **R27** | `visitante` | `(id_visitante)` | `UNIQUE (tipo_doc_visitante, nro_doc_visitante)` (`RU8`), `tipo_doc_visitante IN ('cédula', 'pasaporte')` (`RU6`), regex de cédula numérica > 0 (`RU7`), `grupo_sanguineo` (`RD11`), `id_reportante UNIQUE` opcional. |
| **R28** | `guia` | `(id_guia)` | `UNIQUE (nro_rtn, licencia)`, `anos_de_trayectoria >= 0`, `tarifa_horaria > 0` (`RD11`), `id_reportante UNIQUE` opcional. |
| **R29** | `guia_especialidades` | `(id_guia, especialidades)` | Multivaluado de especialidades del guía. |
| **R30** | `guia_idiomas` | `(id_guia, idiomas)` | Multivaluado de idiomas dominados por el guía. |
| **R31** | `institucion` | `(rif_institucion)` | `denominacion_oficial UNIQUE` (`RU2`), `nivel_de_competencia IN ('nacional', 'estadal', 'municipal')` (`RD11`), `id_reportante UNIQUE` opcional. |
| **R32** | `pasa_por` | `(id_visitante, id_estado, id_municipio, id_parroquia, id_hito, fecha_hora_paso)` | Registro de paso de un visitante por un hito. |
| **R33** | `incidencia` | `(nro_de_reporte)` | `estado_incidencia IN ('preliminar', 'activo', 'vencido', 'resuelto', 'rechazado')`, `nivel_de_severidad IN ('bajo', 'medio', 'crítico')` (`RD8`). XOR entre hito y vía: `(id_via IS NULL) <> (id_hito IS NULL)` (`R33.11`). Checks de fechas `RI3`, `RI3b`, `RI5`, `RI7`, `R33.12`. |
| **R34** | `evaluacion` | `(codigo_resena)` | `calificacion BETWEEN 1 AND 5`, `seguridad_percibida BETWEEN 1 AND 5` (`RD9`), `marca_verificada_recorr` (`RV3`). XOR entre ruta e hito: `(id_ruta IS NULL) <> (id_hito IS NULL)` (`RV1`). |
| **R35** | `credencial_de_acceso` | `(codigo_verificacion)` | `estado_credencial IN ('emitido', 'canjeado', 'cancelado', 'vencido')`, `monto_abonado >= 0` (`RD10`), `nro_beneficiarios >= 1` (`RD10b`). XOR validador guía o comercio (`RC1`), coherencia canje (`RC2`), FK opcional a `experiencia_promocional`. |
| **R36** | `accede_a` | `(codigo_verificacion, id_estado, id_municipio, id_parroquia, id_hito)` | Hitos a los que da acceso una credencial. |

---

## 7. Catálogo Completo de Requisitos CRUD (`RF-01` a `RF-79` de la Primera Entrega)

La aplicación web y los procedimientos/endpoints deben cubrir los **79 requisitos funcionales CRUD** comprometidos en la Primera Entrega (págs. 18–26 de [`RESOURCES/primera-entrega-rutasvenezuela.pdf`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/RESOURCES/primera-entrega-rutasvenezuela.pdf)):

### A. Gestión de Seguridad, Cuentas y Perfiles (`RF-01` a `RF-12` — Responsable: Andrés)
- **RF-01 (`Create` · Invitado/Visitante)**: Registro de visitante con tipo y número de documento, nombres, apellidos, país de origen, idioma nativo, teléfono, grupo sanguíneo, especificaciones de accesibilidad y contraseña.
- **RF-02 (`Create` · Guía)**: Solicitud de registro de guía con número RTN, código de licencia, acreditación, años de trayectoria, especialidades (una o más), idiomas que domina (uno o más), tarifa horaria, zona asignada y contraseña (la cuenta queda *Pendiente* hasta aprobación del administrador).
- **RF-03 (`Create` · Comercio Aliado)**: Solicitud de registro de comercio aliado con RIF, razón social, categoría comercial, aforo, número de permiso sanitario, horario de apertura y cierre, cuenta bancaria y contraseña (queda *Pendiente* hasta aprobación).
- **RF-04 (`Create` · Administrador)**: Registro de una institución por el administrador con RIF, denominación oficial, nivel territorial de competencia, funcionario designado, decreto de adscripción y contraseña inicial.
- **RF-05 (`Read` · Todos)**: Autenticación de cualquier actor seleccionando su rol (`Visitante`, `Guía`, `Comercio aliado`, `Institución`, `Administrador`), su identificador (`cédula/pasaporte`, `RTN+licencia` o `RIF`) y su contraseña, o explorar como invitado.
- **RF-06 (`Read` · Todos)**: Consultar su propio perfil.
- **RF-07 (`Update` · Todos excepto Invitado)**: Actualizar datos de su perfil, excepto su identificador (según el wireframe W05 de la 1.ª Entrega, la Institución solo consulta su perfil y cambia su contraseña).
- **RF-08 (`Update` · Todos)**: Cambiar su contraseña indicando la contraseña actual.
- **RF-09 (`Delete` · Visitante, Guía, Comercio Aliado)**: Dar de baja su propia cuenta con confirmación.
- **RF-10 (`Read` · Administrador)**: Listar y buscar cuentas por rol, estado (`Pendiente`, `Activa`, `Suspendida`, `Rechazada`) e identificador, con paginado y ordenamiento.
- **RF-11 (`Update` · Administrador)**: Aprobar, rechazar, suspender o reactivar cuentas de guías, comercios aliados e instituciones.
- **RF-12 (`Delete` · Administrador)**: Eliminar cuentas con confirmación.

> **Nota de Implementación sobre Autenticación y Estado de Cuentas (`RF-01` a `RF-12`)**:
> Las tablas `visitante`, `guia`, `comercio_aliado` e `institucion` del ERE (`R27`, `R28`, `R23`, `R31`) almacenan exactamente los atributos del dominio del enunciado. Para soportar el login (`RF-05`), cambio de contraseña (`RF-08`) y gestión de estados de cuenta (`Pendiente`, `Activa`, `Suspendida`, `Rechazada` en `RF-10`/`RF-11`) además del rol `ADMINISTRADOR`, se debe acordar si se maneja mediante el diseño de **Seguridad Lógica / tabla o vista de cuentas de acceso** o columnas de control sin romper las tablas R1–R36 del ERE. (No modificar los scripts `04`–`06` ni ejecutar nada en BD sin autorización).

### B. Gestión de División Territorial, Hitos y Puntos de Anclaje (`RF-13` a `RF-27` — Responsable: Luis)
- **RF-13 (`Create` · Administrador)**: Registrar un estado por su nombre.
- **RF-14 (`Create` · Administrador)**: Registrar un municipio dentro de un estado (`PERTENECE_A`).
- **RF-15 (`Create` · Administrador)**: Registrar una parroquia dentro de un municipio (`FORMA_PARTE_DE`).
- **RF-16 (`Read` · Todos)**: Mostrar la jerarquía `estado → municipio → parroquia` en 3 columnas maestro-detalle con búsqueda por nombre.
- **RF-17 (`Update` · Administrador)**: Corregir el nombre de un estado, municipio o parroquia.
- **RF-18 (`Delete` · Administrador)**: Eliminar un estado, municipio o parroquia.
- **RF-19 (`Create` · Administrador)**: Registrar un hito con nombre, parroquia (`UBICADO_EN`), latitud `[-90,90]`, longitud `[-180,180]`, elevación, una o más categorías (chips: *Museo, Monumento, Plaza, Mural, Mercado, Árbol centenario, Edificio institucional, Mirador, Hacienda*, etc.), estado operativo, condición de libre acceso y horario de visita.
- **RF-20 (`Read` · Todos)**: Buscar hitos por nombre, categoría, estado operativo y territorio (Estado/Municipio/Parroquia), y abrir su **Ficha Integral** (`RV-01`).
- **RF-21 (`Update` · Administrador)**: Modificar datos descriptivos, ubicación, categorías y horario de un hito.
- **RF-22 (`Update` · Administrador, Institución)**: Actualizar el estado operativo de un hito (`disponible`, `en restauración`, `clausurado temporalmente`, `cerrado permanentemente`).
- **RF-23 (`Delete` · Administrador)**: Dar de baja un hito (mostrando modal de confirmación W26 con conteo de rutas, puntos de anclaje, credenciales, evaluaciones e incidencias asociadas y pidiendo escribir el nombre del hito para confirmar).
- **RF-24 (`Create` · Administrador)**: Registrar uno o varios puntos de anclaje AR (`id_recurso_tridimensional`, `latitud`, `longitud`, `altitud`, `azimut`, `inclinacion`, `rotacion`, `radio_activacion`, `escala`) para un hito.
- **RF-25 (`Read` · Administrador)**: Listar los puntos de anclaje de un hito.
- **RF-26 (`Update` · Administrador)**: Recalibrar los parámetros espaciales, el recurso, el radio o la escala de un punto de anclaje.
- **RF-27 (`Delete` · Administrador)**: Eliminar un punto de anclaje.

### C. Gestión de Red Vial y Paradas de Trasbordo (`RF-28` a `RF-40` — Responsable: Lilian)
- **RF-28 (`Create` · Administrador)**: Registrar una vía con nombre, tipo de infraestructura, modos de recorrido permitidos (uno o más), condiciones de terreno, tridimensionalidad y estado de transitabilidad.
- **RF-29 (`Read` · Administrador, Institución, Visitante, Guía)**: Buscar vías por nombre, tipo, modo de recorrido y estado de transitabilidad.
- **RF-30 (`Update` · Administrador)**: Modificar los datos de una vía.
- **RF-31 (`Update` · Administrador, Institución)**: Actualizar el estado de transitabilidad de una vía (`abierta`, `cierre parcial`, `cierre total`).
- **RF-32 (`Delete` · Administrador)**: Eliminar una vía.
- **RF-33 (`Create` · Administrador)**: Conectar dos vías indicando cuál es la anterior y cuál es la siguiente (`CONECTA`, verificando `id_via_anterior <> id_via_siguiente`).
- **RF-34 (`Delete` · Administrador)**: Eliminar una conexión entre vías.
- **RF-35 (`Create` · Todos / Administrador)**: Registrar una parada con código oficial, nombre, parroquia, modalidad, tarifa básica, accesibilidad, ubicación (`latitud`, `longitud`, `elevacion`), horario, estado, frecuencia de paso, capacidad máxima, instalaciones (checkboxes) y estacionamiento, asociándola a una o más vías (`SE_UBICA_EN`).
- **RF-36 (`Read` · Todos)**: Buscar paradas por código oficial, nombre, modalidad, estado y accesibilidad.
- **RF-37 (`Update` · Administrador, Institución)**: Modificar los datos de una parada y su estado (`activa`, `en mantenimiento`, `fuera de servicio`).
- **RF-38 (`Create/Delete` · Administrador)**: Agregar o quitar las vías a las que está asociada una parada (`SE_UBICA_EN`).
- **RF-39 (`Create/Update/Delete` · Administrador)**: Asociar hitos cercanos a una parada (`CERCANA_A`) con su distancia en metros, corregirla o desasociarla.
- **RF-40 (`Delete` · Administrador)**: Dar de baja una parada.

### D. Gestión de Rutas y Recorridos (`RF-41` a `RF-56` — Responsable: Luis)
- **RF-41 (`Create` · Administrador, Guía)**: Crear una ruta fija con nombre, municipio y estado de origen, duración estimada, mejor horario de inicio, nivel de dificultad, guía curador y guía que la encabeza (`ENCABEZA`).
- **RF-42 (`Create/Update/Delete` · Administrador, Guía)**: Definir y reordenar la secuencia de hitos de una ruta con su número de orden consecutivo (`INCLUYE`).
- **RF-43 (`Create/Delete` · Administrador, Guía)**: Asociar a la ruta las vías que recorre (`COMPRENDE`).
- **RF-44 (`Create/Update/Delete` · Administrador, Guía)**: Asociar a la ruta sus paradas de trasbordo con su orden (`TRANSBORDA_EN`).
- **RF-45 (`Read` · Todos)**: Listar y buscar rutas por nombre, tipo (`Fija`/`Dinámica`), territorio de origen, dificultad y guía.
- **RF-46 (`Update` · Administrador, Guía)**: Modificar los metadatos de una ruta fija y reasignar su guía.
- **RF-47 (`Delete` · Administrador)**: Eliminar una ruta fija.
- **RF-48 (`Create` · Visitante)**: Crear una ruta dinámica personalizada, eligiendo hitos, su orden de visita y sus preferencias de transporte (`a pie`, `bicicleta`, `transporte público`, `vehículo adaptado`).
- **RF-49 (`Read` · Visitante)**: Consultar sus rutas dinámicas propias.
- **RF-50 (`Update` · Visitante)**: Editar, reordenar o cambiar las preferencias de su ruta dinámica.
- **RF-51 (`Delete` · Visitante)**: Eliminar su ruta dinámica.
- **RF-52 (`Create` · Visitante)**: Iniciar el recorrido de una ruta (`COMPLETA` con `fecha_hora_inicio` y `fecha_hora_fin = NULL`).
- **RF-53 (`Create` · Visitante)**: Registrar el paso del visitante por un hito (`PASA_POR` con `fecha_hora_paso`).
- **RF-54 (`Update` · Visitante)**: Finalizar el recorrido en curso (`COMPLETA`, actualizando `fecha_hora_fin`).
- **RF-55 (`Read` · Visitante)**: Consultar su historial de recorridos y pasos registrados (y enlace a *El pasaporte turístico* `RV-09`).
- **RF-56 (`Delete` · Visitante)**: Descartar un recorrido en curso iniciado por error (`fecha_hora_fin IS NULL`).

### E. Gestión de Experiencias Promocionales y Credenciales (`RF-57` a `RF-67` — Responsable: Andrés)
- **RF-57 (`Create` · Comercio Aliado, Guía)**: Crear una experiencia promocional con título, fecha de activación, descripción, precio total, cupo máximo, porcentaje de descuento, fecha de vencimiento y código promocional opcional, indicando comercio promotor, guía director, ruta e hitos incluidos (`ENGLOBA`).
- **RF-58 (`Read` · Todos)**: Listar experiencias por estado calculado (`Por activar`, `Vigente`, `Vencida`), ruta, comercio y guía.
- **RF-59 (`Update` · Comercio Aliado, Guía)**: Modificar descripción, precio, cupo, descuento, vencimiento, código e hitos de una experiencia.
- **RF-60 (`Delete` · Comercio Aliado, Guía, Administrador)**: Retirar una experiencia promocional.
- **RF-61 (`Create` · Visitante)**: Adquirir una credencial digital de acceso para uno o más hitos/servicios pagados (`ACCEDE_A`), con fecha y hora de visita, cantidad de beneficiarios, monto abonado (aplicando descuento si selecciona una experiencia promocional / código promocional) y el guía o comercio aliado que la validará.
- **RF-62 (`Read` · Visitante)**: Consultar sus credenciales digitales, estado (`Emitido`, `Canjeado`, `Cancelado`, `Vencido`), código alfanumérico y código QR.
- **RF-63 (`Read` · Guía, Comercio Aliado)**: Verificar la autenticidad de una credencial por su `codigo_verificacion` (mostrando si es `Válida`, `Canjeado`, `Cancelado`, `Vencido`, `Fuera de fecha u horario` o `No asignada a este validador`).
- **RF-64 (`Update` · Guía, Comercio Aliado)**: Canjear una credencial válida, registrando `fecha_hora_canje` y pasando `estado_credencial` a `'canjeado'`.
- **RF-65 (`Update` · Visitante)**: Cancelar una credencial propia que esté en estado `'emitido'` (no canjeada).
- **RF-66 (`Update` · Automático en BD)**: El sistema marca automáticamente como `'vencido'` toda credencial `'emitido'` cuya fecha y hora de visita haya pasado sin canje.
- **RF-67 (`Delete` · Regla de Bloqueo en BD)**: El sistema **no permite el borrado físico** de credenciales de acceso (trigger `BEFORE DELETE` en `credencial_de_acceso`).

### F. Gestión de Incidencias y Evaluaciones (`RF-68` a `RF-79` — Responsables: Lilian `RF-68..74` y Andrés `RF-75..79`)
- **RF-68 (`Create` · Visitante, Guía, Institución)**: Reportar una incidencia con fecha y hora de detección, fecha estimada de resolución, narrativa, nivel de severidad (`bajo`, `medio`, `crítico`) y el hito o tramo de vía afectado (exclusivo). Si la reporta Visitante o Guía nace en `'preliminar'`; si la reporta Institución nace en `'activo'`.
- **RF-69 (`Read` · Todos)**: Listar y filtrar incidencias por estado (`preliminar`, `activo`, `vencido`, `resuelto`, `rechazado`), severidad, territorio, hito, vía y fecha.
- **RF-70 (`Update` · Visitante, Guía)**: Permitir al reportante corregir la narrativa, la severidad propuesta o el elemento afectado **únicamente mientras la incidencia esté en estado `'preliminar'`**.
- **RF-71 (`Update` · Institución)**: Verificar una incidencia preliminar (`VERIFICA`): confirmarla (pasa a `'activo'`, registrando `rif_institucion_verifica`, `fecha_de_verificacion` y ratificando/cambiando `nivel_de_severidad`) o rechazarla (pasa a `'rechazado'`).
- **RF-72 (`Update` · Institución)**: Conceder una prórroga a una incidencia activa registrando `fecha_prorroga > fecha_estimada_resolucion` y `justificacion_prorroga`.
- **RF-73 (`Update` · Institución)**: Cerrar formalmente una incidencia (`CIERRA`), pasando a `'resuelto'` y registrando `rif_institucion_cierra` y `fecha_cierre`.
- **RF-74 (`Delete` · Visitante, Guía)**: Permitir al reportante retirar (eliminar) su incidencia **únicamente mientras esté en estado `'preliminar'`**.
- **RF-75 (`Create` · Visitante)**: Registrar una evaluación (`evaluacion`) de una ruta completada o de un hito visitado con calificación (1 a 5 estrellas), seguridad percibida (1 a 5 estrellas) y opinión textual (`marca_verificada_recorr = TRUE`).
- **RF-76 (`Read` · Todos)**: Consultar evaluaciones de una ruta o hito y las propias emitidas por el visitante.
- **RF-77 (`Update` · Visitante)**: Modificar su propia evaluación.
- **RF-78 (`Delete` · Visitante)**: Eliminar su propia evaluación.
- **RF-79 (`Update/Delete` · Administrador)**: Moderación de evaluaciones: ocultar o eliminar evaluaciones con contenido ofensivo.

---

## 8. Catálogo Oficial de los 31 Reportes y 6 Funcionalidades de Valor Agregado (Primera Entrega)

En la Primera Entrega (págs. 26–35 y wireframes de págs. 51–64 de [`RESOURCES/primera-entrega-rutasvenezuela.pdf`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/RESOURCES/primera-entrega-rutasvenezuela.pdf)) el equipo definió **6 funcionalidades de valor agregado** y **31 reportes estratégicos por rol**, con autoría asignada:

### Funcionalidades de Valor Agregado
1. **Recomendador inteligente de recorridos (Luis — `1.4`)**: Propone rutas según tiempo disponible, territorio, intereses (categorías), modo de transporte, requerimiento de accesibilidad y hora de inicio, calculando un puntaje de afinidad `0–100`. Permite guardarla como ruta dinámica.
2. **Visor patrimonial de realidad aumentada (Luis — `1.5`)**: Dada una posición `(latitud, longitud, elevación)` y radio de búsqueda, recupera los `punto_de_anclaje` cercanos calculando la distancia 3D en metros y verificando si cae dentro del `radio_activacion`.
3. **Monitoreo de alertas e incidencias (Lilian — `1.6`)**: Flujo completo del ciclo de vida de incidencias (`preliminar` $\to$ `activo` / `rechazado` $\to$ `vencido` / `resuelto`) y alertas sobre elementos afectados en ruta.
4. **Observatorio de infraestructura y mantenimiento (Lilian — `1.7`)**: Tableros para instituciones públicas con estado operativo de hitos, transitabilidad de vías, paradas inhabilitadas para trasbordo por cierre total de vía, tiempos de respuesta y afluencia.
5. **Plataforma de acompañamiento y guías locales (Andrés — `1.8`)**: Gestión de guías acreditados, rutas que encabezan, experiencias que dirigen, validación de credenciales e indicadores de desempeño e ingresos.
6. **Gestor de paquetes promocionales y boletería digital (Andrés — `1.9`)**: Creación de combos promocionales por comercios y guías, emisión de credenciales con QR y validación/canje en sitio sin reventa.

### Matriz de los 31 Reportes por Rol y Responsable

| Código | Rol | Título del Reporte | Parámetros de Entrada | Datos de Salida Clave | Autor |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **RV-01** | Visitante | **Ficha integral del hito y cobertura en rutas** (Consulta 1) | Hito (nombre y territorio) | Datos del hito, coordenadas 3D, categorías, estado, horario; tabla de rutas (fijas/dinámicas) que lo incluyen y orden; paradas cercanas con distancia; incidencias activas; calificación/seguridad promedio; n.º recursos AR. | **Luis** |
| **RV-02** | Visitante | **Rutas por categoría y territorio** (Consulta 2) | Estado, municipio (opc.), categoría, tipo de ruta, dificultad, duración máx. | Ruta, municipio/estado de origen, tipo, duración, dificultad, n.º de hitos, guía, calificación promedio, n.º de recorridos (ordenado por calificación). | **Luis** |
| **RV-03** | Visitante | **Servicios en ruta y tiempo estimado de llegada (ETA)** (Consulta 3) | Ruta, tipología de servicio, origen (inicio ruta o lat/long actual), modo de transporte | Orden, servicio/hito, tipo, distancia acumulada (km), ETA (min), abierto ahora (sí/no), estado operativo. | **Luis** |
| **RV-04** | Visitante | **Valoraciones y seguridad de una ruta** (Consulta 4) | Ruta, rango de fechas, calificación mínima | Promedio de calificación y seguridad, n.º de reseñas, histograma de 1 a 5 estrellas, listado de reseñas verificadas con país del autor. | **Luis** |
| **RV-05** | Visitante | **Recursos de realidad aumentada cercanos** (Consulta 5) | Latitud, longitud, elevación de origen, radio de búsqueda (m) | Hito, `id_recurso_tridimensional`, distancia 3D (m), azimut, inclinación, rotación, escala, ¿dentro del radio de activación? (sí/no), ordenado por distancia. | **Luis** |
| **RV-06** | Visitante | **Paradas de trasbordo y operatividad de vías** (Consulta 6) | Ruta, modalidad (opc.), solo accesibles (sí/no) | Orden de trasbordo, código y nombre de parada, modalidad, tarifa, horario, frecuencia, accesibilidad, vía asociada, estado de la vía, incidencias activas en la vía, ¿apta para trasbordo? (sí/no). | **Luis** |
| **RV-07** | Visitante | **Experiencias promocionales vigentes por recorrido** (Consulta 7) | Ruta, rango de precio | Título, comercio, guía, hitos incluidos, precio, % descuento, precio final, cupo disponible, vence en (días), código promocional. | **Luis** |
| **RV-08** | Visitante | **Recomendación inteligente de recorridos** | Tiempo disponible (min), territorio, categorías de interés, modo, requiere accesibilidad, hora de inicio | Ruta, puntaje de afinidad (0–100), duración, dificultad, coincidencia de categorías, accesibilidad (sí/no), mejor horario, calificación. | **Luis** |
| **RV-09** | Visitante | **El pasaporte turístico** | Rango de fechas | Totales (rutas completadas, hitos visitados, estados visitados, km); tabla de rutas completadas con inicio, fin, duración real vs. estimada, hitos visitados/total, ¿evaluada? (sí/no). | **Luis** |
| **RG-01** | Guía | **Agenda de experiencias y cupos** | Rango de fechas, estado | Experiencia, ruta, comercio, fecha de visita, beneficiarios vendidos/cupo, % ocupación, credenciales emitidas sin canjear. | **Andrés** |
| **RG-02** | Guía | **Desempeño de mis rutas** | Rango de fechas, ruta | Por ruta encabezada: recorridos completados, duración real promedio vs. estimada, calificación y seguridad promedio, tendencia mensual. | **Andrés** |
| **RG-03** | Guía | **Ingresos por credenciales validadas** | Mes o rango de meses | Fecha de canje, código, hito/servicio, beneficiarios, monto; totales por día y mes. | **Andrés** |
| **RG-04** | Guía | **Incidencias activas en mis rutas** | Ruta, severidad | Ruta, hito o vía afectada, severidad, estado, narrativa, resolución estimada o prórroga. | **Andrés** |
| **RG-05** | Guía | **Perfil de los visitantes de mis rutas** | Rango de fechas, ruta | Distribución por idioma nativo, país de origen y requerimiento de accesibilidad (conteo y %). | **Andrés** |
| **RC-01** | Comercio | **Rendimiento de experiencias promocionales** | Rango de fechas, estado de la experiencia | Por experiencia: credenciales vendidas, beneficiarios, % ocupación, ingreso bruto, descuento otorgado (Bs), tasa de canje, tasa de cancelación, calificación de la ruta. | **Andrés** |
| **RC-02** | Comercio | **Conciliación de canjes** | Fecha o rango de fechas | Fecha y hora de canje, código, documento del visitante (enmascarado), hito/servicio, beneficiarios, monto; subtotal diario, total del período y cuenta bancaria destino. | **Andrés** |
| **RC-03** | Comercio | **Tráfico de visitantes en mis rutas** | Rango de fechas, ruta | Matriz día de la semana $\times$ franja horaria con número de pasos (mapa de calor); Top 5 hitos por afluencia. | **Andrés** |
| **RC-04** | Comercio | **Perfil del cliente** | Rango de fechas | Distribución por país de origen e idioma; tamaño promedio de grupo (beneficiarios/credencial); % nacionales vs. extranjeros. | **Andrés** |
| **RC-05** | Comercio | **Alertas de vencimiento y cupo** | Ventana (días), umbral de ocupación (%) | Experiencia, fecha de vencimiento, días restantes, cupo disponible, % ocupación, semáforo (`Verde`, `Amarillo`, `Rojo`). | **Andrés** |
| **RI-01** | Institución | **Afluencia de visitantes por territorio** | Nivel territorial, territorio, rango de fechas | Por territorio: pasos registrados, visitantes únicos, recorridos completados, variación vs. período anterior; Top 10 hitos; serie mensual. | **Lilian** |
| **RI-02** | Institución | **Estado de conservación y operatividad de hitos** | Territorio, categoría | Conteo y % por estado operativo; lista de hitos no disponibles con incidencias asociadas, días en ese estado y afluencia histórica. | **Lilian** |
| **RI-03** | Institución | **Tablero de incidencias y tiempos de respuesta** | Territorio, rango de fechas, severidad | Conteo por estado $\times$ severidad; tiempo medio de verificación (h) y resolución (días); % resueltas a tiempo; desglose por institución verificadora. | **Lilian** |
| **RI-04** | Institución | **Incidencias vencidas o sin verificar** | Territorio, severidad | N.º de reporte, afectado, severidad, reportante (rol), días de antigüedad, días de vencimiento (ordenado por crítico primero). | **Lilian** |
| **RI-05** | Institución | **Estado de la red vial y del transporte** | Territorio, tipo de vía, modalidad | Vías por estado; paradas por estado; paradas que no pueden ofrecerse como trasbordo por cierre total de vía; rutas afectadas. | **Lilian** |
| **RI-06** | Institución | **Demanda de servicios en ruta** | Territorio, rango de fechas, categoría | Hito/servicio, credenciales emitidas, canjeadas, beneficiarios, monto total, experiencias activas que lo incluyen. | **Lilian** |
| **RI-07** | Institución | **Percepción de seguridad** | Territorio, umbral (ej. `< 3`) | Ruta/hito bajo el umbral, seguridad promedio, n.º de evaluaciones, incidencias activas, paradas cercanas sin vigilancia o iluminación. | **Lilian** |
| **RI-08** | Institución | **Accesibilidad e inclusión** | Territorio | % de paradas por nivel de accesibilidad; rutas con todas sus vías aptas para vehículo adaptado; visitantes con accesibilidad registrada que hicieron recorridos; brecha. | **Lilian** |
| **RI-09** | Institución | **Perfil del visitante** | Territorio, rango de fechas o meses | Visitantes por país de origen e idioma nativo; % internacional; evolución mensual. | **Lilian** |
| **RA-01** | Admin | **Panel general de la plataforma** | Rango de fechas | Cuentas por rol y estado, totales de hitos, rutas (fijas/dinámicas), paradas, experiencias vigentes, credenciales del período, incidencias activas y evaluaciones. | **Lilian** |
| **RA-02** | Admin | **Auditoría de calidad del catálogo** | Tipo de hallazgo | Conteo y ejemplos de: hitos sin anclaje AR, sin horario (no libres) o sin categoría; rutas sin guía o con menos de 2 hitos; paradas sin vía; vías sin conexiones; experiencias con hitos fuera de su ruta. | **Lilian** |
| **RA-03** | Admin | **Crecimiento y actividad por rol** | Rango de fechas, rol | Serie mensual de altas por rol; solicitudes pendientes y su antigüedad; cuentas sin actividad en 90 días. | **Lilian** |

---

## 9. Reglas Explícitas Pendientes para Triggers y Funciones PL/pgSQL

Las siguientes restricciones explícitas dependen de múltiples tablas o de la fecha/hora actual y **deben implementarse mediante Triggers, Funciones y Procedimientos PL/pgSQL** repartidas entre los tres integrantes:

1. **Bloque Luis (`R1–R13`)**:
   - `RH1`: Todo hito debe tener al menos una categoría registrada en `hito_categoria`.
   - `RR2`: El `orden_recorrido` de los hitos de una ruta en `incluye` debe comenzar en 1 y ser consecutivo sin saltos ($1, 2, \dots, n$).
   - `RR3`: El primer hito de una ruta (`orden_recorrido = 1` en `incluye`) debe estar ubicado en el mismo Estado y Municipio de origen de la ruta (`id_estado_hito = id_estado_ruta AND id_municipio_hito = id_municipio_ruta`).
   - `RR5` (parte temporal): `fecha_hora_inicio <= CURRENT_TIMESTAMP` y (`fecha_hora_fin IS NULL OR fecha_hora_fin <= CURRENT_TIMESTAMP`).
   - Disyunción y totalidad de la especialización de `ruta` entre `ruta_fija` y `ruta_dinamica` (toda ruta es fija o dinámica, no ambas).
2. **Bloque Lilian (`R14–R25`)**:
   - `RD5`: Toda vía debe tener al menos un modo de recorrido en `via_modos_de_recorrido`.
   - Participación total de `parada_trasbordo` en `se_ubica_en`: Toda parada debe estar asociada al menos a una vía física.
   - `RT2`: Una parada de transbordo no puede asociarse como transbordo de una ruta (`transborda_en`) si la vía en la que se ubica (`se_ubica_en`) está en `'cierre total'`, ni una vía con `'cierre total'` puede dejar a una parada de transbordo activa sin vías habilitadas.
   - `RX2` (en 1.ª Entrega) / `RX3` (en scripts v2): Todo hito que `engloba` una `experiencia_promocional` debe formar parte de la ruta sobre la que transcurre dicha experiencia (debe existir en `incluye` para esa ruta).
   - `RX3` (en 1.ª Entrega) / `RX4` (en scripts v2): El guía que dirige una `experiencia_promocional` debe estar vinculado a la ruta de esa experiencia mediante `encabeza`.
   - Coherencia de `tiene_estacionamiento = TRUE` en `parada_trasbordo` con la instalación `'estacionamiento de transferencia'` en `parada_instalaciones`.
3. **Bloque Andrés (`R26–R36`)**:
   - Exclusividad de categoría `reportante` (`R26`): Un `id_reportante` pertenece a lo sumo a un actor entre `visitante`, `guia` o `institucion`.
   - `RI1` / `RI2`: Cuando una incidencia es reportada por un usuario regular (`visitante` o `guia`), debe registrarse en `estado_incidencia = 'preliminar'` sin institución verificadora; para estar en `'activo'`, `'vencido'`, `'resuelto'` o `'rechazado'`, tuvo que ser verificada por una `institucion` (`rif_institucion_verifica IS NOT NULL`) o haber sido reportada directamente por una `institucion`.
   - `RI4` / `RI4b`: Una incidencia `'activo'` no ha superado `COALESCE(fecha_prorroga, fecha_estimada_resolucion)`; pasa a `'vencido'` si superó dicha fecha sin que ninguna institución haya registrado su cierre (`rif_institucion_cierra IS NULL`).
   - `RV2` / `RV2b`: Un visitante solo puede registrar una `evaluacion` sobre una ruta si previamente la completó en `completa` (`fecha_hora_fin IS NOT NULL` y `fecha_hora_fin::DATE <= fecha_emision`), o sobre un hito si previamente registró su paso en `pasa_por` (`fecha_hora_paso::DATE <= fecha_emision`).
   - `RX4` (en 1.ª Entrega) / `RX5` (en scripts v2): Una `credencial_de_acceso` adquirida mediante una `experiencia_promocional` (`id_exper_promo IS NOT NULL`) debe tener `fecha_hora_visita::DATE` dentro de `[fecha_activacion, fecha_vencimiento]` de esa experiencia y solo puede dar acceso en `accede_a` a hitos que dicha experiencia `engloba`.
   - `RC3`: Una credencial canjeada (`fecha_hora_canje IS NOT NULL`) solo puede canjearse una única vez, en la misma fecha programada (`fecha_hora_canje::DATE = fecha_hora_visita::DATE`) y dentro del horario operativo de los hitos a los que accede (`es_libre_acceso = TRUE` o `fecha_hora_canje::TIME BETWEEN hora_apertura_hito AND horario_cierre_hito`) y, si la valida un `comercio_aliado`, dentro de `hora_apertura_comercio_aliado` y `hora_cierre_comercio_aliado`.
   - `RC4` y `RF-66` / `RF-67`: Una credencial `'vencido'` tiene `fecha_hora_visita < CURRENT_TIMESTAMP`, actualización automática de credenciales vencidas (`RF-66`) y prohibición de borrado físico (`DELETE`) de credenciales (`RF-67`).

---

## 10. Alineación entre los Wireframes de la 1.ª Entrega (`W01–W26`) y el Diseño Visual Propuesto (`RESOURCES/diseno-ui-mockups.jpg`)

La interfaz web en [`/frontend`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/frontend) debe **combinar la estética visual** del diseño propuesto ([`RESOURCES/diseno-ui-mockups.jpg`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/RESOURCES/diseno-ui-mockups.jpg) y [`frontend/src/styles/theme.css`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/frontend/src/styles/theme.css)) con **todos los campos, reglas, filtros, tablas paginadas y acciones CRUD** de las 26 pantallas (`W01` a `W26`) y los 31 reportes diseñados en la Primera Entrega (págs. 35–64 de [`RESOURCES/primera-entrega-rutasvenezuela.pdf`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/RESOURCES/primera-entrega-rutasvenezuela.pdf)):

### Paleta y Tokens Visuales (`frontend/src/styles/theme.css`)
- `--c-ink: #0E1410` (Texto principal y overlays oscuros)
- `--c-forest: #1E3322` (Header, sidebar del panel por rol, badges y botones secundarios oscuros)
- `--c-orange: #F06318` (Botones CTA principales, estrellas, acentos activos)
- `--c-sand: #E9C59F`, `--c-sand-light: #F5ECE1` (fondo general), `--c-sand-soft: #FAF5EE` (superficies/tarjetas)
- Fuente: `'Karla', system-ui, sans-serif` + iconos `'Material Symbols Outlined'`.

### Mapa Completo de Pantallas (`W01–W26` + Vistas Públicas + Reportes)

1. **Vistas Públicas de Exploración (`diseno-ui-mockups.jpg`)**:
   - **Inicio (`/`)**: Hero *"Descubre Venezuela"*, buscador rápido y tarjetas de *Rutas destacadas*.
   - **Explorador de Rutas (`/rutas`)**: Sidebar de filtros (*Estado, Municipio, Categoría, Tipo, Dificultad, Duración*) + grilla/tabla paginada y ordenable + detalle de ruta con pestañas (*Descripción, Itinerario, Hitos, Paradas de trasbordo, Experiencias vigentes, Comentarios*).
   - **Explorador de Hitos (`/hitos`)**: Mapa interactivo con vista previa flotante + filtro por categorías + tabla/catálogo paginado y acceso a la **Ficha Integral del Hito (`RV-01`)** y al **Visor AR (`RV-05`)**.
   - **Transporte y Vías (`/transporte`)**: Selector por modalidad (*Metro, Autobús urbano, Embarcadero, Teleférico, Vías principales*) con listado paginado de paradas y vías, instalaciones y estado operativo.
   - **Experiencias Promocionales (`/experiencias`)**: Catálogo de paquetes promocionales vigentes con precios, descuentos, comercio, guía, hitos incluidos y botón de compra de credencial.

2. **Acceso, Registro, Perfil y Cuentas (`W01–W07` — Andrés)**:
   - **W01 Inicio de sesión (`/iniciar-sesion`)**: Selector de rol (`Visitante`, `Guía`, `Comercio aliado`, `Institución`, `Administrador`), campos dinámicos de identificador según el rol elegido (`Tipo + N.º de documento` para Visitante; `N.º RTN + Código de licencia` para Guía; `RIF` para Comercio e Institución), contraseña y botón *"Explorar como invitado"* (`RF-05`).
   - **W02 Registro de visitante (`/registro/visitante`)**: Selector superior (`Visitante | Guía | Comercio aliado`), todos los campos de `R27` y validaciones `RU6–RU8`, `RD11` (`RF-01`).
   - **W03 Solicitud de registro de guía (`/registro/guia`)**: Campos de `R28` + selector múltiple/chips para `especialidades` (`R29`) e `idiomas` (`R30`) (`RF-02`).
   - **W04 Solicitud de registro de comercio aliado (`/registro/comercio-aliado`)**: Campos fiscales, aforo, permiso sanitario, horario y cuenta bancaria de `R23` (`RF-03`).
   - **W05 Mi perfil (`/mi-perfil`)**: Edición de perfil según el rol (`RF-06`, `RF-07`), bloque para **Cambiar contraseña** (`RF-08`) y bloque para **Dar de baja mi cuenta** (`RF-09`).
   - **W06 Gestión de cuentas (`/admin/cuentas`)**: Tabla paginada y ordenable con pestañas (`Todas`, `Pendiente`, `Activa`, `Suspendida`, `Rechazada`), filtro por identificador y rol, acciones *Aprobar, Rechazar, Suspender, Reactivar, Eliminar* (`RF-10` a `RF-12`) y botón *"+ Registrar institución"*.
   - **W07 Registro de institución (`/admin/cuentas/nueva-institucion`)**: Formulario del Administrador para crear tuplas en `R31` (`RF-04`).

3. **División Territorial, Hitos y Puntos de Anclaje (`W08–W11` — Luis)**:
   - **W08 División territorial (`/admin/territorio`)**: Vista en 3 columnas sincronizadas (*Estados* $\to$ *Municipios del Estado* $\to$ *Parroquias del Municipio*) con buscador, botones `+ Estado`, `+ Municipio`, `+ Parroquia`, `Corregir nombre` y `Eliminar` (`RF-13` a `RF-18`).
   - **W09 Catálogo de hitos (`/admin/hitos`)**: Tabla con filtros por Nombre, Estado, Municipio, Parroquia, Categoría y Estado operativo; ordenamiento por columnas; paginado; acciones `Ficha`, `Editar`, `Cambiar estado` (también visible para Institución) y `Dar de baja` (`RF-20`, `RF-22`, `RF-23`).
   - **W10 Formulario de hito (`/admin/hitos/nuevo` y edición)**: Selectores en cascada Estado/Municipio/Parroquia, nombre, chips de categorías, coordenadas decimales con selector en mapa, estado operativo, libre acceso y horario (`RF-19`, `RF-21`).
   - **W11 Puntos de anclaje (`/admin/hitos/:id/anclajes`)**: Tabla de recursos 3D del hito con acciones `Recalibrar` y `Eliminar`, más formulario inferior para registrar/editar anclajes con vista previa 3D (`RF-24` a `RF-27`).

4. **Red Vial y Paradas de Trasbordo (`W12–W14` — Lilian)**:
   - **W12 Vías y conexiones (`/admin/vias`)**: Listado paginado y filtrable de vías a la izquierda + panel editor a la derecha con datos de la vía, chips de `modos_de_recorrido` (`R15`) y gestor de conexiones `Anterior` / `Siguiente` (`CONECTA` `R16`) (`RF-28` a `RF-34`).
   - **W13 Paradas de trasbordo (`/admin/paradas`)**: Tabla paginada y ordenable con filtros por código oficial, nombre, modalidad, estado y accesibilidad (`RF-36`, `RF-37`, `RF-40`).
   - **W14 Formulario de parada (`/admin/paradas/nueva` y edición)**: Datos de `R18`, checkboxes de `instalaciones` (`R19`), panel derecho para asociar/quitar **Vías asociadas** (`SE_UBICA_EN` `R20`) y **Hitos cercanos con distancia en metros** (`CERCANA_A` `R21`) (`RF-35`, `RF-38`, `RF-39`).

5. **Rutas Fijas, Rutas Dinámicas y Recorridos (`W15–W17` — Luis)**:
   - **W15 Rutas fijas (`/admin/rutas`)**: Tabla paginada y filtrable de rutas + panel maestro-detalle para crear/editar una Ruta Fija con **3 columnas de armado**: *Secuencia de hitos* (`INCLUYE` con reordenamiento $1 \dots n$), *Vías que recorre* (`COMPRENDE`) y *Paradas de trasbordo* (`TRANSBORDA_EN` con orden) (`RF-41` a `RF-47`).
   - **W16 Mis rutas dinámicas (`/mis-rutas`)**: Lista de rutas creadas por el visitante + editor con checkboxes de preferencias de transporte (`R10`) y secuencia ordenada de hitos (`RF-48` a `RF-51`).
   - **W17 Recorrido en curso (`/recorrido`)**: Selector de ruta para **Iniciar recorrido** (`RF-52`), mapa de progreso con botón **Registrar paso por este hito** (`PASA_POR` `RF-53`), **Finalizar recorrido** (`RF-54`), **Descartar recorrido** (`RF-56`) y tabla lateral de **Historial de recorridos** (`RF-55`).

6. **Experiencias Promocionales y Credenciales de Acceso (`W18–W21` — Andrés)**:
   - **W18 Experiencias promocionales (`/comercio/experiencias`)**: Tabla filtrable por estado (`Todas`, `Por activar`, `Vigente`, `Vencida`), ruta, comercio y guía + formulario lateral para crear/editar experiencias seleccionando los hitos incluidos de la ruta elegida (`ENGLOBA`) (`RF-57` a `RF-60`).
   - **W19 Adquirir credencial (`/credenciales/nueva`)**: Selección de hitos/servicios pagados (`ACCEDE_A`), fecha y hora de visita, cantidad de beneficiarios, validador (`Guía` o `Comercio aliado`), experiencia promocional / código promocional opcional y resumen de pago con descuento calculado (`RF-61`).
   - **W20 Mis credenciales (`/credenciales`)**: Tarjeta de pase activo con código QR y botón *Cancelar credencial* (`RF-65`), más tabla paginada por estado (`Todas`, `Emitido`, `Canjeado`, `Cancelado`, `Vencido`) (`RF-62`).
   - **W21 Validar y canjear credencial (`/comercio/validar` y `/guia/validar`)**: Escáner/buscador por `codigo_verificacion`, badge de estado de validación y botón **Canjear credencial** (`RF-63`, `RF-64`).

7. **Incidencias, Evaluaciones y Confirmación de Borrado (`W22–W26` — Lilian y Andrés)**:
   - **W22 Reportar incidencia (`/incidencias/nueva`)**: Selector exclusivo `Hito | Tramo de vía`, fecha/hora de detección, fecha estimada de resolución, severidad (`Bajo`, `Medio`, `Crítico`), narrativa y tabla lateral de *Mis incidencias* con botones `Corregir` y `Retirar` para las que siguen en estado `'preliminar'` (`RF-68`, `RF-70`, `RF-74`).
   - **W23 Bandeja de incidencias (`/institucion/incidencias`)**: Tabla filtrable y paginada para la Institución + panel lateral con las 3 etapas del flujo: **1. Verificar** (*Confirmar* ratificando severidad o *Rechazar*), **2. Prórroga** (fecha y justificación) y **3. Cierre** (`fecha_cierre`) (`RF-69`, `RF-71` a `RF-73`).
   - **W24 Reseñas (`/resenas`)**: Formulario del Visitante para evaluar una `Ruta` completada o un `Hito` con paso registrado (estrellas 1–5 para calificación y seguridad percibida + opinión) y listado lateral de *Mis evaluaciones* con edición y borrado (`RF-75` a `RF-78`).
   - **W25 Moderación de evaluaciones (`/admin/moderacion`)**: Tabla paginada para el Administrador con filtros por objeto evaluado, calificación y búsqueda de texto en la opinión, con acciones `Ocultar` / `Mostrar` y `Eliminar` (`RF-79`).
   - **W26 Modal de confirmación de borrado**: Componente reutilizable que muestra los registros dependientes antes de confirmar una eliminación y exige validación explícita.

8. **Centro de Reportes (`/reportes`, `/guia/reportes`, `/comercio/reportes`, `/institucion/reportes`, `/admin/reportes`)**:
   - Selector del reporte según el rol autenticado (`RV-01..09`, `RG-01..05`, `RC-01..05`, `RI-01..09`, `RA-01..03`), barra de parámetros de filtrado, visualización interactiva en pantalla (KPIs, tablas ordenables, barras de distribución/mapas de calor) y botón de exportación vía **`jsreport`** (PDF / Excel).

---

## 11. Inventario de Archivos en `/RESOURCES`

- [`RESOURCES/README.md`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/RESOURCES/README.md): Este documento maestro de contexto para IAs y desarrolladores.
- [`RESOURCES/ALCANCE_ANDRES.md`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/RESOURCES/ALCANCE_ANDRES.md): Resumen dedicado y checklist exacto del alcance de **Andrés Gil** (Módulo 4 + Actores `R26–R36` e infraestructura transversal de autenticación, roles y estados).
- [`RESOURCES/reparto-andres-modulo.jpg`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/RESOURCES/reparto-andres-modulo.jpg) y [`RESOURCES/reparto-andres-infraestructura.jpg`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/RESOURCES/reparto-andres-infraestructura.jpg): Capturas de referencia del reparto oficial de Andrés.
- [`RESOURCES/enunciado-proyecto-rutasvenezuela.pdf`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/RESOURCES/enunciado-proyecto-rutasvenezuela.pdf): Enunciado oficial completo del proyecto (Primera y Segunda Entrega).
- [`RESOURCES/primera-entrega-rutasvenezuela.pdf`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/RESOURCES/primera-entrega-rutasvenezuela.pdf): Documento completo de la Primera Entrega del Equipo 9 (Planificación, Matriz de responsabilidades, Trazabilidad, Requisitos CRUD `RF-01..RF-79`, Valor Agregado, 31 Reportes, Wireframes `W01..W26`, Diagrama ERE, Restricciones LPO y Modelo Relacional).
- [`RESOURCES/actualizacion-modelo-relacional-ere-v1.1.pdf`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/RESOURCES/actualizacion-modelo-relacional-ere-v1.1.pdf): Documento de correcciones del ERE V1.1 (`ES_ORIGEN_DE`, `PARADA_TRASBORDO` fuerte, `VÍA` fuerte, `RR3` y `RU9`).
- [`RESOURCES/documentacion-scripts-bd-v2.pdf`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/RESOURCES/documentacion-scripts-bd-v2.pdf): Documentación detallada del reparto de autoría, criterios de diseño físico con IDs y código SQL de los scripts `01` a `12`.
- [`RESOURCES/database_scripts_con_IDs_v2.zip`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/RESOURCES/database_scripts_con_IDs_v2.zip): Respaldo comprimido de los 12 scripts SQL base con IDs y claves compuestas (ubicados también en [`/database`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/database)).
- [`RESOURCES/diseno-ui-mockups.jpg`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/RESOURCES/diseno-ui-mockups.jpg): Diseño visual de referencia (paleta verde bosque, arena y naranja) para el frontend de RutasVenezuela.
- [`RESOURCES/lenguaje-logico-restricciones-explicitas.pdf`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/RESOURCES/lenguaje-logico-restricciones-explicitas.pdf): Material de apoyo oficial de la cátedra (*Un Lenguaje Lógico para especificar Restricciones Explícitas en el Modelo ERE y sus Extensiones*, con reglas, cuantificadores numéricos y ejemplos en LPO).
- [`RESOURCES/cualidades-esquema-bd.pdf`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/RESOURCES/cualidades-esquema-bd.pdf): Láminas de la Prof.ª Marlene Goncalves (*Sistemas de Bases de Datos INFO-02012* — Las 8 Cualidades de un esquema de BD).
- [`RESOURCES/notacion-ere-navathe-chen-uml.pdf`](file:///c:/dev/PROYECTO-BASE-DE-DATOS.-RUTASVENEZUELA/RESOURCES/notacion-ere-navathe-chen-uml.pdf): Láminas de la Prof.ª Marlene Goncalves (*Sistemas de Bases de Datos INFO-02012* — Notación ERE `(min, max)` de Navathe, Pata de Gallo, Chen y UML).
