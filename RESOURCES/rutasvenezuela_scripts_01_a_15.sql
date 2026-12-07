-- ============================================================================
-- RutasVenezuela (Equipo 9 - UCAB) | Script SQL Consolidado (01 a 15)
-- Contiene todos los scripts de database/ en orden de ejecucion.
-- Ejecutar conectado a la BD rutasvenezuela (despues de 00_roles_y_bd.sql).
-- ============================================================================
SET client_encoding TO 'UTF8';

-- ----------------------------------------------------------------------------
-- ARCHIVO: database/01_drop_territorio_hitos_rutas.sql
-- ----------------------------------------------------------------------------
-- 01_drop_luis.sql | Autor: Luis | Equipo 9 - RutasVenezuela (ERE V1.1)
-- Elimina las tablas R1-R13 (territorio, hitos, anclajes y rutas).
SET client_encoding TO 'UTF8';
 
BEGIN;
DROP TABLE IF EXISTS completa                   CASCADE;  -- R13
DROP TABLE IF EXISTS encabeza                   CASCADE;  -- R12
DROP TABLE IF EXISTS incluye                    CASCADE;  -- R11
DROP TABLE IF EXISTS ruta_dinamica_preferencias CASCADE;  -- R10
DROP TABLE IF EXISTS ruta_dinamica              CASCADE;  -- R9
DROP TABLE IF EXISTS ruta_fija                  CASCADE;  -- R8
DROP TABLE IF EXISTS ruta                       CASCADE;  -- R7
DROP TABLE IF EXISTS punto_de_anclaje           CASCADE;  -- R6
DROP TABLE IF EXISTS hito_categoria             CASCADE;  -- R5
DROP TABLE IF EXISTS hito                       CASCADE;  -- R4
DROP TABLE IF EXISTS parroquia                  CASCADE;  -- R3
DROP TABLE IF EXISTS municipio                  CASCADE;  -- R2
DROP TABLE IF EXISTS estado                     CASCADE;  -- R1
COMMIT;

-- ----------------------------------------------------------------------------
-- ARCHIVO: database/02_drop_vias_paradas_experiencias.sql
-- ----------------------------------------------------------------------------
-- 02_drop_vias_paradas_experiencias.sql | Autor: Lilian
-- Elimina las tablas vias, paradas, comercios y experiencias.
SET client_encoding TO 'UTF8';
 
BEGIN;

-- Vistas de 14_triggers_views_lilian.sql (borrado en cascade)
DROP VIEW IF EXISTS v_experiencias_publico CASCADE;
DROP VIEW IF EXISTS v_paradas_publico      CASCADE;
DROP VIEW IF EXISTS v_vias_publico         CASCADE;
DROP VIEW IF EXISTS v_comercios_publico    CASCADE;

DROP TABLE IF EXISTS engloba                  CASCADE;  -- R25
DROP TABLE IF EXISTS experiencia_promocional  CASCADE;  -- R24
DROP TABLE IF EXISTS comercio_aliado          CASCADE;  -- R23
DROP TABLE IF EXISTS transborda_en            CASCADE;  -- R22
DROP TABLE IF EXISTS cercana_a                CASCADE;  -- R21
DROP TABLE IF EXISTS se_ubica_en              CASCADE;  -- R20
DROP TABLE IF EXISTS parada_instalaciones     CASCADE;  -- R19
DROP TABLE IF EXISTS parada_trasbordo         CASCADE;  -- R18
DROP TABLE IF EXISTS comprende                CASCADE;  -- R17
DROP TABLE IF EXISTS conecta                  CASCADE;  -- R16
DROP TABLE IF EXISTS via_modos_de_recorrido   CASCADE;  -- R15
DROP TABLE IF EXISTS via                      CASCADE;  -- R14
COMMIT;

-- ----------------------------------------------------------------------------
-- ARCHIVO: database/03_drop_andres.sql
-- ----------------------------------------------------------------------------
-- 03_drop_andres.sql | Autor: Andrés E. Gil B. | Equipo 9 - RutasVenezuela (ERE V1.1)
-- Elimina vistas de seguridad, esquema seguridad y tablas R26-R36 (actores, incidencias, evaluaciones, credenciales).
SET client_encoding TO 'UTF8';

BEGIN;
DROP VIEW IF EXISTS v_andres_audit_trail_admin       CASCADE;
DROP VIEW IF EXISTS v_andres_credenciales_validador  CASCADE;
DROP VIEW IF EXISTS v_andres_evaluaciones_publico    CASCADE;
DROP VIEW IF EXISTS v_andres_alertas_activas_publico CASCADE;
DROP VIEW IF EXISTS v_andres_visitantes_publico      CASCADE;
DROP SCHEMA IF EXISTS seguridad                      CASCADE;

DROP TABLE IF EXISTS accede_a              CASCADE;  -- R36
DROP TABLE IF EXISTS credencial_de_acceso  CASCADE;  -- R35
DROP TABLE IF EXISTS evaluacion            CASCADE;  -- R34
DROP TABLE IF EXISTS incidencia            CASCADE;  -- R33
DROP TABLE IF EXISTS pasa_por              CASCADE;  -- R32
DROP TABLE IF EXISTS institucion           CASCADE;  -- R31
DROP TABLE IF EXISTS guia_idiomas          CASCADE;  -- R30
DROP TABLE IF EXISTS guia_especialidades   CASCADE;  -- R29
DROP TABLE IF EXISTS guia                  CASCADE;  -- R28
DROP TABLE IF EXISTS visitante             CASCADE;  -- R27
DROP TABLE IF EXISTS reportante            CASCADE;  -- R26
COMMIT;

-- ----------------------------------------------------------------------------
-- ARCHIVO: database/04_create_territorio_hitos_rutas.sql
-- ----------------------------------------------------------------------------
-- 04_create_luis.sql | Autor: Luis | Equipo 9 - RutasVenezuela (ERE V1.1)
-- Crea R1-R13. Las FK hacia VISITANTE y GUIA se agregan en 07_alter_luis.sql.
-- Ids por identidad (secuencia) y PK compuestas con los ids de los dueños; los nombres son claves candidatas.
SET client_encoding TO 'UTF8';
 
BEGIN;
 
-- R1 ESTADO | Autor: Luis
CREATE TABLE estado (
    id_estado      INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    nombre_estado  VARCHAR(50) NOT NULL UNIQUE   -- clave candidata: no hay dos estados con el mismo nombre
);
 
-- R2 MUNICIPIO (débil de ESTADO por PERTENECE_A) | Autor: Luis
CREATE TABLE municipio (
    id_estado         INTEGER     NOT NULL,
    id_municipio      INTEGER GENERATED BY DEFAULT AS IDENTITY,
    nombre_municipio  VARCHAR(80) NOT NULL,   -- clave candidata: se repite entre estados, no dentro de uno (RU4)
    PRIMARY KEY (id_estado, id_municipio),
    CONSTRAINT uq_municipio_nombre UNIQUE (id_estado, nombre_municipio),
    FOREIGN KEY (id_estado) REFERENCES estado (id_estado)
        ON UPDATE CASCADE ON DELETE CASCADE
);
 
-- R3 PARROQUIA (débil de MUNICIPIO por FORMA_PARTE_DE) | Autor: Luis
CREATE TABLE parroquia (
    id_estado         INTEGER     NOT NULL,
    id_municipio      INTEGER     NOT NULL,
    id_parroquia      INTEGER GENERATED BY DEFAULT AS IDENTITY,
    nombre_parroquia  VARCHAR(80) NOT NULL,   -- clave candidata: se repite entre municipios, no dentro de uno (RU4)
    PRIMARY KEY (id_estado, id_municipio, id_parroquia),
    CONSTRAINT uq_parroquia_nombre UNIQUE (id_estado, id_municipio, nombre_parroquia),
    FOREIGN KEY (id_estado, id_municipio) REFERENCES municipio (id_estado, id_municipio)
        ON UPDATE CASCADE ON DELETE CASCADE
);
 
-- R4 HITO (débil de PARROQUIA por UBICADO_EN) | Autor: Luis
CREATE TABLE hito (
    id_estado              INTEGER      NOT NULL,
    id_municipio           INTEGER      NOT NULL,
    id_parroquia           INTEGER      NOT NULL,
    id_hito                INTEGER GENERATED BY DEFAULT AS IDENTITY,
    nombre_hito            VARCHAR(120) NOT NULL,
    latitud_hito           NUMERIC(9,6) NOT NULL CHECK (latitud_hito BETWEEN -90 AND 90),     -- RD2
    longitud_hito          NUMERIC(9,6) NOT NULL CHECK (longitud_hito BETWEEN -180 AND 180),  -- RD2
    elevacion_hito         NUMERIC(8,2) NOT NULL,
    estado_operativo_hito  VARCHAR(30)  NOT NULL
        CHECK (estado_operativo_hito IN ('disponible', 'en restauración',
                                         'clausurado temporalmente', 'cerrado permanentemente')),  -- RD1
    es_libre_acceso        BOOLEAN      NOT NULL,
    hora_apertura_hito     TIME,
    horario_cierre_hito    TIME,
    PRIMARY KEY (id_estado, id_municipio, id_parroquia, id_hito),
    -- RU5: un hito no repite su nombre dentro de su parroquia (sí puede repetirse en otra)
    CONSTRAINT uq_ru5_nombre_hito UNIQUE (id_estado, id_municipio, id_parroquia, nombre_hito),
    FOREIGN KEY (id_estado, id_municipio, id_parroquia)
        REFERENCES parroquia (id_estado, id_municipio, id_parroquia)
        ON UPDATE CASCADE ON DELETE CASCADE,
    -- RH2 y RD12: libre acceso sin horario; si no es libre, horario con apertura < cierre
    CONSTRAINT ck_rh2_rd12_horario_hito CHECK (
        (es_libre_acceso AND hora_apertura_hito IS NULL AND horario_cierre_hito IS NULL)
        OR (NOT es_libre_acceso AND hora_apertura_hito IS NOT NULL
            AND horario_cierre_hito IS NOT NULL AND hora_apertura_hito < horario_cierre_hito)
    )
);
 
-- R5 HITO_CATEGORIA (atributo multivaluado categoria_hito) | Autor: Luis
CREATE TABLE hito_categoria (
    id_estado       INTEGER     NOT NULL,
    id_municipio    INTEGER     NOT NULL,
    id_parroquia    INTEGER     NOT NULL,
    id_hito         INTEGER     NOT NULL,
    categoria_hito  VARCHAR(60) NOT NULL,
    PRIMARY KEY (id_estado, id_municipio, id_parroquia, id_hito, categoria_hito),
    FOREIGN KEY (id_estado, id_municipio, id_parroquia, id_hito)
        REFERENCES hito (id_estado, id_municipio, id_parroquia, id_hito)
        ON UPDATE CASCADE ON DELETE CASCADE
);
 
-- R6 PUNTO_DE_ANCLAJE (ANCLA: cada punto pertenece a un hito) | Autor: Luis
CREATE TABLE punto_de_anclaje (
    id_recurso_tridimensional  VARCHAR(120) PRIMARY KEY,
    latitud            NUMERIC(9,6) NOT NULL CHECK (latitud BETWEEN -90 AND 90),      -- RD2
    longitud           NUMERIC(9,6) NOT NULL CHECK (longitud BETWEEN -180 AND 180),   -- RD2
    altitud            NUMERIC(8,2) NOT NULL,
    azimut             NUMERIC(5,2) NOT NULL CHECK (azimut >= 0 AND azimut < 360),    -- RD3
    inclinacion        NUMERIC(5,2) NOT NULL CHECK (inclinacion BETWEEN -90 AND 90),  -- RD3
    rotacion           NUMERIC(5,2) NOT NULL CHECK (rotacion >= 0 AND rotacion < 360), -- RD3
    radio_activacion   NUMERIC(8,2) NOT NULL CHECK (radio_activacion > 0),            -- RD3 (metros)
    escala             NUMERIC(8,3) NOT NULL CHECK (escala > 0),                      -- RD3
    id_estado          INTEGER      NOT NULL,
    id_municipio       INTEGER      NOT NULL,
    id_parroquia       INTEGER      NOT NULL,
    id_hito            INTEGER      NOT NULL,
    FOREIGN KEY (id_estado, id_municipio, id_parroquia, id_hito)
        REFERENCES hito (id_estado, id_municipio, id_parroquia, id_hito)
        ON UPDATE CASCADE ON DELETE CASCADE
);
 
-- R7 RUTA (débil de MUNICIPIO por ES_ORIGEN_DE) | Autor: Luis
CREATE TABLE ruta (
    id_estado             INTEGER      NOT NULL,
    id_municipio          INTEGER      NOT NULL,   -- municipio de origen (ES_ORIGEN_DE)
    id_ruta               INTEGER GENERATED BY DEFAULT AS IDENTITY,
    nombre_ruta           VARCHAR(120) NOT NULL,   -- clave candidata: puede repetirse entre municipios de origen (RU9)
    duracion_estimada     INTEGER      NOT NULL CHECK (duracion_estimada > 0),  -- RD4 (minutos)
    nivel_dificultad      VARCHAR(10)  NOT NULL CHECK (nivel_dificultad IN ('bajo', 'medio', 'alto')),  -- RD4
    mejor_horario_inicio  TIME         NOT NULL,
    PRIMARY KEY (id_estado, id_municipio, id_ruta),
    -- RU9: el nombre de una ruta es único dentro de su municipio de origen
    CONSTRAINT uq_ru9_nombre_ruta UNIQUE (id_estado, id_municipio, nombre_ruta),
    FOREIGN KEY (id_estado, id_municipio) REFERENCES municipio (id_estado, id_municipio)
        ON UPDATE CASCADE ON DELETE CASCADE
);
 
-- R8 RUTA_FIJA (especialización de RUTA) | Autor: Luis
CREATE TABLE ruta_fija (
    id_estado     INTEGER      NOT NULL,
    id_municipio  INTEGER      NOT NULL,
    id_ruta       INTEGER      NOT NULL,
    guia_curador  VARCHAR(100) NOT NULL,
    PRIMARY KEY (id_estado, id_municipio, id_ruta),
    FOREIGN KEY (id_estado, id_municipio, id_ruta)
        REFERENCES ruta (id_estado, id_municipio, id_ruta)
        ON UPDATE CASCADE ON DELETE CASCADE
);
 
-- R9 RUTA_DINAMICA (especialización de RUTA; CREA: la crea un visitante) | Autor: Luis
-- La FK a VISITANTE se agrega en 07_alter_luis.sql (VISITANTE se crea después).
CREATE TABLE ruta_dinamica (
    id_estado     INTEGER NOT NULL,
    id_municipio  INTEGER NOT NULL,
    id_ruta       INTEGER NOT NULL,
    id_visitante  INTEGER NOT NULL,
    PRIMARY KEY (id_estado, id_municipio, id_ruta),
    FOREIGN KEY (id_estado, id_municipio, id_ruta)
        REFERENCES ruta (id_estado, id_municipio, id_ruta)
        ON UPDATE CASCADE ON DELETE CASCADE
);
 
-- R10 RUTA_DINAMICA_PREFERENCIAS (multivaluado preferencias_de_transporte) | Autor: Luis
CREATE TABLE ruta_dinamica_preferencias (
    id_estado                   INTEGER     NOT NULL,
    id_municipio                INTEGER     NOT NULL,
    id_ruta                     INTEGER     NOT NULL,
    preferencias_de_transporte  VARCHAR(30) NOT NULL
        CHECK (preferencias_de_transporte IN ('a pie', 'bicicleta', 'transporte público', 'vehículo adaptado')),
    PRIMARY KEY (id_estado, id_municipio, id_ruta, preferencias_de_transporte),
    FOREIGN KEY (id_estado, id_municipio, id_ruta)
        REFERENCES ruta_dinamica (id_estado, id_municipio, id_ruta)
        ON UPDATE CASCADE ON DELETE CASCADE
);
 
-- R11 INCLUYE (RUTA - HITO, con orden_recorrido) | Autor: Luis
CREATE TABLE incluye (
    id_estado_ruta     INTEGER NOT NULL,
    id_municipio_ruta  INTEGER NOT NULL,
    id_ruta            INTEGER NOT NULL,
    id_estado_hito     INTEGER NOT NULL,
    id_municipio_hito  INTEGER NOT NULL,
    id_parroquia       INTEGER NOT NULL,
    id_hito            INTEGER NOT NULL,
    orden_recorrido    INTEGER NOT NULL CHECK (orden_recorrido >= 1),  -- RR2 (parte simple)
    PRIMARY KEY (id_estado_ruta, id_municipio_ruta, id_ruta,
                 id_estado_hito, id_municipio_hito, id_parroquia, id_hito),
    -- RR1: en una misma ruta no hay dos hitos con el mismo orden
    CONSTRAINT uq_rr1_orden_recorrido
        UNIQUE (id_estado_ruta, id_municipio_ruta, id_ruta, orden_recorrido),
    FOREIGN KEY (id_estado_ruta, id_municipio_ruta, id_ruta)
        REFERENCES ruta (id_estado, id_municipio, id_ruta)
        ON UPDATE CASCADE ON DELETE CASCADE,
    FOREIGN KEY (id_estado_hito, id_municipio_hito, id_parroquia, id_hito)
        REFERENCES hito (id_estado, id_municipio, id_parroquia, id_hito)
        ON UPDATE CASCADE ON DELETE CASCADE
);
 
-- R12 ENCABEZA (GUIA - RUTA) | Autor: Luis
-- La FK a GUIA se agrega en 07_alter_luis.sql.
CREATE TABLE encabeza (
    id_guia       INTEGER NOT NULL,
    id_estado     INTEGER NOT NULL,
    id_municipio  INTEGER NOT NULL,
    id_ruta       INTEGER NOT NULL,
    PRIMARY KEY (id_guia, id_estado, id_municipio, id_ruta),
    FOREIGN KEY (id_estado, id_municipio, id_ruta)
        REFERENCES ruta (id_estado, id_municipio, id_ruta)
        ON UPDATE CASCADE ON DELETE CASCADE
);
 
-- R13 COMPLETA (VISITANTE - RUTA, historial de recorridos) | Autor: Luis
-- La FK a VISITANTE se agrega en 07_alter_luis.sql.
CREATE TABLE completa (
    id_visitante       INTEGER   NOT NULL,
    id_estado          INTEGER   NOT NULL,
    id_municipio       INTEGER   NOT NULL,
    id_ruta            INTEGER   NOT NULL,
    fecha_hora_inicio  TIMESTAMP NOT NULL,
    fecha_hora_fin     TIMESTAMP,          -- NULL mientras el recorrido está en curso
    PRIMARY KEY (id_visitante, id_estado, id_municipio, id_ruta, fecha_hora_inicio),
    -- RR5 (versión corregida): si terminó, termina después de empezar
    CONSTRAINT ck_rr5_fin_posterior CHECK (fecha_hora_fin IS NULL OR fecha_hora_fin > fecha_hora_inicio),
    FOREIGN KEY (id_estado, id_municipio, id_ruta)
        REFERENCES ruta (id_estado, id_municipio, id_ruta)
        ON UPDATE CASCADE ON DELETE CASCADE
);
 
COMMIT;

-- ----------------------------------------------------------------------------
-- ARCHIVO: database/05_create_vias_paradas_experiencias.sql
-- ----------------------------------------------------------------------------
-- 05_create_vias_paradas_experiencias.sql | Autor: Lilian
-- Crea R14-R25. La FK de EXPERIENCIA_PROMOCIONAL hacia GUIA va en 08_alter_experiencias_fk.sql.
-- Ids por identidad (secuencia) y PK compuestas con los ids de los dueños; los nombres son claves candidatas.
SET client_encoding TO 'UTF8';
 
BEGIN;
 
-- R14 VIA (entidad fuerte, clave id_via)
CREATE TABLE via (
    id_via                  INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    nombre_via              VARCHAR(100) NOT NULL UNIQUE,   -- clave candidata
    tipo_de_infraestructura VARCHAR(20)  NOT NULL
        CHECK (tipo_de_infraestructura IN ('calle', 'avenida', 'bulevar', 'caminería', 'sendero', 'puente')),  -- RD5
    condiciones_de_terreno  VARCHAR(150) NOT NULL,
    tridimensionalidad      VARCHAR(100) NOT NULL,
    estado_transitabilidad  VARCHAR(20)  NOT NULL
        CHECK (estado_transitabilidad IN ('abierta', 'cierre parcial', 'cierre total'))  -- RD5b
);
 
-- R15 VIA_MODOS_DE_RECORRIDO (multivaluado modos_de_recorrido)
CREATE TABLE via_modos_de_recorrido (
    id_via              INTEGER     NOT NULL,
    modos_de_recorrido  VARCHAR(30) NOT NULL
        CHECK (modos_de_recorrido IN ('a pie', 'bicicleta', 'transporte público', 'vehículo adaptado')),  -- RD5
    PRIMARY KEY (id_via, modos_de_recorrido),
    FOREIGN KEY (id_via) REFERENCES via (id_via)
        ON UPDATE CASCADE ON DELETE CASCADE
);
 
-- R16 CONECTA (relación recursiva VIA - VIA, roles anterior / siguiente)
CREATE TABLE conecta (
    id_via_anterior   INTEGER NOT NULL,
    id_via_siguiente  INTEGER NOT NULL,
    PRIMARY KEY (id_via_anterior, id_via_siguiente),
    CONSTRAINT ck_rt1_vias_distintas CHECK (id_via_anterior <> id_via_siguiente),  -- RT1
    FOREIGN KEY (id_via_anterior)  REFERENCES via (id_via)
        ON UPDATE CASCADE ON DELETE CASCADE,
    FOREIGN KEY (id_via_siguiente) REFERENCES via (id_via)
        ON UPDATE CASCADE ON DELETE CASCADE
);
 
-- R17 COMPRENDE (RUTA - VIA)
CREATE TABLE comprende (
    id_estado     INTEGER NOT NULL,
    id_municipio  INTEGER NOT NULL,
    id_ruta       INTEGER NOT NULL,
    id_via        INTEGER NOT NULL,
    PRIMARY KEY (id_estado, id_municipio, id_ruta, id_via),
    FOREIGN KEY (id_estado, id_municipio, id_ruta)
        REFERENCES ruta (id_estado, id_municipio, id_ruta)
        ON UPDATE CASCADE ON DELETE CASCADE,
    FOREIGN KEY (id_via) REFERENCES via (id_via)
        ON UPDATE CASCADE ON DELETE CASCADE
);
 
-- R18 PARADA_TRASBORDO (fuerte; SE_SITUA_EN: FK obligatoria a PARROQUIA)
CREATE TABLE parada_trasbordo (
    codigo_oficial         VARCHAR(20)  PRIMARY KEY,
    nombre_parada          VARCHAR(120) NOT NULL,
    capac_maxima           INTEGER      NOT NULL CHECK (capac_maxima > 0),              -- RD6
    modalidad_transporte   VARCHAR(20)  NOT NULL
        CHECK (modalidad_transporte IN ('metro', 'autobús urbano', 'embarcadero', 'teleférico')),  -- RD6
    tarifa_basica          NUMERIC(12,2) NOT NULL CHECK (tarifa_basica >= 0),           -- RD6
    accesibilidad_parada   VARCHAR(50)  NOT NULL,
    latitud_parada         NUMERIC(9,6) NOT NULL CHECK (latitud_parada BETWEEN -90 AND 90),     -- RD2
    longitud_parada        NUMERIC(9,6) NOT NULL CHECK (longitud_parada BETWEEN -180 AND 180),  -- RD2
    elevacion_parada       NUMERIC(8,2) NOT NULL,
    hora_apertura_parada   TIME         NOT NULL,
    hora_cierre_parada     TIME         NOT NULL,
    estado_parada          VARCHAR(20)  NOT NULL
        CHECK (estado_parada IN ('activa', 'en mantenimiento', 'fuera de servicio')),  -- RD6
    frecuencia_paso_min    INTEGER      NOT NULL CHECK (frecuencia_paso_min > 0),       -- RD6
    tiene_estacionamiento  BOOLEAN      NOT NULL,
    id_estado              INTEGER      NOT NULL,
    id_municipio           INTEGER      NOT NULL,
    id_parroquia           INTEGER      NOT NULL,
    CONSTRAINT ck_rd12_horario_parada CHECK (hora_apertura_parada < hora_cierre_parada),  -- RD12
    FOREIGN KEY (id_estado, id_municipio, id_parroquia)
        REFERENCES parroquia (id_estado, id_municipio, id_parroquia)
        ON UPDATE CASCADE
);
 
-- R19 PARADA_INSTALACIONES (multivaluado instalaciones)
CREATE TABLE parada_instalaciones (
    codigo_oficial  VARCHAR(20) NOT NULL,
    instalaciones   VARCHAR(40) NOT NULL
        CHECK (instalaciones IN ('techo', 'iluminación', 'taquilla', 'vigilancia',
                                 'estacionamiento de transferencia', 'resguardo de bicicletas')),  -- RD6
    PRIMARY KEY (codigo_oficial, instalaciones),
    FOREIGN KEY (codigo_oficial) REFERENCES parada_trasbordo (codigo_oficial)
        ON UPDATE CASCADE ON DELETE CASCADE
);
 
-- R20 SE_UBICA_EN (PARADA_TRASBORDO - VIA)
CREATE TABLE se_ubica_en (
    codigo_oficial  VARCHAR(20) NOT NULL,
    id_via          INTEGER     NOT NULL,
    PRIMARY KEY (codigo_oficial, id_via),
    FOREIGN KEY (codigo_oficial) REFERENCES parada_trasbordo (codigo_oficial)
        ON UPDATE CASCADE ON DELETE CASCADE,
    FOREIGN KEY (id_via) REFERENCES via (id_via)
        ON UPDATE CASCADE ON DELETE CASCADE
);
 
-- R21 CERCANA_A (PARADA_TRASBORDO - HITO, con distancia)
CREATE TABLE cercana_a (
    codigo_oficial  VARCHAR(20)   NOT NULL,
    id_estado       INTEGER       NOT NULL,
    id_municipio    INTEGER       NOT NULL,
    id_parroquia    INTEGER       NOT NULL,
    id_hito         INTEGER       NOT NULL,
    distancia       NUMERIC(10,2) NOT NULL CHECK (distancia >= 0),  -- RD13 (metros)
    PRIMARY KEY (codigo_oficial, id_estado, id_municipio, id_parroquia, id_hito),
    FOREIGN KEY (codigo_oficial) REFERENCES parada_trasbordo (codigo_oficial)
        ON UPDATE CASCADE ON DELETE CASCADE,
    FOREIGN KEY (id_estado, id_municipio, id_parroquia, id_hito)
        REFERENCES hito (id_estado, id_municipio, id_parroquia, id_hito)
        ON UPDATE CASCADE ON DELETE CASCADE
);
 
-- R22 TRANSBORDA_EN (PARADA_TRASBORDO - RUTA, con orden_trasbordo)
CREATE TABLE transborda_en (
    codigo_oficial   VARCHAR(20) NOT NULL,
    id_estado        INTEGER     NOT NULL,
    id_municipio     INTEGER     NOT NULL,
    id_ruta          INTEGER     NOT NULL,
    orden_trasbordo  INTEGER     NOT NULL CHECK (orden_trasbordo >= 1),
    PRIMARY KEY (codigo_oficial, id_estado, id_municipio, id_ruta),
    -- RR4: en una ruta no hay dos paradas de transbordo con el mismo orden
    CONSTRAINT uq_rr4_orden_trasbordo UNIQUE (id_estado, id_municipio, id_ruta, orden_trasbordo),
    FOREIGN KEY (codigo_oficial) REFERENCES parada_trasbordo (codigo_oficial)
        ON UPDATE CASCADE ON DELETE CASCADE,
    FOREIGN KEY (id_estado, id_municipio, id_ruta)
        REFERENCES ruta (id_estado, id_municipio, id_ruta)
        ON UPDATE CASCADE ON DELETE CASCADE
);
 
-- R23 COMERCIO_ALIADO
CREATE TABLE comercio_aliado (
    rif_comercio_aliado            VARCHAR(12)  PRIMARY KEY,
    razon_social                   VARCHAR(150) NOT NULL UNIQUE,                    -- RU1
    categoria_comercio_aliado      VARCHAR(60)  NOT NULL,
    aforo                          INTEGER      NOT NULL CHECK (aforo > 0),         -- RD11
    nro_permiso_sanitario          VARCHAR(30)  NOT NULL,
    hora_apertura_comercio_aliado  TIME         NOT NULL,
    hora_cierre_comercio_aliado    TIME         NOT NULL,
    cuenta_bancaria                VARCHAR(20)  NOT NULL,
    CONSTRAINT ck_rd12_horario_comercio
        CHECK (hora_apertura_comercio_aliado < hora_cierre_comercio_aliado)         -- RD12
);
 
-- R24 EXPERIENCIA_PROMOCIONAL (ID sustituto)
-- PROMUEVE, DIRIGE y TRANSCURRE_EN son (1,1): FK obligatorias hacia comercio, guía y ruta.
-- La FK hacia GUIA se agrega en 08_alter_experiencias_fk.sql.
CREATE TABLE experiencia_promocional (
    id_exper_promo           INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    titulo_exper_promo       VARCHAR(150)  NOT NULL,
    fecha_activacion         DATE          NOT NULL,
    descripcion_exper_promo  VARCHAR(500)  NOT NULL,
    precio                   NUMERIC(12,2) NOT NULL CHECK (precio >= 0),                      -- RD7
    cupo_maximo              INTEGER       NOT NULL CHECK (cupo_maximo >= 1),                 -- RD7
    porcentaje_descuento     NUMERIC(5,2)  NOT NULL CHECK (porcentaje_descuento BETWEEN 0 AND 100),  -- RD7
    fecha_vencimiento        DATE          NOT NULL,
    codigo_promocional       VARCHAR(30)   UNIQUE,                                            -- RX2
    rif_comercio_aliado      VARCHAR(12)   NOT NULL,
    id_guia                  INTEGER       NOT NULL,
    id_estado                INTEGER       NOT NULL,
    id_municipio             INTEGER       NOT NULL,
    id_ruta                  INTEGER       NOT NULL,
    -- Clave candidata (subrayada en el ERE): título + fecha de activación
    CONSTRAINT uq_experiencia_titulo_fecha UNIQUE (titulo_exper_promo, fecha_activacion),
    CONSTRAINT ck_rx1_vencimiento CHECK (fecha_vencimiento > fecha_activacion),               -- RX1
    FOREIGN KEY (rif_comercio_aliado) REFERENCES comercio_aliado (rif_comercio_aliado)
        ON UPDATE CASCADE,
    FOREIGN KEY (id_estado, id_municipio, id_ruta)
        REFERENCES ruta (id_estado, id_municipio, id_ruta)
        ON UPDATE CASCADE
);
 
-- R25 ENGLOBA (HITO - EXPERIENCIA_PROMOCIONAL)
CREATE TABLE engloba (
    id_estado       INTEGER NOT NULL,
    id_municipio    INTEGER NOT NULL,
    id_parroquia    INTEGER NOT NULL,
    id_hito         INTEGER NOT NULL,
    id_exper_promo  INTEGER NOT NULL,
    PRIMARY KEY (id_estado, id_municipio, id_parroquia, id_hito, id_exper_promo),
    FOREIGN KEY (id_estado, id_municipio, id_parroquia, id_hito)
        REFERENCES hito (id_estado, id_municipio, id_parroquia, id_hito)
        ON UPDATE CASCADE ON DELETE CASCADE,
    FOREIGN KEY (id_exper_promo) REFERENCES experiencia_promocional (id_exper_promo)
        ON UPDATE CASCADE ON DELETE CASCADE
);
 
COMMIT;

-- ----------------------------------------------------------------------------
-- ARCHIVO: database/06_create_andres.sql
-- ----------------------------------------------------------------------------
-- 06_create_andres.sql | Autor: Andrés | Equipo 9 - RutasVenezuela (ERE V1.1)
-- Crea R26-R36 (actores, incidencias, evaluaciones y credenciales).
-- Ids por identidad (secuencia) y PK compuestas con los ids de los dueños; los nombres son claves candidatas.
SET client_encoding TO 'UTF8';
 
BEGIN;
 
-- R26 REPORTANTE (categoría ∪ de VISITANTE, GUIA e INSTITUCION; clave sustituta) | Autor: Andrés
CREATE TABLE reportante (
    id_reportante  INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY
);
 
-- R27 VISITANTE (ID sustituto) | Autor: Andrés
CREATE TABLE visitante (
    id_visitante            INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    tipo_doc_visitante      VARCHAR(10)  NOT NULL CHECK (tipo_doc_visitante IN ('cédula', 'pasaporte')),  -- RU6
    nro_doc_visitante       VARCHAR(20)  NOT NULL,
    nombres_visitante       VARCHAR(100) NOT NULL,
    apellidos_visitante     VARCHAR(100) NOT NULL,
    pais_de_origen          VARCHAR(60)  NOT NULL,
    idioma_nativo           VARCHAR(40)  NOT NULL,
    grupo_sanguineo         VARCHAR(3)   NOT NULL
        CHECK (grupo_sanguineo IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),  -- RD11
    accesibilidad_visitante VARCHAR(150) NOT NULL,
    telefono_visitante      VARCHAR(20)  NOT NULL,
    id_reportante           INTEGER      UNIQUE,   -- categoría REPORTANTE: opcional y exclusivo
    -- Clave candidata (subrayada en el ERE): tipo y número de documento (RU8)
    CONSTRAINT uq_visitante_documento UNIQUE (tipo_doc_visitante, nro_doc_visitante),
    -- RU7: una cédula solo contiene dígitos y su valor es mayor que cero
    CONSTRAINT ck_ru7_cedula CHECK (tipo_doc_visitante <> 'cédula'
                                    OR nro_doc_visitante ~ '^[0-9]*[1-9][0-9]*$'),
    FOREIGN KEY (id_reportante) REFERENCES reportante (id_reportante)
        ON UPDATE CASCADE ON DELETE SET NULL
);
 
-- R28 GUIA (ID sustituto id_guia) | Autor: Andrés
CREATE TABLE guia (
    id_guia              INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    nro_rtn              VARCHAR(20)   NOT NULL,
    licencia             VARCHAR(20)   NOT NULL,
    acreditacion         VARCHAR(100)  NOT NULL,
    zona                 VARCHAR(80)   NOT NULL,
    anos_de_trayectoria  INTEGER       NOT NULL CHECK (anos_de_trayectoria >= 0),  -- RD11
    tarifa_horaria       NUMERIC(10,2) NOT NULL CHECK (tarifa_horaria > 0),        -- RD11
    id_reportante        INTEGER       UNIQUE,
    -- Clave candidata (subrayada en el ERE): número de RTN + licencia
    CONSTRAINT uq_guia_rtn_licencia UNIQUE (nro_rtn, licencia),
    FOREIGN KEY (id_reportante) REFERENCES reportante (id_reportante)
        ON UPDATE CASCADE ON DELETE SET NULL
);
 
-- R29 GUIA_ESPECIALIDADES (multivaluado especialidades) | Autor: Andrés
CREATE TABLE guia_especialidades (
    id_guia         INTEGER     NOT NULL,
    especialidades  VARCHAR(80) NOT NULL,
    PRIMARY KEY (id_guia, especialidades),
    FOREIGN KEY (id_guia) REFERENCES guia (id_guia)
        ON UPDATE CASCADE ON DELETE CASCADE
);
 
-- R30 GUIA_IDIOMAS (multivaluado idiomas) | Autor: Andrés
CREATE TABLE guia_idiomas (
    id_guia  INTEGER     NOT NULL,
    idiomas  VARCHAR(40) NOT NULL,
    PRIMARY KEY (id_guia, idiomas),
    FOREIGN KEY (id_guia) REFERENCES guia (id_guia)
        ON UPDATE CASCADE ON DELETE CASCADE
);
 
-- R31 INSTITUCION | Autor: Andrés
CREATE TABLE institucion (
    rif_institucion         VARCHAR(12)  PRIMARY KEY,
    denominacion_oficial    VARCHAR(150) NOT NULL UNIQUE,                                       -- RU2
    nivel_de_competencia    VARCHAR(10)  NOT NULL
        CHECK (nivel_de_competencia IN ('nacional', 'estadal', 'municipal')),                   -- RD11
    funcionario_designado   VARCHAR(100) NOT NULL,
    decreto_de_adscripcion  VARCHAR(150) NOT NULL,
    id_reportante           INTEGER      UNIQUE,
    FOREIGN KEY (id_reportante) REFERENCES reportante (id_reportante)
        ON UPDATE CASCADE ON DELETE SET NULL
);
 
-- R32 PASA_POR (VISITANTE - HITO, con fecha_hora_paso) | Autor: Andrés
CREATE TABLE pasa_por (
    id_visitante     INTEGER   NOT NULL,
    id_estado        INTEGER   NOT NULL,
    id_municipio     INTEGER   NOT NULL,
    id_parroquia     INTEGER   NOT NULL,
    id_hito          INTEGER   NOT NULL,
    fecha_hora_paso  TIMESTAMP NOT NULL,
    PRIMARY KEY (id_visitante, id_estado, id_municipio, id_parroquia, id_hito, fecha_hora_paso),
    FOREIGN KEY (id_visitante) REFERENCES visitante (id_visitante)
        ON UPDATE CASCADE ON DELETE CASCADE,
    FOREIGN KEY (id_estado, id_municipio, id_parroquia, id_hito)
        REFERENCES hito (id_estado, id_municipio, id_parroquia, id_hito)
        ON UPDATE CASCADE ON DELETE CASCADE
);
 
-- R33 INCIDENCIA | Autor: Andrés
-- Afecta a un hito o a una vía (exclusivo): exactamente uno de id_hito y id_via no es NULL.
-- La FK compuesta al hito es opcional y usa MATCH FULL: sus cuatro columnas son NULL o ninguna lo es.
CREATE TABLE incidencia (
    nro_de_reporte             INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    fecha_deteccion            DATE          NOT NULL,
    hora_deteccion             TIME          NOT NULL,
    fecha_estimada_resolucion  DATE          NOT NULL,
    narrativa                  VARCHAR(1000) NOT NULL,
    estado_incidencia          VARCHAR(15)   NOT NULL
        CHECK (estado_incidencia IN ('preliminar', 'activo', 'vencido', 'resuelto', 'rechazado')),  -- RD8
    nivel_de_severidad         VARCHAR(10)   NOT NULL
        CHECK (nivel_de_severidad IN ('bajo', 'medio', 'crítico')),                                 -- RD8
    fecha_prorroga             DATE,
    justificacion_prorroga     VARCHAR(500),
    id_reportante              INTEGER       NOT NULL,
    id_estado                  INTEGER,
    id_municipio               INTEGER,
    id_parroquia               INTEGER,
    id_hito                    INTEGER,
    id_via                     INTEGER,
    rif_institucion_verifica   VARCHAR(12),
    fecha_de_verificacion      DATE,
    rif_institucion_cierra     VARCHAR(12),
    fecha_cierre               DATE,
    CONSTRAINT ck_ri3_resolucion   CHECK (fecha_estimada_resolucion >= fecha_deteccion),
    CONSTRAINT ck_ri3_verificacion CHECK (fecha_de_verificacion IS NULL
                                          OR fecha_de_verificacion >= fecha_deteccion),
    CONSTRAINT ck_ri3b_cierre      CHECK (fecha_cierre IS NULL OR
                                          (fecha_cierre >= fecha_deteccion AND
                                           (fecha_de_verificacion IS NULL
                                            OR fecha_cierre >= fecha_de_verificacion))),
    CONSTRAINT ck_ri5_resuelto     CHECK ((estado_incidencia = 'resuelto')
                                          = (rif_institucion_cierra IS NOT NULL)),
    CONSTRAINT ck_ri7_prorroga     CHECK ((fecha_prorroga IS NULL) = (justificacion_prorroga IS NULL)
                                          AND (fecha_prorroga IS NULL
                                               OR fecha_prorroga > fecha_estimada_resolucion)),
    CONSTRAINT ck_r3311_hito_o_via CHECK ((id_via IS NULL) <> (id_hito IS NULL)),
    CONSTRAINT ck_r3312_pares      CHECK ((rif_institucion_verifica IS NULL) = (fecha_de_verificacion IS NULL)
                                          AND (rif_institucion_cierra IS NULL) = (fecha_cierre IS NULL)),
    FOREIGN KEY (id_reportante) REFERENCES reportante (id_reportante)
        ON UPDATE CASCADE,
    FOREIGN KEY (id_estado, id_municipio, id_parroquia, id_hito)
        REFERENCES hito (id_estado, id_municipio, id_parroquia, id_hito) MATCH FULL
        ON UPDATE CASCADE,
    FOREIGN KEY (id_via) REFERENCES via (id_via)
        ON UPDATE CASCADE,
    FOREIGN KEY (rif_institucion_verifica) REFERENCES institucion (rif_institucion)
        ON UPDATE CASCADE,
    FOREIGN KEY (rif_institucion_cierra) REFERENCES institucion (rif_institucion)
        ON UPDATE CASCADE
);
 
-- R34 EVALUACION | Autor: Andrés
-- Se refiere exactamente a una ruta o a un hito (RV1); las FK compuestas opcionales usan MATCH FULL.
CREATE TABLE evaluacion (
    codigo_resena            VARCHAR(20)   PRIMARY KEY,
    calificacion             INTEGER       NOT NULL CHECK (calificacion BETWEEN 1 AND 5),         -- RD9
    seguridad_percibida      INTEGER       NOT NULL CHECK (seguridad_percibida BETWEEN 1 AND 5),  -- RD9
    fecha_emision            DATE          NOT NULL,
    opinion                  VARCHAR(1000) NOT NULL,
    marca_verificada_recorr  BOOLEAN       NOT NULL CHECK (marca_verificada_recorr),              -- RV3
    id_visitante             INTEGER       NOT NULL,
    id_estado_ruta           INTEGER,
    id_municipio_ruta        INTEGER,
    id_ruta                  INTEGER,
    id_estado_hito           INTEGER,
    id_municipio_hito        INTEGER,
    id_parroquia             INTEGER,
    id_hito                  INTEGER,
    CONSTRAINT ck_rv1_ruta_o_hito CHECK ((id_ruta IS NULL) <> (id_hito IS NULL)),                 -- RV1
    FOREIGN KEY (id_visitante) REFERENCES visitante (id_visitante)
        ON UPDATE CASCADE,
    FOREIGN KEY (id_estado_ruta, id_municipio_ruta, id_ruta)
        REFERENCES ruta (id_estado, id_municipio, id_ruta) MATCH FULL
        ON UPDATE CASCADE,
    FOREIGN KEY (id_estado_hito, id_municipio_hito, id_parroquia, id_hito)
        REFERENCES hito (id_estado, id_municipio, id_parroquia, id_hito) MATCH FULL
        ON UPDATE CASCADE
);
 
-- R35 CREDENCIAL_DE_ACCESO | Autor: Andrés
-- Un solo validador (guía o comercio, RC1); CANJEA_PROMO es opcional.
CREATE TABLE credencial_de_acceso (
    codigo_verificacion  VARCHAR(20)   PRIMARY KEY,
    fecha_hora_visita    TIMESTAMP     NOT NULL,
    estado_credencial    VARCHAR(10)   NOT NULL
        CHECK (estado_credencial IN ('emitido', 'canjeado', 'cancelado', 'vencido')),  -- RD10
    fecha_hora_canje     TIMESTAMP,
    monto_abonado        NUMERIC(12,2) NOT NULL CHECK (monto_abonado >= 0),            -- RD10
    nro_beneficiarios    INTEGER       NOT NULL CHECK (nro_beneficiarios >= 1),        -- RD10b
    id_visitante         INTEGER       NOT NULL,
    id_guia              INTEGER,
    rif_comercio_aliado  VARCHAR(12),
    id_exper_promo       INTEGER,
    CONSTRAINT ck_rc2_canje      CHECK ((estado_credencial = 'canjeado') = (fecha_hora_canje IS NOT NULL)),
    CONSTRAINT ck_rc1_validador  CHECK ((id_guia IS NULL) <> (rif_comercio_aliado IS NULL)),
    FOREIGN KEY (id_visitante) REFERENCES visitante (id_visitante)
        ON UPDATE CASCADE,
    FOREIGN KEY (id_guia) REFERENCES guia (id_guia)
        ON UPDATE CASCADE,
    FOREIGN KEY (rif_comercio_aliado) REFERENCES comercio_aliado (rif_comercio_aliado)
        ON UPDATE CASCADE,
    FOREIGN KEY (id_exper_promo) REFERENCES experiencia_promocional (id_exper_promo)
        ON UPDATE CASCADE
);
 
-- R36 ACCEDE_A (CREDENCIAL_DE_ACCESO - HITO) | Autor: Andrés
CREATE TABLE accede_a (
    codigo_verificacion  VARCHAR(20) NOT NULL,
    id_estado            INTEGER     NOT NULL,
    id_municipio         INTEGER     NOT NULL,
    id_parroquia         INTEGER     NOT NULL,
    id_hito              INTEGER     NOT NULL,
    PRIMARY KEY (codigo_verificacion, id_estado, id_municipio, id_parroquia, id_hito),
    FOREIGN KEY (codigo_verificacion) REFERENCES credencial_de_acceso (codigo_verificacion)
        ON UPDATE CASCADE ON DELETE CASCADE,
    FOREIGN KEY (id_estado, id_municipio, id_parroquia, id_hito)
        REFERENCES hito (id_estado, id_municipio, id_parroquia, id_hito)
        ON UPDATE CASCADE ON DELETE CASCADE
);
 
COMMIT;

-- ----------------------------------------------------------------------------
-- ARCHIVO: database/07_alter_rutas_fk.sql
-- ----------------------------------------------------------------------------
-- 07_alter_luis.sql | Autor: Luis | Equipo 9 - RutasVenezuela (ERE V1.1)
-- Agrega las FK de R9, R12 y R13 hacia VISITANTE y GUIA, que se crean después (06).
SET client_encoding TO 'UTF8';

BEGIN;

-- R9 RUTA_DINAMICA -> VISITANTE (CREA es (1,1): no se borra un visitante que creó rutas)
ALTER TABLE ruta_dinamica
    ADD CONSTRAINT fk_ruta_dinamica_visitante
    FOREIGN KEY (id_visitante) REFERENCES visitante (id_visitante)
    ON UPDATE CASCADE;

-- R12 ENCABEZA -> GUIA
ALTER TABLE encabeza
    ADD CONSTRAINT fk_encabeza_guia
    FOREIGN KEY (id_guia) REFERENCES guia (id_guia)
    ON UPDATE CASCADE ON DELETE CASCADE;

-- R13 COMPLETA -> VISITANTE
ALTER TABLE completa
    ADD CONSTRAINT fk_completa_visitante
    FOREIGN KEY (id_visitante) REFERENCES visitante (id_visitante)
    ON UPDATE CASCADE ON DELETE CASCADE;

COMMIT;

-- ----------------------------------------------------------------------------
-- ARCHIVO: database/08_alter_experiencias_fk.sql
-- ----------------------------------------------------------------------------
-- 08_alter_experiencias_fk.sql
-- Agrega la FK de R24 hacia GUIA
SET client_encoding TO 'UTF8';

BEGIN;

-- R24 EXPERIENCIA_PROMOCIONAL -> GUIA (no se borra un guía que dirige experiencias)
ALTER TABLE experiencia_promocional
    ADD CONSTRAINT fk_experiencia_guia
    FOREIGN KEY (id_guia) REFERENCES guia (id_guia)
    ON UPDATE CASCADE;

COMMIT;

-- ----------------------------------------------------------------------------
-- ARCHIVO: database/09_insert_andres_actores.sql
-- ----------------------------------------------------------------------------
-- 09_insert_andres_actores.sql | Autor: Andrés | Equipo 9 - RutasVenezuela (ERE V1.1)
-- Datos de prueba de R26-R31: reportantes, visitantes, guías e instituciones.
-- Los ids los genera la identidad; las FK se resuelven con JOIN por los nombres (claves candidatas).
-- Se ejecuta antes que los datos de rutas y experiencias, que dependen de estos actores.
SET client_encoding TO 'UTF8';
 
BEGIN;
 
-- R26 REPORTANTE (ids 1-6: dos visitantes, dos guías y dos instituciones)
INSERT INTO reportante (id_reportante) VALUES (1), (2), (3), (4), (5), (6);
 
-- R27 VISITANTE (los pares cédula/pasaporte con el mismo número ilustran RU8)
INSERT INTO visitante (tipo_doc_visitante, nro_doc_visitante, nombres_visitante, apellidos_visitante,
                       pais_de_origen, idioma_nativo, grupo_sanguineo, accesibilidad_visitante,
                       telefono_visitante, id_reportante) VALUES
    ('cédula',    '18456321', 'María Fernanda', 'Rodríguez Pérez', 'Venezuela',      'español', 'O+',  'ninguna',             '+58-412-5551234', 1),
    ('cédula',    '21789456', 'José Gregorio',  'Salazar Mora',    'Venezuela',      'español', 'A+',  'movilidad reducida',  '+58-414-5552345', 2),
    ('pasaporte', '12345678', 'Emma',           'Johnson',         'Reino Unido',    'inglés',  'B+',  'ninguna',             '+44-7700-900123', NULL),
    ('pasaporte', 'XK987654', 'Pierre',         'Dubois',          'Francia',        'francés', 'AB-', 'ninguna',             '+33-6-12345678',  NULL),
    ('cédula',    '24123987', 'Andrea',         'Colmenares Díaz', 'Venezuela',      'español', 'O-',  'discapacidad visual', '+58-424-5553456', NULL),
    ('cédula',    '12345678', 'Carlos',         'Mendoza Rojas',   'Venezuela',      'español', 'A-',  'ninguna',             '+58-416-5554567', NULL);
 
-- R28 GUIA
INSERT INTO guia (nro_rtn, licencia, acreditacion, zona, anos_de_trayectoria, tarifa_horaria, id_reportante) VALUES
    ('RTN-0012345', 'LIC-2019-0456', 'Guía Nacional de Turismo',            'Distrito Capital', 8,  15.00, 3),
    ('RTN-0023456', 'LIC-2018-0789', 'Baquiano certificado Sierra Nevada',  'Mérida',           12, 18.50, 6),
    ('RTN-0034567', 'LIC-2021-0123', 'Guía local de patrimonio colonial',   'Falcón',           5,  12.00, NULL),
    ('RTN-0045678', 'LIC-2020-0345', 'Guía de turismo gastronómico',        'Sucre',            6,  14.00, NULL);
 
-- R29 GUIA_ESPECIALIDADES
INSERT INTO guia_especialidades (id_guia, especialidades)
SELECT g.id_guia, v.especialidades
FROM (VALUES
    ('RTN-0012345', 'LIC-2019-0456', 'historia colonial'),
    ('RTN-0012345', 'LIC-2019-0456', 'patrimonio urbano'),
    ('RTN-0023456', 'LIC-2018-0789', 'montañismo'),
    ('RTN-0023456', 'LIC-2018-0789', 'flora andina'),
    ('RTN-0034567', 'LIC-2021-0123', 'arquitectura colonial'),
    ('RTN-0045678', 'LIC-2020-0345', 'gastronomía'),
    ('RTN-0045678', 'LIC-2020-0345', 'cacao')
) AS v (nro_rtn, licencia, especialidades)
JOIN guia g ON g.nro_rtn = v.nro_rtn AND g.licencia = v.licencia;
 
-- R30 GUIA_IDIOMAS
INSERT INTO guia_idiomas (id_guia, idiomas)
SELECT g.id_guia, v.idiomas
FROM (VALUES
    ('RTN-0012345', 'LIC-2019-0456', 'español'),
    ('RTN-0012345', 'LIC-2019-0456', 'inglés'),
    ('RTN-0023456', 'LIC-2018-0789', 'español'),
    ('RTN-0023456', 'LIC-2018-0789', 'inglés'),
    ('RTN-0023456', 'LIC-2018-0789', 'francés'),
    ('RTN-0034567', 'LIC-2021-0123', 'español'),
    ('RTN-0045678', 'LIC-2020-0345', 'español'),
    ('RTN-0045678', 'LIC-2020-0345', 'inglés')
) AS v (nro_rtn, licencia, idiomas)
JOIN guia g ON g.nro_rtn = v.nro_rtn AND g.licencia = v.licencia;
 
-- R31 INSTITUCION
INSERT INTO institucion (rif_institucion, denominacion_oficial, nivel_de_competencia,
                         funcionario_designado, decreto_de_adscripcion, id_reportante) VALUES
    ('G-20000001-0', 'Instituto Nacional de Turismo',                     'nacional',  'Ing. Rafael Peña',   'Decreto N.º 1.234, Gaceta Oficial 40.100', 4),
    ('G-20000002-5', 'Instituto del Patrimonio Cultural',                 'nacional',  'Lic. Marta Quintero', 'Decreto N.º 2.345, Gaceta Oficial 40.215', 5),
    ('G-20000003-9', 'Dirección de Turismo de la Alcaldía de Mérida',     'municipal', 'Arq. Luis Contreras', 'Ordenanza Municipal N.º 87',               NULL);
 
-- Sincroniza la secuencia de identidad con los ids insertados a mano
SELECT setval(pg_get_serial_sequence('reportante', 'id_reportante'),
              (SELECT MAX(id_reportante) FROM reportante));
 
COMMIT;

-- ----------------------------------------------------------------------------
-- ARCHIVO: database/10_insert_territorio_hitos_rutas.sql
-- ----------------------------------------------------------------------------
-- 10_insert_luis.sql | Autor: Luis | Equipo 9 - RutasVenezuela (ERE V1.1)
-- Datos de prueba de R1-R13: territorio, hitos, anclajes y rutas (coordenadas aproximadas).
-- Los ids los genera la identidad; las FK se resuelven con JOIN por los nombres (claves candidatas).
SET client_encoding TO 'UTF8';
 
BEGIN;
 
-- R1 ESTADO
INSERT INTO estado (nombre_estado) VALUES
    ('Distrito Capital'), ('Miranda'), ('Mérida'), ('Zulia'), ('Falcón'), ('Sucre');
 
-- R2 MUNICIPIO (Libertador y Sucre se repiten en estados distintos: RU4)
INSERT INTO municipio (id_estado, nombre_municipio)
SELECT e.id_estado, v.nombre_municipio
FROM (VALUES
    ('Distrito Capital', 'Libertador'),
    ('Miranda',          'Sucre'),
    ('Miranda',          'Baruta'),
    ('Mérida',           'Libertador'),
    ('Zulia',            'Maracaibo'),
    ('Zulia',            'Sucre'),
    ('Falcón',           'Miranda'),
    ('Sucre',            'Sucre')
) AS v (nombre_estado, nombre_municipio)
JOIN estado e ON e.nombre_estado = v.nombre_estado;
 
-- R3 PARROQUIA (Altagracia se repite en municipios distintos: RU4)
INSERT INTO parroquia (id_estado, id_municipio, nombre_parroquia)
SELECT m.id_estado, m.id_municipio, v.nombre_parroquia
FROM (VALUES
    ('Distrito Capital', 'Libertador', 'Catedral'),
    ('Distrito Capital', 'Libertador', 'San José'),
    ('Distrito Capital', 'Libertador', 'Altagracia'),
    ('Miranda',          'Sucre',      'Petare'),
    ('Miranda',          'Baruta',     'Baruta'),
    ('Mérida',           'Libertador', 'Sagrario'),
    ('Mérida',           'Libertador', 'Milla'),
    ('Mérida',           'Libertador', 'Los Nevados'),
    ('Zulia',            'Maracaibo',  'Chiquinquirá'),
    ('Zulia',            'Sucre',      'Bobures'),
    ('Falcón',           'Miranda',    'Santa Ana'),
    ('Falcón',           'Miranda',    'San Antonio'),
    ('Sucre',            'Sucre',      'Santa Inés'),
    ('Sucre',            'Sucre',      'Altagracia')
) AS v (nombre_estado, nombre_municipio, nombre_parroquia)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio;
 
-- R4 HITO (la Plaza Bolívar y la Estatua Ecuestre comparten coordenada: RU3)
INSERT INTO hito (id_estado, id_municipio, id_parroquia, nombre_hito,
                  latitud_hito, longitud_hito, elevacion_hito, estado_operativo_hito,
                  es_libre_acceso, hora_apertura_hito, horario_cierre_hito)
SELECT p.id_estado, p.id_municipio, p.id_parroquia, v.nombre_hito,
       v.latitud_hito, v.longitud_hito, v.elevacion_hito, v.estado_operativo_hito,
       v.es_libre_acceso, v.hora_apertura_hito::TIME, v.horario_cierre_hito::TIME
FROM (VALUES
    ('Distrito Capital', 'Libertador', 'Catedral',     'Plaza Bolívar de Caracas',                   10.506098, -66.914601, 910.00,  'disponible',               TRUE,  NULL,    NULL),
    ('Distrito Capital', 'Libertador', 'Catedral',     'Estatua Ecuestre de Simón Bolívar',          10.506098, -66.914601, 910.00,  'disponible',               TRUE,  NULL,    NULL),
    ('Distrito Capital', 'Libertador', 'Catedral',     'Catedral de Caracas',                        10.506300, -66.914300, 910.00,  'disponible',               FALSE, '08:00', '17:00'),
    ('Distrito Capital', 'Libertador', 'Catedral',     'Capitolio Nacional',                         10.506700, -66.913400, 905.00,  'en restauración',          FALSE, '09:00', '16:00'),
    ('Distrito Capital', 'Libertador', 'San José',     'Panteón Nacional',                           10.512800, -66.916700, 925.00,  'disponible',               FALSE, '09:00', '16:00'),
    ('Mérida',           'Libertador', 'Sagrario',     'Plaza Bolívar de Mérida',                    8.589800,  -71.156100, 1640.00, 'disponible',               TRUE,  NULL,    NULL),
    ('Mérida',           'Libertador', 'Sagrario',     'Catedral de Mérida',                         8.589900,  -71.155900, 1640.00, 'disponible',               FALSE, '07:00', '18:00'),
    ('Mérida',           'Libertador', 'Los Nevados',  'Pico Espejo',                                8.533900,  -71.050000, 4765.00, 'clausurado temporalmente', FALSE, '08:00', '14:00'),
    ('Zulia',            'Maracaibo',  'Chiquinquirá', 'Basílica de Nuestra Señora de Chiquinquirá', 10.666600, -71.612400, 6.00,    'disponible',               FALSE, '06:30', '19:00'),
    ('Zulia',            'Sucre',      'Bobures',      'Plaza Bolívar de Bobures',                   9.238100,  -71.113100, 8.00,    'disponible',               TRUE,  NULL,    NULL),
    ('Falcón',           'Miranda',    'Santa Ana',    'Casa de las Ventanas de Hierro',             11.404700, -69.673600, 15.00,   'disponible',               FALSE, '09:00', '17:00'),
    ('Falcón',           'Miranda',    'San Antonio',  'Médanos de Coro',                            11.466700, -69.683300, 10.00,   'disponible',               TRUE,  NULL,    NULL),
    ('Sucre',            'Sucre',      'Santa Inés',   'Castillo de San Antonio de la Eminencia',    10.455800, -64.168700, 60.00,   'disponible',               FALSE, '08:00', '16:00'),
    ('Miranda',          'Sucre',      'Petare',       'Casco Histórico de Petare',                  10.478100, -66.815600, 850.00,  'disponible',               TRUE,  NULL,    NULL),
    ('Miranda',          'Baruta',     'Baruta',       'Plaza Bolívar de Baruta',                    10.435800, -66.878700, 900.00,  'disponible',               TRUE,  NULL,    NULL)
) AS v (nombre_estado, nombre_municipio, nombre_parroquia, nombre_hito,
            latitud_hito, longitud_hito, elevacion_hito, estado_operativo_hito,
            es_libre_acceso, hora_apertura_hito, horario_cierre_hito)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN parroquia p ON (p.id_estado, p.id_municipio) = (m.id_estado, m.id_municipio)
     AND p.nombre_parroquia = v.nombre_parroquia;
 
-- R5 HITO_CATEGORIA (todo hito tiene al menos una categoría: RH1)
INSERT INTO hito_categoria (id_estado, id_municipio, id_parroquia, id_hito, categoria_hito)
SELECT h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito, v.categoria_hito
FROM (VALUES
    ('Distrito Capital', 'Libertador', 'Catedral',     'Plaza Bolívar de Caracas',                   'plaza'),
    ('Distrito Capital', 'Libertador', 'Catedral',     'Plaza Bolívar de Caracas',                   'monumento histórico'),
    ('Distrito Capital', 'Libertador', 'Catedral',     'Estatua Ecuestre de Simón Bolívar',          'monumento histórico'),
    ('Distrito Capital', 'Libertador', 'Catedral',     'Estatua Ecuestre de Simón Bolívar',          'obra de arte urbano'),
    ('Distrito Capital', 'Libertador', 'Catedral',     'Catedral de Caracas',                        'edificio religioso'),
    ('Distrito Capital', 'Libertador', 'Catedral',     'Catedral de Caracas',                        'patrimonio colonial'),
    ('Distrito Capital', 'Libertador', 'Catedral',     'Capitolio Nacional',                         'edificio institucional'),
    ('Distrito Capital', 'Libertador', 'San José',     'Panteón Nacional',                           'monumento histórico'),
    ('Mérida',           'Libertador', 'Sagrario',     'Plaza Bolívar de Mérida',                    'plaza'),
    ('Mérida',           'Libertador', 'Sagrario',     'Catedral de Mérida',                         'edificio religioso'),
    ('Mérida',           'Libertador', 'Los Nevados',  'Pico Espejo',                                'sitio natural'),
    ('Zulia',            'Maracaibo',  'Chiquinquirá', 'Basílica de Nuestra Señora de Chiquinquirá', 'edificio religioso'),
    ('Zulia',            'Sucre',      'Bobures',      'Plaza Bolívar de Bobures',                   'plaza'),
    ('Falcón',           'Miranda',    'Santa Ana',    'Casa de las Ventanas de Hierro',             'museo'),
    ('Falcón',           'Miranda',    'Santa Ana',    'Casa de las Ventanas de Hierro',             'patrimonio colonial'),
    ('Falcón',           'Miranda',    'San Antonio',  'Médanos de Coro',                            'sitio natural'),
    ('Sucre',            'Sucre',      'Santa Inés',   'Castillo de San Antonio de la Eminencia',    'monumento histórico'),
    ('Sucre',            'Sucre',      'Santa Inés',   'Castillo de San Antonio de la Eminencia',    'patrimonio colonial'),
    ('Miranda',          'Sucre',      'Petare',       'Casco Histórico de Petare',                  'casco histórico'),
    ('Miranda',          'Baruta',     'Baruta',       'Plaza Bolívar de Baruta',                    'plaza')
) AS v (nombre_estado, nombre_municipio, nombre_parroquia, nombre_hito, categoria_hito)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN parroquia p ON (p.id_estado, p.id_municipio) = (m.id_estado, m.id_municipio)
     AND p.nombre_parroquia = v.nombre_parroquia
JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia) = (p.id_estado, p.id_municipio, p.id_parroquia)
     AND h.nombre_hito = v.nombre_hito;
 
-- R6 PUNTO_DE_ANCLAJE
INSERT INTO punto_de_anclaje (id_recurso_tridimensional, latitud, longitud, altitud,
                              azimut, inclinacion, rotacion, radio_activacion,
                              escala, id_estado, id_municipio, id_parroquia,
                              id_hito)
SELECT v.id_recurso_tridimensional, v.latitud, v.longitud, v.altitud,
       v.azimut, v.inclinacion, v.rotacion, v.radio_activacion,
       v.escala, h.id_estado, h.id_municipio, h.id_parroquia,
       h.id_hito
FROM (VALUES
    ('MODELO3D-BOLIVAR-ECUESTRE-001',    10.506098, -66.914601, 2.00, 90.00,  0.00,  0.00,  25.00, 1.000, 'Distrito Capital', 'Libertador', 'Catedral',   'Estatua Ecuestre de Simón Bolívar'),
    ('RECONSTRUCCION-CATEDRAL-CCS-1800', 10.506300, -66.914300, 1.50, 180.00, 10.00, 0.00,  30.00, 1.500, 'Distrito Capital', 'Libertador', 'Catedral',   'Catedral de Caracas'),
    ('MODELO3D-CASTILLO-SAN-ANTONIO',    10.455800, -64.168700, 1.50, 270.00, -5.00, 0.00,  40.00, 2.000, 'Sucre',            'Sucre',      'Santa Inés', 'Castillo de San Antonio de la Eminencia'),
    ('RECONSTRUCCION-VENTANAS-HIERRO',   11.404700, -69.673600, 1.80, 45.00,  0.00,  15.00, 20.00, 1.000, 'Falcón',           'Miranda',    'Santa Ana',  'Casa de las Ventanas de Hierro')
) AS v (id_recurso_tridimensional, latitud, longitud, altitud,
            azimut, inclinacion, rotacion, radio_activacion,
            escala, nombre_estado, nombre_municipio, nombre_parroquia,
            nombre_hito)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN parroquia p ON (p.id_estado, p.id_municipio) = (m.id_estado, m.id_municipio)
     AND p.nombre_parroquia = v.nombre_parroquia
JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia) = (p.id_estado, p.id_municipio, p.id_parroquia)
     AND h.nombre_hito = v.nombre_hito;
 
-- R7 RUTA (dos rutas llamadas Ruta del Cacao en municipios distintos: RU9)
INSERT INTO ruta (id_estado, id_municipio, nombre_ruta, duracion_estimada,
                  nivel_dificultad, mejor_horario_inicio)
SELECT m.id_estado, m.id_municipio, v.nombre_ruta, v.duracion_estimada,
       v.nivel_dificultad, v.mejor_horario_inicio::TIME
FROM (VALUES
    ('Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas', 180, 'bajo',  '09:00'),
    ('Mérida',           'Libertador', 'Ruta Andina de Mérida',     360, 'alto',  '07:30'),
    ('Falcón',           'Miranda',    'Ruta Colonial de Coro',     240, 'medio', '08:30'),
    ('Sucre',            'Sucre',      'Ruta del Cacao',            300, 'medio', '08:00'),
    ('Zulia',            'Sucre',      'Ruta del Cacao',            270, 'medio', '08:00'),
    ('Distrito Capital', 'Libertador', 'Mi Caracas Patrimonial',    150, 'bajo',  '10:00')
) AS v (nombre_estado, nombre_municipio, nombre_ruta, duracion_estimada,
            nivel_dificultad, mejor_horario_inicio)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio;
 
-- R8 RUTA_FIJA
INSERT INTO ruta_fija (id_estado, id_municipio, id_ruta, guia_curador)
SELECT r.id_estado, r.id_municipio, r.id_ruta, v.guia_curador
FROM (VALUES
    ('Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas', 'Instituto del Patrimonio Cultural'),
    ('Mérida',           'Libertador', 'Ruta Andina de Mérida',     'Club Andino de Mérida'),
    ('Falcón',           'Miranda',    'Ruta Colonial de Coro',     'Fundación Patrimonio Coriano'),
    ('Sucre',            'Sucre',      'Ruta del Cacao',            'Asociación de Cacaoteros de Sucre')
) AS v (nombre_estado, nombre_municipio, nombre_ruta, guia_curador)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN ruta r ON (r.id_estado, r.id_municipio) = (m.id_estado, m.id_municipio)
     AND r.nombre_ruta = v.nombre_ruta;
 
-- R9 RUTA_DINAMICA (creadas por visitantes)
INSERT INTO ruta_dinamica (id_estado, id_municipio, id_ruta, id_visitante)
SELECT r.id_estado, r.id_municipio, r.id_ruta, vt.id_visitante
FROM (VALUES
    ('Zulia',            'Sucre',      'Ruta del Cacao',         'cédula', '24123987'),
    ('Distrito Capital', 'Libertador', 'Mi Caracas Patrimonial', 'cédula', '18456321')
) AS v (nombre_estado, nombre_municipio, nombre_ruta, tipo_doc_visitante,
            nro_doc_visitante)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN ruta r ON (r.id_estado, r.id_municipio) = (m.id_estado, m.id_municipio)
     AND r.nombre_ruta = v.nombre_ruta
JOIN visitante vt ON vt.tipo_doc_visitante = v.tipo_doc_visitante
     AND vt.nro_doc_visitante = v.nro_doc_visitante;
 
-- R10 RUTA_DINAMICA_PREFERENCIAS
INSERT INTO ruta_dinamica_preferencias (id_estado, id_municipio, id_ruta, preferencias_de_transporte)
SELECT r.id_estado, r.id_municipio, r.id_ruta, v.preferencias_de_transporte
FROM (VALUES
    ('Zulia',            'Sucre',      'Ruta del Cacao',         'a pie'),
    ('Zulia',            'Sucre',      'Ruta del Cacao',         'transporte público'),
    ('Distrito Capital', 'Libertador', 'Mi Caracas Patrimonial', 'a pie'),
    ('Distrito Capital', 'Libertador', 'Mi Caracas Patrimonial', 'bicicleta')
) AS v (nombre_estado, nombre_municipio, nombre_ruta, preferencias_de_transporte)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN ruta r ON (r.id_estado, r.id_municipio) = (m.id_estado, m.id_municipio)
     AND r.nombre_ruta = v.nombre_ruta;
 
-- R11 INCLUYE (el hito de orden 1 está en el municipio de la ruta: RR3)
INSERT INTO incluye (id_estado_ruta, id_municipio_ruta, id_ruta, id_estado_hito,
                     id_municipio_hito, id_parroquia, id_hito, orden_recorrido)
SELECT rr.id_estado, rr.id_municipio, rr.id_ruta, hh.id_estado,
       hh.id_municipio, hh.id_parroquia, hh.id_hito, v.orden_recorrido
FROM (VALUES
    ('Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas', 'Distrito Capital', 'Libertador', 'Catedral',    'Plaza Bolívar de Caracas',                1),
    ('Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas', 'Distrito Capital', 'Libertador', 'Catedral',    'Catedral de Caracas',                     2),
    ('Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas', 'Distrito Capital', 'Libertador', 'Catedral',    'Capitolio Nacional',                      3),
    ('Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas', 'Distrito Capital', 'Libertador', 'San José',    'Panteón Nacional',                        4),
    ('Mérida',           'Libertador', 'Ruta Andina de Mérida',     'Mérida',           'Libertador', 'Sagrario',    'Plaza Bolívar de Mérida',                 1),
    ('Mérida',           'Libertador', 'Ruta Andina de Mérida',     'Mérida',           'Libertador', 'Sagrario',    'Catedral de Mérida',                      2),
    ('Mérida',           'Libertador', 'Ruta Andina de Mérida',     'Mérida',           'Libertador', 'Los Nevados', 'Pico Espejo',                             3),
    ('Falcón',           'Miranda',    'Ruta Colonial de Coro',     'Falcón',           'Miranda',    'Santa Ana',   'Casa de las Ventanas de Hierro',          1),
    ('Falcón',           'Miranda',    'Ruta Colonial de Coro',     'Falcón',           'Miranda',    'San Antonio', 'Médanos de Coro',                         2),
    ('Sucre',            'Sucre',      'Ruta del Cacao',            'Sucre',            'Sucre',      'Santa Inés',  'Castillo de San Antonio de la Eminencia', 1),
    ('Zulia',            'Sucre',      'Ruta del Cacao',            'Zulia',            'Sucre',      'Bobures',     'Plaza Bolívar de Bobures',                1),
    ('Distrito Capital', 'Libertador', 'Mi Caracas Patrimonial',    'Distrito Capital', 'Libertador', 'Catedral',    'Estatua Ecuestre de Simón Bolívar',       1),
    ('Distrito Capital', 'Libertador', 'Mi Caracas Patrimonial',    'Distrito Capital', 'Libertador', 'San José',    'Panteón Nacional',                        2),
    ('Distrito Capital', 'Libertador', 'Mi Caracas Patrimonial',    'Distrito Capital', 'Libertador', 'Catedral',    'Catedral de Caracas',                     3)
) AS v (nombre_estado_ruta, nombre_municipio_ruta, nombre_ruta, nombre_estado_hito,
            nombre_municipio_hito, nombre_parroquia, nombre_hito, orden_recorrido)
JOIN estado er ON er.nombre_estado = v.nombre_estado_ruta
JOIN municipio mr ON mr.id_estado = er.id_estado AND mr.nombre_municipio = v.nombre_municipio_ruta
JOIN ruta rr ON (rr.id_estado, rr.id_municipio) = (mr.id_estado, mr.id_municipio)
     AND rr.nombre_ruta = v.nombre_ruta
JOIN estado eh ON eh.nombre_estado = v.nombre_estado_hito
JOIN municipio mh ON mh.id_estado = eh.id_estado AND mh.nombre_municipio = v.nombre_municipio_hito
JOIN parroquia ph ON (ph.id_estado, ph.id_municipio) = (mh.id_estado, mh.id_municipio)
     AND ph.nombre_parroquia = v.nombre_parroquia
JOIN hito hh ON (hh.id_estado, hh.id_municipio, hh.id_parroquia) = (ph.id_estado, ph.id_municipio, ph.id_parroquia)
     AND hh.nombre_hito = v.nombre_hito;
 
-- R12 ENCABEZA (guía - ruta)
INSERT INTO encabeza (id_guia, id_estado, id_municipio, id_ruta)
SELECT g.id_guia, r.id_estado, r.id_municipio, r.id_ruta
FROM (VALUES
    ('RTN-0012345', 'LIC-2019-0456', 'Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas'),
    ('RTN-0012345', 'LIC-2019-0456', 'Distrito Capital', 'Libertador', 'Mi Caracas Patrimonial'),
    ('RTN-0023456', 'LIC-2018-0789', 'Mérida',           'Libertador', 'Ruta Andina de Mérida'),
    ('RTN-0034567', 'LIC-2021-0123', 'Falcón',           'Miranda',    'Ruta Colonial de Coro'),
    ('RTN-0045678', 'LIC-2020-0345', 'Sucre',            'Sucre',      'Ruta del Cacao')
) AS v (nro_rtn, licencia, nombre_estado, nombre_municipio, nombre_ruta)
JOIN guia g ON g.nro_rtn = v.nro_rtn AND g.licencia = v.licencia
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN ruta r ON (r.id_estado, r.id_municipio) = (m.id_estado, m.id_municipio)
     AND r.nombre_ruta = v.nombre_ruta;
 
-- R13 COMPLETA (el último recorrido sigue en curso: fecha_hora_fin NULL)
INSERT INTO completa (id_visitante, id_estado, id_municipio, id_ruta, fecha_hora_inicio, fecha_hora_fin)
SELECT vt.id_visitante, r.id_estado, r.id_municipio, r.id_ruta,
       v.fecha_hora_inicio::TIMESTAMP, v.fecha_hora_fin::TIMESTAMP
FROM (VALUES
    ('cédula',    '18456321', 'Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas', '2026-10-12 09:00', '2026-10-12 12:30'),
    ('pasaporte', '12345678', 'Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas', '2026-10-20 09:30', '2026-10-20 12:45'),
    ('cédula',    '12345678', 'Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas', '2026-11-10 09:00', '2026-11-10 12:00'),
    ('cédula',    '21789456', 'Mérida',           'Libertador', 'Ruta Andina de Mérida',     '2026-11-02 07:30', '2026-11-02 15:00'),
    ('pasaporte', 'XK987654', 'Falcón',           'Miranda',    'Ruta Colonial de Coro',     '2026-11-08 08:30', '2026-11-08 12:00'),
    ('cédula',    '24123987', 'Distrito Capital', 'Libertador', 'Mi Caracas Patrimonial',    '2026-11-15 10:00', NULL)
) AS v (tipo_doc_visitante, nro_doc_visitante, nombre_estado, nombre_municipio,
            nombre_ruta, fecha_hora_inicio, fecha_hora_fin)
JOIN visitante vt ON vt.tipo_doc_visitante = v.tipo_doc_visitante
     AND vt.nro_doc_visitante = v.nro_doc_visitante
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN ruta r ON (r.id_estado, r.id_municipio) = (m.id_estado, m.id_municipio)
     AND r.nombre_ruta = v.nombre_ruta;
 
COMMIT;

-- ----------------------------------------------------------------------------
-- ARCHIVO: database/11_insert_vias_paradas_experiencias.sql
-- ----------------------------------------------------------------------------
-- 11_insert_vias_paradas_experiencias.sql | Autor: Lilian
-- Datos de prueba de vías, paradas, comercios y experiencias promocionales.
-- Los ids los genera la identidad; las FK se resuelven con JOIN por los nombres (claves candidatas).
SET client_encoding TO 'UTF8';
 
BEGIN;
 
-- R14 VIA
INSERT INTO via (nombre_via, tipo_de_infraestructura, condiciones_de_terreno,
                 tridimensionalidad, estado_transitabilidad) VALUES
    ('Avenida Urdaneta (Caracas)',                  'avenida',   'asfalto, pendiente leve',          'plano',                 'abierta'),
    ('Avenida Universidad (Caracas)',               'avenida',   'asfalto',                          'plano',                 'cierre parcial'),
    ('Bulevar de Sabana Grande (Caracas)',          'bulevar',   'adoquín',                          'plano',                 'abierta'),
    ('Avenida 4 Bolívar (Mérida)',                  'avenida',   'asfalto, pendiente moderada',      'desnivel',              'abierta'),
    ('Sendero Los Nevados',                         'sendero',   'tierra y roca, pendiente fuerte',  'desnivel pronunciado',  'cierre parcial'),
    ('Calle Zea (Coro)',                            'calle',     'adoquín',                          'plano',                 'abierta'),
    ('Camino a los Médanos (Coro)',                 'caminería', 'arena compacta',                   'plano',                 'abierta'),
    ('Camino al Castillo San Antonio (Cumaná)',     'caminería', 'piedra y escalinatas',             'escalinatas',           'abierta'),
    ('Calle Carabobo (Maracaibo)',                  'calle',     'asfalto',                          'plano',                 'cierre total'),
    ('Calle Real de Petare',                        'calle',     'adoquín y asfalto, pendiente fuerte', 'desnivel',            'abierta');
 
-- R15 VIA_MODOS_DE_RECORRIDO (toda vía permite al menos un modo: RD5)
INSERT INTO via_modos_de_recorrido (id_via, modos_de_recorrido)
SELECT vi.id_via, v.modos_de_recorrido
FROM (VALUES
    ('Avenida Urdaneta (Caracas)',              'a pie'),
    ('Avenida Urdaneta (Caracas)',              'bicicleta'),
    ('Avenida Urdaneta (Caracas)',              'transporte público'),
    ('Avenida Urdaneta (Caracas)',              'vehículo adaptado'),
    ('Avenida Universidad (Caracas)',           'a pie'),
    ('Avenida Universidad (Caracas)',           'transporte público'),
    ('Bulevar de Sabana Grande (Caracas)',      'a pie'),
    ('Bulevar de Sabana Grande (Caracas)',      'bicicleta'),
    ('Bulevar de Sabana Grande (Caracas)',      'vehículo adaptado'),
    ('Avenida 4 Bolívar (Mérida)',              'a pie'),
    ('Avenida 4 Bolívar (Mérida)',              'transporte público'),
    ('Sendero Los Nevados',                     'a pie'),
    ('Calle Zea (Coro)',                        'a pie'),
    ('Calle Zea (Coro)',                        'bicicleta'),
    ('Camino a los Médanos (Coro)',             'a pie'),
    ('Camino a los Médanos (Coro)',             'bicicleta'),
    ('Camino al Castillo San Antonio (Cumaná)', 'a pie'),
    ('Calle Carabobo (Maracaibo)',              'a pie'),
    ('Calle Real de Petare',                    'a pie'),
    ('Calle Real de Petare',                    'transporte público')
) AS v (nombre_via, modos_de_recorrido)
JOIN via vi ON vi.nombre_via = v.nombre_via;
 
-- R16 CONECTA (anterior -> siguiente)
INSERT INTO conecta (id_via_anterior, id_via_siguiente)
SELECT va.id_via, vs.id_via
FROM (VALUES
    ('Avenida Urdaneta (Caracas)',    'Avenida Universidad (Caracas)'),
    ('Avenida Universidad (Caracas)', 'Bulevar de Sabana Grande (Caracas)'),
    ('Calle Zea (Coro)',              'Camino a los Médanos (Coro)'),
    ('Avenida 4 Bolívar (Mérida)',    'Sendero Los Nevados')
) AS v (nombre_via_anterior, nombre_via_siguiente)
JOIN via va ON va.nombre_via = v.nombre_via_anterior
JOIN via vs ON vs.nombre_via = v.nombre_via_siguiente;
 
-- R17 COMPRENDE (ruta - vía)
INSERT INTO comprende (id_estado, id_municipio, id_ruta, id_via)
SELECT r.id_estado, r.id_municipio, r.id_ruta, vi.id_via
FROM (VALUES
    ('Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas', 'Avenida Urdaneta (Caracas)'),
    ('Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas', 'Avenida Universidad (Caracas)'),
    ('Distrito Capital', 'Libertador', 'Mi Caracas Patrimonial',    'Bulevar de Sabana Grande (Caracas)'),
    ('Distrito Capital', 'Libertador', 'Mi Caracas Patrimonial',    'Avenida Urdaneta (Caracas)'),
    ('Mérida',           'Libertador', 'Ruta Andina de Mérida',     'Avenida 4 Bolívar (Mérida)'),
    ('Mérida',           'Libertador', 'Ruta Andina de Mérida',     'Sendero Los Nevados'),
    ('Falcón',           'Miranda',    'Ruta Colonial de Coro',     'Calle Zea (Coro)'),
    ('Falcón',           'Miranda',    'Ruta Colonial de Coro',     'Camino a los Médanos (Coro)'),
    ('Sucre',            'Sucre',      'Ruta del Cacao',            'Camino al Castillo San Antonio (Cumaná)')
) AS v (nombre_estado, nombre_municipio, nombre_ruta, nombre_via)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN ruta r ON (r.id_estado, r.id_municipio) = (m.id_estado, m.id_municipio)
     AND r.nombre_ruta = v.nombre_ruta
JOIN via vi ON vi.nombre_via = v.nombre_via;
 
-- R18 PARADA_TRASBORDO (el código oficial identifica la parada en todo el país)
INSERT INTO parada_trasbordo (codigo_oficial, nombre_parada, capac_maxima, modalidad_transporte,
                              tarifa_basica, accesibilidad_parada, latitud_parada, longitud_parada,
                              elevacion_parada, hora_apertura_parada, hora_cierre_parada, estado_parada,
                              frecuencia_paso_min, tiene_estacionamiento, id_estado, id_municipio,
                              id_parroquia)
SELECT v.codigo_oficial, v.nombre_parada, v.capac_maxima, v.modalidad_transporte,
       v.tarifa_basica, v.accesibilidad_parada, v.latitud_parada, v.longitud_parada,
       v.elevacion_parada, v.hora_apertura_parada::TIME, v.hora_cierre_parada::TIME, v.estado_parada,
       v.frecuencia_paso_min, v.tiene_estacionamiento, p.id_estado, p.id_municipio,
       p.id_parroquia
FROM (VALUES
    ('MTR-CCS-L1-CAP', 'Estación Capitolio (Metro de Caracas)',       600, 'metro',          0.50,  'rampas y ascensor', 10.506600, -66.913200, 905.00,  '05:00', '23:00', 'activa',           5,  FALSE, 'Distrito Capital', 'Libertador', 'Catedral'),
    ('MTR-CCS-L2-ALT', 'Estación Altagracia (Metro de Caracas)',      500, 'metro',          0.50,  'parcial',           10.511000, -66.920500, 915.00,  '05:30', '22:00', 'activa',           6,  FALSE, 'Distrito Capital', 'Libertador', 'Altagracia'),
    ('TLF-MER-BAR',    'Estación Barinitas del Teleférico de Mérida', 80,  'teleférico',     25.00, 'ninguna',           8.596700,  -71.145000, 1577.00, '08:00', '14:00', 'en mantenimiento', 20, TRUE,  'Mérida',           'Libertador', 'Milla'),
    ('BUS-COR-TER',    'Terminal de Pasajeros de Coro',               150, 'autobús urbano', 0.30,  'rampa de acceso',   11.417000, -69.677000, 20.00,   '05:00', '20:00', 'activa',           15, TRUE,  'Falcón',           'Miranda',    'San Antonio'),
    ('EMB-CUM-PTO',    'Embarcadero de Cumaná',                       100, 'embarcadero',    2.00,  'ninguna',           10.453500, -64.170000, 2.00,    '06:00', '18:00', 'activa',           30, FALSE, 'Sucre',            'Sucre',      'Santa Inés')
) AS v (codigo_oficial, nombre_parada, capac_maxima, modalidad_transporte,
            tarifa_basica, accesibilidad_parada, latitud_parada, longitud_parada,
            elevacion_parada, hora_apertura_parada, hora_cierre_parada, estado_parada,
            frecuencia_paso_min, tiene_estacionamiento, nombre_estado, nombre_municipio,
            nombre_parroquia)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN parroquia p ON (p.id_estado, p.id_municipio) = (m.id_estado, m.id_municipio)
     AND p.nombre_parroquia = v.nombre_parroquia;
 
-- R19 PARADA_INSTALACIONES (tiene_estacionamiento = TRUE solo con 'estacionamiento de transferencia')
INSERT INTO parada_instalaciones (codigo_oficial, instalaciones) VALUES
    ('MTR-CCS-L1-CAP', 'techo'),
    ('MTR-CCS-L1-CAP', 'iluminación'),
    ('MTR-CCS-L1-CAP', 'taquilla'),
    ('MTR-CCS-L1-CAP', 'vigilancia'),
    ('MTR-CCS-L2-ALT', 'techo'),
    ('MTR-CCS-L2-ALT', 'iluminación'),
    ('MTR-CCS-L2-ALT', 'vigilancia'),
    ('TLF-MER-BAR',    'techo'),
    ('TLF-MER-BAR',    'taquilla'),
    ('TLF-MER-BAR',    'estacionamiento de transferencia'),
    ('BUS-COR-TER',    'techo'),
    ('BUS-COR-TER',    'iluminación'),
    ('BUS-COR-TER',    'taquilla'),
    ('BUS-COR-TER',    'estacionamiento de transferencia'),
    ('BUS-COR-TER',    'resguardo de bicicletas'),
    ('EMB-CUM-PTO',    'iluminación'),
    ('EMB-CUM-PTO',    'taquilla');
 
-- R20 SE_UBICA_EN (cada parada está en una vía no cerrada del todo: RT2)
INSERT INTO se_ubica_en (codigo_oficial, id_via)
SELECT v.codigo_oficial, vi.id_via
FROM (VALUES
    ('MTR-CCS-L1-CAP', 'Avenida Urdaneta (Caracas)'),
    ('MTR-CCS-L1-CAP', 'Avenida Universidad (Caracas)'),
    ('MTR-CCS-L2-ALT', 'Avenida Urdaneta (Caracas)'),
    ('TLF-MER-BAR',    'Avenida 4 Bolívar (Mérida)'),
    ('BUS-COR-TER',    'Calle Zea (Coro)'),
    ('EMB-CUM-PTO',    'Camino al Castillo San Antonio (Cumaná)')
) AS v (codigo_oficial, nombre_via)
JOIN via vi ON vi.nombre_via = v.nombre_via;
 
-- R21 CERCANA_A (distancia en metros)
INSERT INTO cercana_a (codigo_oficial, id_estado, id_municipio, id_parroquia, id_hito, distancia)
SELECT v.codigo_oficial, h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito, v.distancia
FROM (VALUES
    ('MTR-CCS-L1-CAP', 'Distrito Capital', 'Libertador', 'Catedral',   'Capitolio Nacional',                      120.00),
    ('MTR-CCS-L1-CAP', 'Distrito Capital', 'Libertador', 'Catedral',   'Plaza Bolívar de Caracas',                350.00),
    ('MTR-CCS-L1-CAP', 'Distrito Capital', 'Libertador', 'Catedral',   'Catedral de Caracas',                     300.00),
    ('MTR-CCS-L2-ALT', 'Distrito Capital', 'Libertador', 'San José',   'Panteón Nacional',                        650.00),
    ('TLF-MER-BAR',    'Mérida',           'Libertador', 'Sagrario',   'Plaza Bolívar de Mérida',                 1500.00),
    ('BUS-COR-TER',    'Falcón',           'Miranda',    'Santa Ana',  'Casa de las Ventanas de Hierro',          900.00),
    ('EMB-CUM-PTO',    'Sucre',            'Sucre',      'Santa Inés', 'Castillo de San Antonio de la Eminencia', 2200.00)
) AS v (codigo_oficial, nombre_estado, nombre_municipio, nombre_parroquia,
            nombre_hito, distancia)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN parroquia p ON (p.id_estado, p.id_municipio) = (m.id_estado, m.id_municipio)
     AND p.nombre_parroquia = v.nombre_parroquia
JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia) = (p.id_estado, p.id_municipio, p.id_parroquia)
     AND h.nombre_hito = v.nombre_hito;
 
-- R22 TRANSBORDA_EN (orden de transbordo por ruta: RR4)
INSERT INTO transborda_en (codigo_oficial, id_estado, id_municipio, id_ruta, orden_trasbordo)
SELECT v.codigo_oficial, r.id_estado, r.id_municipio, r.id_ruta, v.orden_trasbordo
FROM (VALUES
    ('MTR-CCS-L1-CAP', 'Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas', 1),
    ('MTR-CCS-L2-ALT', 'Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas', 2),
    ('TLF-MER-BAR',    'Mérida',           'Libertador', 'Ruta Andina de Mérida',     1),
    ('BUS-COR-TER',    'Falcón',           'Miranda',    'Ruta Colonial de Coro',     1),
    ('EMB-CUM-PTO',    'Sucre',            'Sucre',      'Ruta del Cacao',            1)
) AS v (codigo_oficial, nombre_estado, nombre_municipio, nombre_ruta, orden_trasbordo)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN ruta r ON (r.id_estado, r.id_municipio) = (m.id_estado, m.id_municipio)
     AND r.nombre_ruta = v.nombre_ruta;
 
-- R23 COMERCIO_ALIADO
INSERT INTO comercio_aliado (rif_comercio_aliado, razon_social, categoria_comercio_aliado, aforo,
                             nro_permiso_sanitario, hora_apertura_comercio_aliado,
                             hora_cierre_comercio_aliado, cuenta_bancaria) VALUES
    ('J-30123456-7', 'Arepera La Candelaria C.A.',               'restaurante',  40, 'PS-DC-2024-0156', '07:00', '21:00', '01340123456789012345'),
    ('J-30234567-1', 'Artesanías Los Andes C.A.',                'artesanías',   25, 'PS-ME-2023-0432', '09:00', '18:00', '01020123456789012345'),
    ('J-30345678-5', 'Cacao Oriente Chocolatería C.A.',          'chocolatería', 30, 'PS-SU-2024-0087', '08:00', '17:00', '01080123456789012345'),
    ('J-30456789-9', 'Posada Colonial Ventanas de Hierro C.A.',  'posada',       20, 'PS-FA-2022-0210', '06:00', '22:00', '01050123456789012345');
 
-- R24 EXPERIENCIA_PROMOCIONAL (vigencia: fecha_vencimiento > fecha_activacion; código único si existe)
INSERT INTO experiencia_promocional (titulo_exper_promo, fecha_activacion, descripcion_exper_promo, precio,
                                     cupo_maximo, porcentaje_descuento, fecha_vencimiento, codigo_promocional,
                                     rif_comercio_aliado, id_guia, id_estado, id_municipio,
                                     id_ruta)
SELECT v.titulo_exper_promo, v.fecha_activacion::DATE, v.descripcion_exper_promo, v.precio,
       v.cupo_maximo, v.porcentaje_descuento, v.fecha_vencimiento::DATE, v.codigo_promocional,
       v.rif_comercio_aliado, g.id_guia, r.id_estado, r.id_municipio,
       r.id_ruta
FROM (VALUES
    ('Caracas Colonial: Plaza, Catedral y Café', '2026-10-01', 'Recorrido guiado por el centro histórico con degustación de café y arepas.',       25.00, 12, 15.00, '2027-03-31', 'CCSCOL15', 'J-30123456-7', 'RTN-0012345', 'LIC-2019-0456', 'Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas'),
    ('Sierra Nevada Artesanal',                  '2026-09-15', 'Caminata por Mérida con visita a talleres de artesanía andina.',                   60.00, 8,  10.00, '2027-01-31', 'MERART10', 'J-30234567-1', 'RTN-0023456', 'LIC-2018-0789', 'Mérida',           'Libertador', 'Ruta Andina de Mérida'),
    ('Coro Colonial con Posada',                 '2026-11-01', 'Visita a la Casa de las Ventanas de Hierro y los Médanos con almuerzo en posada.', 45.00, 10, 20.00, '2027-02-28', NULL,       'J-30456789-9', 'RTN-0034567', 'LIC-2021-0123', 'Falcón',           'Miranda',    'Ruta Colonial de Coro'),
    ('Chocolate y Cacao en Cumaná',              '2026-10-15', 'Taller de chocolatería artesanal y recorrido por el Castillo de San Antonio.',     30.00, 15, 12.50, '2027-06-30', 'CACAO125', 'J-30345678-5', 'RTN-0045678', 'LIC-2020-0345', 'Sucre',            'Sucre',      'Ruta del Cacao')
) AS v (titulo_exper_promo, fecha_activacion, descripcion_exper_promo, precio,
            cupo_maximo, porcentaje_descuento, fecha_vencimiento, codigo_promocional,
            rif_comercio_aliado, nro_rtn, licencia, nombre_estado,
            nombre_municipio, nombre_ruta)
JOIN guia g ON g.nro_rtn = v.nro_rtn AND g.licencia = v.licencia
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN ruta r ON (r.id_estado, r.id_municipio) = (m.id_estado, m.id_municipio)
     AND r.nombre_ruta = v.nombre_ruta;
 
-- R25 ENGLOBA (cada hito pertenece a la ruta de su experiencia: RX3)
INSERT INTO engloba (id_estado, id_municipio, id_parroquia, id_hito, id_exper_promo)
SELECT h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito, ex.id_exper_promo
FROM (VALUES
    ('Distrito Capital', 'Libertador', 'Catedral',    'Plaza Bolívar de Caracas',                'Caracas Colonial: Plaza, Catedral y Café', '2026-10-01'),
    ('Distrito Capital', 'Libertador', 'Catedral',    'Catedral de Caracas',                     'Caracas Colonial: Plaza, Catedral y Café', '2026-10-01'),
    ('Distrito Capital', 'Libertador', 'Catedral',    'Capitolio Nacional',                      'Caracas Colonial: Plaza, Catedral y Café', '2026-10-01'),
    ('Mérida',           'Libertador', 'Sagrario',    'Plaza Bolívar de Mérida',                 'Sierra Nevada Artesanal',                  '2026-09-15'),
    ('Mérida',           'Libertador', 'Sagrario',    'Catedral de Mérida',                      'Sierra Nevada Artesanal',                  '2026-09-15'),
    ('Falcón',           'Miranda',    'Santa Ana',   'Casa de las Ventanas de Hierro',          'Coro Colonial con Posada',                 '2026-11-01'),
    ('Falcón',           'Miranda',    'San Antonio', 'Médanos de Coro',                         'Coro Colonial con Posada',                 '2026-11-01'),
    ('Sucre',            'Sucre',      'Santa Inés',  'Castillo de San Antonio de la Eminencia', 'Chocolate y Cacao en Cumaná',              '2026-10-15')
) AS v (nombre_estado, nombre_municipio, nombre_parroquia, nombre_hito,
            titulo_exper_promo, fecha_activacion)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN parroquia p ON (p.id_estado, p.id_municipio) = (m.id_estado, m.id_municipio)
     AND p.nombre_parroquia = v.nombre_parroquia
JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia) = (p.id_estado, p.id_municipio, p.id_parroquia)
     AND h.nombre_hito = v.nombre_hito
JOIN experiencia_promocional ex ON ex.titulo_exper_promo = v.titulo_exper_promo
     AND ex.fecha_activacion = v.fecha_activacion::DATE;
 
COMMIT;

-- ----------------------------------------------------------------------------
-- ARCHIVO: database/12_insert_andres_operacion.sql
-- ----------------------------------------------------------------------------
-- 12_insert_andres_operacion.sql | Autor: Andrés | Equipo 9 - RutasVenezuela (ERE V1.1)
-- Datos de prueba de R32-R36: pasos por hitos, incidencias, evaluaciones y credenciales.
-- Los ids los genera la identidad; las FK se resuelven con JOIN por los nombres (claves candidatas).
SET client_encoding TO 'UTF8';
 
BEGIN;
 
-- R32 PASA_POR (visitante - hito)
INSERT INTO pasa_por (id_visitante, id_estado, id_municipio, id_parroquia, id_hito, fecha_hora_paso)
SELECT vt.id_visitante, h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito, v.fecha_hora_paso::TIMESTAMP
FROM (VALUES
    ('cédula',    '18456321', 'Distrito Capital', 'Libertador', 'Catedral',  'Plaza Bolívar de Caracas',          '2026-10-12 09:15'),
    ('cédula',    '18456321', 'Distrito Capital', 'Libertador', 'Catedral',  'Catedral de Caracas',               '2026-10-12 10:05'),
    ('pasaporte', '12345678', 'Distrito Capital', 'Libertador', 'Catedral',  'Catedral de Caracas',               '2026-10-20 10:20'),
    ('cédula',    '21789456', 'Mérida',           'Libertador', 'Sagrario',  'Plaza Bolívar de Mérida',           '2026-11-02 08:00'),
    ('pasaporte', 'XK987654', 'Falcón',           'Miranda',    'Santa Ana', 'Casa de las Ventanas de Hierro',    '2026-11-08 09:10'),
    ('cédula',    '24123987', 'Distrito Capital', 'Libertador', 'Catedral',  'Estatua Ecuestre de Simón Bolívar', '2026-11-15 10:15')
) AS v (tipo_doc_visitante, nro_doc_visitante, nombre_estado, nombre_municipio,
            nombre_parroquia, nombre_hito, fecha_hora_paso)
JOIN visitante vt ON vt.tipo_doc_visitante = v.tipo_doc_visitante
     AND vt.nro_doc_visitante = v.nro_doc_visitante
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN parroquia p ON (p.id_estado, p.id_municipio) = (m.id_estado, m.id_municipio)
     AND p.nombre_parroquia = v.nombre_parroquia
JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia) = (p.id_estado, p.id_municipio, p.id_parroquia)
     AND h.nombre_hito = v.nombre_hito;
 
-- R33 INCIDENCIA (nro_de_reporte lo genera la columna de identidad)
-- Casos: activa verificada (hito), activa con prórroga (vía), resuelta, preliminar y vencida.
INSERT INTO incidencia (fecha_deteccion, hora_deteccion, fecha_estimada_resolucion, narrativa,
                        estado_incidencia, nivel_de_severidad, fecha_prorroga, justificacion_prorroga,
                        id_reportante, id_estado, id_municipio, id_parroquia,
                        id_hito, id_via, rif_institucion_verifica, fecha_de_verificacion,
                        rif_institucion_cierra, fecha_cierre)
SELECT v.fecha_deteccion::DATE, v.hora_deteccion::TIME, v.fecha_estimada_resolucion::DATE, v.narrativa,
       v.estado_incidencia, v.nivel_de_severidad, v.fecha_prorroga::DATE, v.justificacion_prorroga,
       v.id_reportante, h.id_estado, h.id_municipio, h.id_parroquia,
       h.id_hito, vi.id_via, v.rif_institucion_verifica, v.fecha_de_verificacion::DATE,
       v.rif_institucion_cierra, v.fecha_cierre::DATE
FROM (VALUES
    (1, '2026-11-10', '08:30', '2026-11-25', 'Trabajos de restauración en la fachada de la Catedral de Caracas.', 'activo',     'medio',   NULL,         NULL,                                        2, 'Distrito Capital', 'Libertador', 'Catedral',    'Catedral de Caracas', NULL,                         'G-20000002-5', '2026-11-11', NULL,           NULL),
    (2, '2026-10-28', '14:00', '2026-11-18', 'Derrumbe parcial por lluvias en el sendero hacia Los Nevados.',     'activo',     'crítico', '2026-12-05', 'Pendiente de maquinaria de la Gobernación', 6, NULL,               NULL,         NULL,          NULL,                  'Sendero Los Nevados',        'G-20000001-0', '2026-10-29', NULL,           NULL),
    (3, '2026-09-20', '09:00', '2026-10-05', 'Acumulación de arena obstruye el acceso a los Médanos de Coro.',    'resuelto',   'bajo',    NULL,         NULL,                                        4, 'Falcón',           'Miranda',    'San Antonio', 'Médanos de Coro',     NULL,                         NULL,           NULL,         'G-20000001-0', '2026-10-03'),
    (4, '2026-11-19', '17:45', '2026-11-30', 'Falla de iluminación nocturna en la Calle Zea.',                    'preliminar', 'bajo',    NULL,         NULL,                                        1, NULL,               NULL,         NULL,          NULL,                  'Calle Zea (Coro)',           NULL,           NULL,         NULL,           NULL),
    (5, '2026-09-01', '10:00', '2026-10-15', 'Cierre total de la calle por reparación de un colector.',           'vencido',    'medio',   NULL,         NULL,                                        5, NULL,               NULL,         NULL,          NULL,                  'Calle Carabobo (Maracaibo)', NULL,           NULL,         NULL,           NULL)
) AS v (n, fecha_deteccion, hora_deteccion, fecha_estimada_resolucion,
            narrativa, estado_incidencia, nivel_de_severidad, fecha_prorroga,
            justificacion_prorroga, id_reportante, nombre_estado, nombre_municipio,
            nombre_parroquia, nombre_hito, nombre_via, rif_institucion_verifica,
            fecha_de_verificacion, rif_institucion_cierra, fecha_cierre)
LEFT JOIN estado e ON e.nombre_estado = v.nombre_estado
LEFT JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
LEFT JOIN parroquia p ON (p.id_estado, p.id_municipio) = (m.id_estado, m.id_municipio)
     AND p.nombre_parroquia = v.nombre_parroquia
LEFT JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia) = (p.id_estado, p.id_municipio, p.id_parroquia)
     AND h.nombre_hito = v.nombre_hito
LEFT JOIN via vi ON vi.nombre_via = v.nombre_via
ORDER BY v.n;
 
-- R34 EVALUACION (cada reseña es de una ruta completada o de un hito visitado: RV2)
INSERT INTO evaluacion (codigo_resena, calificacion, seguridad_percibida, fecha_emision,
                        opinion, marca_verificada_recorr, id_visitante, id_estado_ruta,
                        id_municipio_ruta, id_ruta, id_estado_hito, id_municipio_hito,
                        id_parroquia, id_hito)
SELECT v.codigo_resena, v.calificacion, v.seguridad_percibida, v.fecha_emision::DATE,
       v.opinion, v.marca_verificada_recorr, vt.id_visitante, rr.id_estado,
       rr.id_municipio, rr.id_ruta, hh.id_estado, hh.id_municipio,
       hh.id_parroquia, hh.id_hito
FROM (VALUES
    ('RES-0001', 5, 4, '2026-10-13', 'Recorrido muy completo y bien guiado por el centro histórico.',        TRUE, 'cédula',    '18456321', 'Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas', NULL,               NULL,         NULL,        NULL),
    ('RES-0002', 4, 4, '2026-10-21', 'Excelente guía en inglés; algunas calles muy concurridas.',            TRUE, 'pasaporte', '12345678', 'Distrito Capital', 'Libertador', 'Ruta Histórica de Caracas', NULL,               NULL,         NULL,        NULL),
    ('RES-0003', 4, 3, '2026-11-03', 'Paisaje espectacular; el sendero exige buena condición física.',       TRUE, 'cédula',    '21789456', 'Mérida',           'Libertador', 'Ruta Andina de Mérida',     NULL,               NULL,         NULL,        NULL),
    ('RES-0004', 5, 5, '2026-11-09', 'La Casa de las Ventanas de Hierro conserva su arquitectura original.', TRUE, 'pasaporte', 'XK987654', NULL,               NULL,         NULL,                        'Falcón',           'Miranda',    'Santa Ana', 'Casa de las Ventanas de Hierro'),
    ('RES-0005', 5, 5, '2026-10-13', 'La Catedral de Caracas es imprescindible; muy buena atención.',        TRUE, 'cédula',    '18456321', NULL,               NULL,         NULL,                        'Distrito Capital', 'Libertador', 'Catedral',  'Catedral de Caracas')
) AS v (codigo_resena, calificacion, seguridad_percibida, fecha_emision,
            opinion, marca_verificada_recorr, tipo_doc_visitante, nro_doc_visitante,
            nombre_estado_ruta, nombre_municipio_ruta, nombre_ruta, nombre_estado_hito,
            nombre_municipio_hito, nombre_parroquia, nombre_hito)
JOIN visitante vt ON vt.tipo_doc_visitante = v.tipo_doc_visitante
     AND vt.nro_doc_visitante = v.nro_doc_visitante
LEFT JOIN estado er ON er.nombre_estado = v.nombre_estado_ruta
LEFT JOIN municipio mr ON mr.id_estado = er.id_estado AND mr.nombre_municipio = v.nombre_municipio_ruta
LEFT JOIN ruta rr ON (rr.id_estado, rr.id_municipio) = (mr.id_estado, mr.id_municipio)
     AND rr.nombre_ruta = v.nombre_ruta
LEFT JOIN estado eh ON eh.nombre_estado = v.nombre_estado_hito
LEFT JOIN municipio mh ON mh.id_estado = eh.id_estado AND mh.nombre_municipio = v.nombre_municipio_hito
LEFT JOIN parroquia ph ON (ph.id_estado, ph.id_municipio) = (mh.id_estado, mh.id_municipio)
     AND ph.nombre_parroquia = v.nombre_parroquia
LEFT JOIN hito hh ON (hh.id_estado, hh.id_municipio, hh.id_parroquia) = (ph.id_estado, ph.id_municipio, ph.id_parroquia)
     AND hh.nombre_hito = v.nombre_hito;
 
-- R35 CREDENCIAL_DE_ACCESO (un solo validador: guía o comercio; canje solo si estado = canjeado)
INSERT INTO credencial_de_acceso (codigo_verificacion, fecha_hora_visita, estado_credencial, fecha_hora_canje,
                                  monto_abonado, nro_beneficiarios, id_visitante, id_guia,
                                  rif_comercio_aliado, id_exper_promo)
SELECT v.codigo_verificacion, v.fecha_hora_visita::TIMESTAMP, v.estado_credencial, v.fecha_hora_canje::TIMESTAMP,
       v.monto_abonado, v.nro_beneficiarios, vt.id_visitante, g.id_guia,
       v.rif_comercio_aliado, ex.id_exper_promo
FROM (VALUES
    ('CRD-A1B2C3', '2026-10-12 10:00', 'canjeado',  '2026-10-12 10:05', 5.00,  2, 'cédula',    '18456321', 'RTN-0012345', 'LIC-2019-0456', NULL,           'Caracas Colonial: Plaza, Catedral y Café', '2026-10-01'),
    ('CRD-D4E5F6', '2026-10-20 10:15', 'canjeado',  '2026-10-20 10:20', 10.00, 1, 'pasaporte', '12345678', 'RTN-0012345', 'LIC-2019-0456', NULL,           'Caracas Colonial: Plaza, Catedral y Café', '2026-10-01'),
    ('CRD-G7H8I9', '2026-12-05 08:00', 'emitido',   NULL,               20.00, 3, 'cédula',    '21789456', NULL,          NULL,            'J-30234567-1', 'Sierra Nevada Artesanal',                  '2026-09-15'),
    ('CRD-J1K2L3', '2026-11-08 09:00', 'canjeado',  '2026-11-08 09:08', 8.00,  2, 'pasaporte', 'XK987654', NULL,          NULL,            'J-30456789-9', 'Coro Colonial con Posada',                 '2026-11-01'),
    ('CRD-M4N5O6', '2026-11-30 14:00', 'cancelado', NULL,               12.00, 1, 'cédula',    '24123987', 'RTN-0045678', 'LIC-2020-0345', NULL,           NULL,                                       NULL),
    ('CRD-P7Q8R9', '2026-09-05 09:00', 'vencido',   NULL,               6.00,  2, 'cédula',    '18456321', NULL,          NULL,            'J-30345678-5', NULL,                                       NULL)
) AS v (codigo_verificacion, fecha_hora_visita, estado_credencial, fecha_hora_canje,
            monto_abonado, nro_beneficiarios, tipo_doc_visitante, nro_doc_visitante,
            nro_rtn, licencia, rif_comercio_aliado, titulo_exper_promo,
            fecha_activacion)
JOIN visitante vt ON vt.tipo_doc_visitante = v.tipo_doc_visitante
     AND vt.nro_doc_visitante = v.nro_doc_visitante
LEFT JOIN guia g ON g.nro_rtn = v.nro_rtn AND g.licencia = v.licencia
LEFT JOIN experiencia_promocional ex ON ex.titulo_exper_promo = v.titulo_exper_promo
     AND ex.fecha_activacion = v.fecha_activacion::DATE;
 
-- R36 ACCEDE_A (los hitos de una credencial promocional los engloba su experiencia: RX5)
INSERT INTO accede_a (codigo_verificacion, id_estado, id_municipio, id_parroquia, id_hito)
SELECT v.codigo_verificacion, h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito
FROM (VALUES
    ('CRD-A1B2C3', 'Distrito Capital', 'Libertador', 'Catedral',   'Catedral de Caracas'),
    ('CRD-D4E5F6', 'Distrito Capital', 'Libertador', 'Catedral',   'Catedral de Caracas'),
    ('CRD-G7H8I9', 'Mérida',           'Libertador', 'Sagrario',   'Catedral de Mérida'),
    ('CRD-J1K2L3', 'Falcón',           'Miranda',    'Santa Ana',  'Casa de las Ventanas de Hierro'),
    ('CRD-M4N5O6', 'Sucre',            'Sucre',      'Santa Inés', 'Castillo de San Antonio de la Eminencia'),
    ('CRD-P7Q8R9', 'Sucre',            'Sucre',      'Santa Inés', 'Castillo de San Antonio de la Eminencia')
) AS v (codigo_verificacion, nombre_estado, nombre_municipio, nombre_parroquia,
            nombre_hito)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN parroquia p ON (p.id_estado, p.id_municipio) = (m.id_estado, m.id_municipio)
     AND p.nombre_parroquia = v.nombre_parroquia
JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia) = (p.id_estado, p.id_municipio, p.id_parroquia)
     AND h.nombre_hito = v.nombre_hito;
 
COMMIT;

-- ----------------------------------------------------------------------------
-- ARCHIVO: database/13_seed_datos_prueba.sql
-- ----------------------------------------------------------------------------
-- 13_seed_datos_prueba.sql | Autor: Luis | Equipo 9 - RutasVenezuela (ERE V1.1)
-- Carga extendida e idempotente de datos de prueba con volumen significativo,
-- realista y coherente del contexto turístico y urbano venezolano.
SET client_encoding TO 'UTF8';

BEGIN;

-- ============================================================================
-- 1. ESTADOS ADICIONALES (R1)
-- ============================================================================
INSERT INTO estado (nombre_estado) VALUES
    ('Aragua'),
    ('Dependencias Federales'),
    ('Bolívar'),
    ('Carabobo'),
    ('Lara'),
    ('Nueva Esparta'),
    ('Táchira'),
    ('Anzoátegui')
ON CONFLICT (nombre_estado) DO NOTHING;

-- ============================================================================
-- 2. MUNICIPIOS ADICIONALES (R2)
-- ============================================================================
INSERT INTO municipio (id_estado, nombre_municipio)
SELECT e.id_estado, v.nombre_municipio
FROM (VALUES
    ('Aragua',                 'Tovar'),
    ('Aragua',                 'José Rafael Revenga'),
    ('Aragua',                 'Girardot'),
    ('Dependencias Federales', 'Archipiélago Los Roques'),
    ('Miranda',                'Chacao'),
    ('Miranda',                'El Hatillo'),
    ('Bolívar',                'Gran Sabana'),
    ('Bolívar',                'Angostura del Orinoco'),
    ('Carabobo',               'Libertador'),
    ('Carabobo',               'Valencia'),
    ('Lara',                   'Iribarren'),
    ('Nueva Esparta',          'Maneiro'),
    ('Nueva Esparta',          'García'),
    ('Táchira',                'Jáuregui'),
    ('Anzoátegui',             'Sotillo'),
    ('Anzoátegui',             'Simón Bolívar')
) AS v (nombre_estado, nombre_municipio)
JOIN estado e ON e.nombre_estado = v.nombre_estado
ON CONFLICT (id_estado, nombre_municipio) DO NOTHING;

-- ============================================================================
-- 3. PARROQUIAS ADICIONALES (R3)
-- ============================================================================
INSERT INTO parroquia (id_estado, id_municipio, nombre_parroquia)
SELECT m.id_estado, m.id_municipio, v.nombre_parroquia
FROM (VALUES
    ('Aragua',                 'Tovar',                   'Tovar'),
    ('Aragua',                 'José Rafael Revenga',     'El Consejo'),
    ('Aragua',                 'Girardot',                'Las Delicias'),
    ('Dependencias Federales', 'Archipiélago Los Roques', 'Gran Roque'),
    ('Miranda',                'Chacao',                  'Chacao'),
    ('Miranda',                'El Hatillo',              'El Hatillo'),
    ('Distrito Capital',       'Libertador',              'El Recreo'),
    ('Distrito Capital',       'Libertador',              'San Agustín'),
    ('Bolívar',                'Gran Sabana',             'Santa Elena de Uairén'),
    ('Bolívar',                'Angostura del Orinoco',   'Catedral'),
    ('Carabobo',               'Libertador',              'Tocuyito'),
    ('Carabobo',               'Valencia',                'San José'),
    ('Lara',                   'Iribarren',               'Santa Rosa'),
    ('Lara',                   'Iribarren',               'Catedral'),
    ('Nueva Esparta',          'Maneiro',                 'Aguirre'),
    ('Nueva Esparta',          'García',                  'El Valle del Espíritu Santo'),
    ('Táchira',                'Jáuregui',                'La Grita'),
    ('Anzoátegui',             'Sotillo',                 'Puerto La Cruz'),
    ('Anzoátegui',             'Simón Bolívar',           'El Carmen')
) AS v (nombre_estado, nombre_municipio, nombre_parroquia)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
ON CONFLICT (id_estado, id_municipio, nombre_parroquia) DO NOTHING;

-- ============================================================================
-- 4. HITOS DE INTERÉS TURÍSTICO Y CULTURAL (R4)
--    Incluye los 4 hitos solicitados + hitos representativos de Venezuela
-- ============================================================================
INSERT INTO hito (
    id_estado, id_municipio, id_parroquia, nombre_hito,
    latitud_hito, longitud_hito, elevacion_hito, estado_operativo_hito,
    es_libre_acceso, hora_apertura_hito, horario_cierre_hito
)
SELECT p.id_estado, p.id_municipio, p.id_parroquia, v.nombre_hito,
       v.latitud_hito, v.longitud_hito, v.elevacion_hito, v.estado_operativo_hito,
       v.es_libre_acceso, v.hora_apertura_hito::TIME, v.horario_cierre_hito::TIME
FROM (VALUES
    -- Hitos solicitados explícitamente
    ('Dependencias Federales', 'Archipiélago Los Roques', 'Gran Roque',   'Virgen de los Roques',                   11.946500, -66.674200,   18.00, 'disponible', TRUE,  NULL,    NULL),
    ('Aragua',                 'Tovar',                   'Tovar',        'La Colonia Tovar',                       10.405800, -67.289600, 1890.00, 'disponible', TRUE,  NULL,    NULL),
    ('Miranda',                'Baruta',                  'Baruta',       'Hacienda La Trinidad Parque Cultural',   10.435200, -66.857600,  960.00, 'disponible', FALSE, '09:00', '17:00'),
    ('Aragua',                 'José Rafael Revenga',     'El Consejo',   'Hacienda Santa Teresa',                  10.228600, -67.272200,  550.00, 'disponible', FALSE, '09:00', '16:30'),

    -- Complementos y volumen significativo en todo el territorio
    ('Dependencias Federales', 'Archipiélago Los Roques', 'Gran Roque',   'Cayo Franciskí',                         11.954200, -66.652800,    2.00, 'disponible', TRUE,  NULL,    NULL),
    ('Aragua',                 'Tovar',                   'Tovar',        'Iglesia San Nicolás de Bari',            10.406300, -67.289900, 1895.00, 'disponible', FALSE, '08:00', '18:00'),
    ('Aragua',                 'Girardot',                'Las Delicias', 'Zoológico de Las Delicias',              10.289200, -67.575400,  510.00, 'disponible', FALSE, '09:00', '16:00'),
    ('Miranda',                'Chacao',                  'Chacao',       'Parque Nacional El Ávila - Sabas Nieves', 10.517400, -66.852900, 1330.00, 'disponible', TRUE,  NULL,    NULL),
    ('Miranda',                'El Hatillo',              'El Hatillo',   'Casco Histórico de El Hatillo',            10.424300, -66.826000, 1130.00, 'disponible', TRUE,  NULL,    NULL),
    ('Distrito Capital',       'Libertador',              'El Recreo',    'Teleférico Warairarepano (Maripérez)',   10.514200, -66.885600, 1020.00, 'disponible', FALSE, '09:00', '19:00'),
    ('Distrito Capital',       'Libertador',              'San Agustín',  'Teatro Teresa Carreño',                  10.499100, -66.898100,  890.00, 'disponible', FALSE, '09:00', '18:00'),
    ('Distrito Capital',       'Libertador',              'San Agustín',  'Museo de Arte Contemporáneo de Caracas', 10.498600, -66.899800,  890.00, 'disponible', FALSE, '10:00', '17:00'),
    ('Bolívar',                'Gran Sabana',             'Santa Elena de Uairén', 'Mirador Salto Ángel (Kerepacupai Vená)', 5.970100, -62.536200, 1020.00, 'disponible', TRUE, NULL, NULL),
    ('Bolívar',                'Angostura del Orinoco',   'Catedral',     'Puente Angostura',                        8.144400, -63.599200,   55.00, 'disponible', TRUE,  NULL,    NULL),
    ('Carabobo',               'Libertador',              'Tocuyito',     'Monumento Campo de Carabobo',            10.004600, -68.165300,  520.00, 'disponible', FALSE, '08:00', '17:00'),
    ('Carabobo',               'Valencia',                'San José',     'Acuario de Valencia',                    10.178300, -68.021100,  495.00, 'disponible', FALSE, '09:00', '16:30'),
    ('Lara',                   'Iribarren',               'Santa Rosa',   'Monumento a la Divina Pastora',          10.072500, -69.286900,  580.00, 'disponible', TRUE,  NULL,    NULL),
    ('Lara',                   'Iribarren',               'Catedral',     'Flor de Venezuela',                      10.068400, -69.283600,  570.00, 'disponible', FALSE, '09:00', '17:30'),
    ('Nueva Esparta',          'Maneiro',                 'Aguirre',      'Castillo San Carlos de Borromeo',        10.996400, -63.796700,   12.00, 'disponible', FALSE, '09:00', '17:00'),
    ('Nueva Esparta',          'García',                  'El Valle del Espíritu Santo', 'Basílica Menor Nuestra Señora del Valle', 10.981400, -63.882500, 65.00, 'disponible', FALSE, '07:00', '18:00'),
    ('Táchira',                'Jáuregui',                'La Grita',     'Santuario del Santo Cristo de La Grita',  8.136700, -71.984400, 1440.00, 'disponible', FALSE, '07:00', '18:00'),
    ('Anzoátegui',             'Sotillo',                 'Puerto La Cruz', 'Paseo de la Cruz y el Mar',            10.220600, -64.633100,    4.00, 'disponible', TRUE,  NULL,    NULL),
    ('Anzoátegui',             'Simón Bolívar',           'El Carmen',    'Casa Fuerte de Barcelona',               10.133300, -64.685800,   15.00, 'en restauración', FALSE, '09:00', '16:00')
) AS v (nombre_estado, nombre_municipio, nombre_parroquia, nombre_hito,
            latitud_hito, longitud_hito, elevacion_hito, estado_operativo_hito,
            es_libre_acceso, hora_apertura_hito, horario_cierre_hito)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN parroquia p ON (p.id_estado, p.id_municipio) = (m.id_estado, m.id_municipio)
     AND p.nombre_parroquia = v.nombre_parroquia
ON CONFLICT (id_estado, id_municipio, id_parroquia, nombre_hito) DO NOTHING;

-- ============================================================================
-- 5. CATEGORÍAS DE HITOS (R5)
-- ============================================================================
INSERT INTO hito_categoria (id_estado, id_municipio, id_parroquia, id_hito, categoria_hito)
SELECT h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito, v.categoria_hito
FROM (VALUES
    ('Dependencias Federales', 'Archipiélago Los Roques', 'Gran Roque',   'Virgen de los Roques',                   'monumento religioso'),
    ('Dependencias Federales', 'Archipiélago Los Roques', 'Gran Roque',   'Virgen de los Roques',                   'mirador'),
    ('Dependencias Federales', 'Archipiélago Los Roques', 'Gran Roque',   'Virgen de los Roques',                   'patrimonio natural'),
    ('Aragua',                 'Tovar',                   'Tovar',        'La Colonia Tovar',                       'casco histórico'),
    ('Aragua',                 'Tovar',                   'Tovar',        'La Colonia Tovar',                       'arquitectura colonial'),
    ('Aragua',                 'Tovar',                   'Tovar',        'La Colonia Tovar',                       'turismo gastronómico'),
    ('Miranda',                'Baruta',                  'Baruta',       'Hacienda La Trinidad Parque Cultural',   'museo'),
    ('Miranda',                'Baruta',                  'Baruta',       'Hacienda La Trinidad Parque Cultural',   'parque cultural'),
    ('Miranda',                'Baruta',                  'Baruta',       'Hacienda La Trinidad Parque Cultural',   'hacienda histórica'),
    ('Aragua',                 'José Rafael Revenga',     'El Consejo',   'Hacienda Santa Teresa',                  'hacienda histórica'),
    ('Aragua',                 'José Rafael Revenga',     'El Consejo',   'Hacienda Santa Teresa',                  'turismo gastronómico'),
    ('Aragua',                 'José Rafael Revenga',     'El Consejo',   'Hacienda Santa Teresa',                  'patrimonio industrial'),
    ('Dependencias Federales', 'Archipiélago Los Roques', 'Gran Roque',   'Cayo Franciskí',                         'patrimonio natural'),
    ('Aragua',                 'Tovar',                   'Tovar',        'Iglesia San Nicolás de Bari',            'iglesia'),
    ('Aragua',                 'Girardot',                'Las Delicias', 'Zoológico de Las Delicias',              'parque recreacional'),
    ('Miranda',                'Chacao',                  'Chacao',       'Parque Nacional El Ávila - Sabas Nieves', 'patrimonio natural'),
    ('Miranda',                'El Hatillo',              'El Hatillo',   'Casco Histórico de El Hatillo',            'casco histórico'),
    ('Distrito Capital',       'Libertador',              'El Recreo',    'Teleférico Warairarepano (Maripérez)',   'mirador'),
    ('Distrito Capital',       'Libertador',              'San Agustín',  'Teatro Teresa Carreño',                  'edificio institucional'),
    ('Distrito Capital',       'Libertador',              'San Agustín',  'Museo de Arte Contemporáneo de Caracas', 'museo'),
    ('Bolívar',                'Gran Sabana',             'Santa Elena de Uairén', 'Mirador Salto Ángel (Kerepacupai Vená)', 'patrimonio natural'),
    ('Bolívar',                'Angostura del Orinoco',   'Catedral',     'Puente Angostura',                       'monumento histórico'),
    ('Carabobo',               'Libertador',              'Tocuyito',     'Monumento Campo de Carabobo',            'monumento histórico'),
    ('Carabobo',               'Valencia',                'San José',     'Acuario de Valencia',                    'parque recreacional'),
    ('Lara',                   'Iribarren',               'Santa Rosa',   'Monumento a la Divina Pastora',          'monumento religioso'),
    ('Lara',                   'Iribarren',               'Catedral',     'Flor de Venezuela',                      'arquitectura contemporánea'),
    ('Nueva Esparta',          'Maneiro',                 'Aguirre',      'Castillo San Carlos de Borromeo',        'fortificación'),
    ('Nueva Esparta',          'García',                  'El Valle del Espíritu Santo', 'Basílica Menor Nuestra Señora del Valle', 'iglesia'),
    ('Táchira',                'Jáuregui',                'La Grita',     'Santuario del Santo Cristo de La Grita', 'iglesia'),
    ('Anzoátegui',             'Sotillo',                 'Puerto La Cruz', 'Paseo de la Cruz y el Mar',            'bulevar costero'),
    ('Anzoátegui',             'Simón Bolívar',           'El Carmen',    'Casa Fuerte de Barcelona',               'monumento histórico')
) AS v (nombre_estado, nombre_municipio, nombre_parroquia, nombre_hito, categoria_hito)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN parroquia p ON (p.id_estado, p.id_municipio) = (m.id_estado, m.id_municipio)
     AND p.nombre_parroquia = v.nombre_parroquia
JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia) = (p.id_estado, p.id_municipio, p.id_parroquia)
     AND h.nombre_hito = v.nombre_hito
ON CONFLICT (id_estado, id_municipio, id_parroquia, id_hito, categoria_hito) DO NOTHING;

-- ============================================================================
-- 6. PUNTOS DE ANCLAJE AR (R6)
-- ============================================================================
INSERT INTO punto_de_anclaje (
    id_recurso_tridimensional, latitud, longitud, altitud,
    azimut, inclinacion, rotacion, radio_activacion, escala,
    id_estado, id_municipio, id_parroquia, id_hito
)
SELECT v.id_recurso_tridimensional, v.latitud, v.longitud, v.altitud,
       v.azimut, v.inclinacion, v.rotacion, v.radio_activacion, v.escala,
       h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito
FROM (VALUES
    ('MODELO3D-VIRGEN-LOS-ROQUES',       11.946500, -66.674200, 3.00, 120.00,  5.00, 0.00, 35.00, 1.250, 'Dependencias Federales', 'Archipiélago Los Roques', 'Gran Roque',   'Virgen de los Roques'),
    ('RECONSTRUCCION-COLONIA-TOVAR-1843', 10.405800, -67.289600, 2.50,  60.00,  0.00, 0.00, 45.00, 1.500, 'Aragua',                 'Tovar',                   'Tovar',        'La Colonia Tovar'),
    ('MODELO3D-HACIENDA-TRINIDAD',       10.435200, -66.857600, 2.00, 180.00,  0.00, 0.00, 30.00, 1.200, 'Miranda',                'Baruta',                  'Baruta',       'Hacienda La Trinidad Parque Cultural'),
    ('MODELO3D-HACIENDA-SANTA-TERESA',   10.228600, -67.272200, 2.20,  90.00,  0.00, 0.00, 40.00, 1.400, 'Aragua',                 'José Rafael Revenga',     'El Consejo',   'Hacienda Santa Teresa'),
    ('MODELO3D-CAMPO-CARABOBO',          10.004600, -68.165300, 4.00,   0.00,  5.00, 0.00, 60.00, 2.000, 'Carabobo',               'Libertador',              'Tocuyito',     'Monumento Campo de Carabobo'),
    ('MODELO3D-FLOR-VENEZUELA',          10.068400, -69.283600, 3.50, 210.00, 10.00, 0.00, 35.00, 1.300, 'Lara',                   'Iribarren',               'Catedral',     'Flor de Venezuela'),
    ('MODELO3D-SALTO-ANGEL-AR',           5.970100, -62.536200, 5.00, 315.00, -5.00, 0.00, 80.00, 2.500, 'Bolívar',                'Gran Sabana',             'Santa Elena de Uairén', 'Mirador Salto Ángel (Kerepacupai Vená)')
) AS v (id_recurso_tridimensional, latitud, longitud, altitud,
            azimut, inclinacion, rotacion, radio_activacion, escala,
            nombre_estado, nombre_municipio, nombre_parroquia, nombre_hito)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN parroquia p ON (p.id_estado, p.id_municipio) = (m.id_estado, m.id_municipio)
     AND p.nombre_parroquia = v.nombre_parroquia
JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia) = (p.id_estado, p.id_municipio, p.id_parroquia)
     AND h.nombre_hito = v.nombre_hito
ON CONFLICT (id_recurso_tridimensional) DO NOTHING;

-- ============================================================================
-- 7. RUTAS TURÍSTICAS (R7) + ESPECIALIZACIONES FIJA (R8) Y DINÁMICA (R9/R10)
-- ============================================================================
INSERT INTO ruta (id_estado, id_municipio, nombre_ruta, duracion_estimada, nivel_dificultad, mejor_horario_inicio)
SELECT m.id_estado, m.id_municipio, v.nombre_ruta, v.duracion_estimada,
       v.nivel_dificultad, v.mejor_horario_inicio::TIME
FROM (VALUES
    ('Dependencias Federales', 'Archipiélago Los Roques', 'Ruta Insular Los Roques',           240, 'bajo',  '08:30'),
    ('Aragua',                 'Tovar',                   'Ruta de Montaña y Haciendas',       330, 'medio', '08:00'),
    ('Miranda',                'Baruta',                  'Ruta Cultural de Baruta',           180, 'bajo',  '09:30'),
    ('Distrito Capital',       'Libertador',              'Ruta de los Museos y Teleférico',   260, 'medio', '09:00'),
    ('Bolívar',                'Gran Sabana',             'Ruta de la Gran Sabana',            480, 'alto',  '07:00'),
    ('Carabobo',               'Libertador',              'Ruta Histórica de Carabobo',        210, 'bajo',  '08:30'),
    ('Lara',                   'Iribarren',               'Ruta de la Fe y Arquitectura',      190, 'bajo',  '09:00'),
    ('Nueva Esparta',          'Maneiro',                 'Ruta Insular de Margarita',         240, 'bajo',  '08:30'),
    ('Aragua',                 'Tovar',                   'Mi Escapada a la Colonia Tovar',    200, 'bajo',  '10:00')
) AS v (nombre_estado, nombre_municipio, nombre_ruta, duracion_estimada, nivel_dificultad, mejor_horario_inicio)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
ON CONFLICT (id_estado, id_municipio, nombre_ruta) DO NOTHING;

-- R8 RUTA_FIJA
INSERT INTO ruta_fija (id_estado, id_municipio, id_ruta, guia_curador)
SELECT r.id_estado, r.id_municipio, r.id_ruta, v.guia_curador
FROM (VALUES
    ('Dependencias Federales', 'Archipiélago Los Roques', 'Ruta Insular Los Roques',         'Instituto Nacional de Parques'),
    ('Aragua',                 'Tovar',                   'Ruta de Montaña y Haciendas',     'Asociación Turística Colonia Tovar'),
    ('Miranda',                'Baruta',                  'Ruta Cultural de Baruta',         'Fundación Hacienda La Trinidad'),
    ('Distrito Capital',       'Libertador',              'Ruta de los Museos y Teleférico', 'Red de Museos de Caracas'),
    ('Bolívar',                'Gran Sabana',             'Ruta de la Gran Sabana',          'Ecoturismo Pemón Canaima'),
    ('Carabobo',               'Libertador',              'Ruta Histórica de Carabobo',      'Academia de Historia de Carabobo'),
    ('Lara',                   'Iribarren',               'Ruta de la Fe y Arquitectura',    'Corporación de Turismo de Lara'),
    ('Nueva Esparta',          'Maneiro',                 'Ruta Insular de Margarita',       'Instituto de Cultura de Nueva Esparta')
) AS v (nombre_estado, nombre_municipio, nombre_ruta, guia_curador)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN ruta r ON (r.id_estado, r.id_municipio) = (m.id_estado, m.id_municipio)
     AND r.nombre_ruta = v.nombre_ruta
ON CONFLICT (id_estado, id_municipio, id_ruta) DO NOTHING;

-- R9 RUTA_DINAMICA
INSERT INTO ruta_dinamica (id_estado, id_municipio, id_ruta, id_visitante)
SELECT r.id_estado, r.id_municipio, r.id_ruta, vis.id_visitante
FROM (VALUES
    ('Aragua', 'Tovar', 'Mi Escapada a la Colonia Tovar', 'cédula', '18456321')
) AS v (nombre_estado, nombre_municipio, nombre_ruta, tipo_doc, nro_doc)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN ruta r ON (r.id_estado, r.id_municipio) = (m.id_estado, m.id_municipio)
     AND r.nombre_ruta = v.nombre_ruta
JOIN visitante vis ON vis.tipo_doc_visitante = v.tipo_doc AND vis.nro_doc_visitante = v.nro_doc
ON CONFLICT (id_estado, id_municipio, id_ruta) DO NOTHING;

-- R10 RUTA_DINAMICA_PREFERENCIAS
INSERT INTO ruta_dinamica_preferencias (id_estado, id_municipio, id_ruta, preferencias_de_transporte)
SELECT r.id_estado, r.id_municipio, r.id_ruta, v.pref
FROM (VALUES
    ('Aragua', 'Tovar', 'Mi Escapada a la Colonia Tovar', 'a pie'),
    ('Aragua', 'Tovar', 'Mi Escapada a la Colonia Tovar', 'vehículo adaptado')
) AS v (nombre_estado, nombre_municipio, nombre_ruta, pref)
JOIN estado e ON e.nombre_estado = v.nombre_estado
JOIN municipio m ON m.id_estado = e.id_estado AND m.nombre_municipio = v.nombre_municipio
JOIN ruta r ON (r.id_estado, r.id_municipio) = (m.id_estado, m.id_municipio)
     AND r.nombre_ruta = v.nombre_ruta
ON CONFLICT (id_estado, id_municipio, id_ruta, preferencias_de_transporte) DO NOTHING;

-- ============================================================================
-- 8. INCLUYE (R11): itinerarios conectando los hitos en orden
-- ============================================================================
INSERT INTO incluye (
    id_estado_ruta, id_municipio_ruta, id_ruta,
    id_estado_hito, id_municipio_hito, id_parroquia, id_hito, orden_recorrido
)
SELECT r.id_estado, r.id_municipio, r.id_ruta,
       h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito, v.orden
FROM (VALUES
    ('Dependencias Federales', 'Archipiélago Los Roques', 'Ruta Insular Los Roques',
     'Dependencias Federales', 'Archipiélago Los Roques', 'Gran Roque', 'Virgen de los Roques', 1),
    ('Dependencias Federales', 'Archipiélago Los Roques', 'Ruta Insular Los Roques',
     'Dependencias Federales', 'Archipiélago Los Roques', 'Gran Roque', 'Cayo Franciskí', 2),

    ('Aragua', 'Tovar', 'Ruta de Montaña y Haciendas',
     'Aragua', 'Tovar', 'Tovar', 'La Colonia Tovar', 1),
    ('Aragua', 'Tovar', 'Ruta de Montaña y Haciendas',
     'Aragua', 'Tovar', 'Tovar', 'Iglesia San Nicolás de Bari', 2),
    ('Aragua', 'Tovar', 'Ruta de Montaña y Haciendas',
     'Aragua', 'José Rafael Revenga', 'El Consejo', 'Hacienda Santa Teresa', 3),

    ('Miranda', 'Baruta', 'Ruta Cultural de Baruta',
     'Miranda', 'Baruta', 'Baruta', 'Plaza Bolívar de Baruta', 1),
    ('Miranda', 'Baruta', 'Ruta Cultural de Baruta',
     'Miranda', 'Baruta', 'Baruta', 'Hacienda La Trinidad Parque Cultural', 2),
    ('Miranda', 'Baruta', 'Ruta Cultural de Baruta',
     'Miranda', 'El Hatillo', 'El Hatillo', 'Casco Histórico de El Hatillo', 3),

    ('Distrito Capital', 'Libertador', 'Ruta de los Museos y Teleférico',
     'Distrito Capital', 'Libertador', 'San Agustín', 'Museo de Arte Contemporáneo de Caracas', 1),
    ('Distrito Capital', 'Libertador', 'Ruta de los Museos y Teleférico',
     'Distrito Capital', 'Libertador', 'San Agustín', 'Teatro Teresa Carreño', 2),
    ('Distrito Capital', 'Libertador', 'Ruta de los Museos y Teleférico',
     'Distrito Capital', 'Libertador', 'El Recreo', 'Teleférico Warairarepano (Maripérez)', 3),

    ('Aragua', 'Tovar', 'Mi Escapada a la Colonia Tovar',
     'Aragua', 'Tovar', 'Tovar', 'La Colonia Tovar', 1),
    ('Aragua', 'Tovar', 'Mi Escapada a la Colonia Tovar',
     'Aragua', 'José Rafael Revenga', 'El Consejo', 'Hacienda Santa Teresa', 2),

    ('Lara', 'Iribarren', 'Ruta de la Fe y Arquitectura',
     'Lara', 'Iribarren', 'Santa Rosa', 'Monumento a la Divina Pastora', 1),
    ('Lara', 'Iribarren', 'Ruta de la Fe y Arquitectura',
     'Lara', 'Iribarren', 'Catedral', 'Flor de Venezuela', 2),

    ('Nueva Esparta', 'Maneiro', 'Ruta Insular de Margarita',
     'Nueva Esparta', 'Maneiro', 'Aguirre', 'Castillo San Carlos de Borromeo', 1),
    ('Nueva Esparta', 'Maneiro', 'Ruta Insular de Margarita',
     'Nueva Esparta', 'García', 'El Valle del Espíritu Santo', 'Basílica Menor Nuestra Señora del Valle', 2)
) AS v (er_nom, mr_nom, ruta_nom, eh_nom, mh_nom, ph_nom, hito_nom, orden)
JOIN estado er ON er.nombre_estado = v.er_nom
JOIN municipio mr ON mr.id_estado = er.id_estado AND mr.nombre_municipio = v.mr_nom
JOIN ruta r ON (r.id_estado, r.id_municipio) = (mr.id_estado, mr.id_municipio)
     AND r.nombre_ruta = v.ruta_nom
JOIN estado eh ON eh.nombre_estado = v.eh_nom
JOIN municipio mh ON mh.id_estado = eh.id_estado AND mh.nombre_municipio = v.mh_nom
JOIN parroquia ph ON (ph.id_estado, ph.id_municipio) = (mh.id_estado, mh.id_municipio)
     AND ph.nombre_parroquia = v.ph_nom
JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia) = (ph.id_estado, ph.id_municipio, ph.id_parroquia)
     AND h.nombre_hito = v.hito_nom
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 9. ENCABEZA (R12) Y COMPLETA (R13)
-- ============================================================================
INSERT INTO encabeza (id_guia, id_estado, id_municipio, id_ruta)
SELECT g.id_guia, r.id_estado, r.id_municipio, r.id_ruta
FROM (VALUES
    ('RTN-0012345', 'LIC-2019-0456', 'Miranda',                'Baruta',                  'Ruta Cultural de Baruta'),
    ('RTN-0023456', 'LIC-2018-0789', 'Aragua',                 'Tovar',                   'Ruta de Montaña y Haciendas'),
    ('RTN-0034567', 'LIC-2021-0123', 'Dependencias Federales', 'Archipiélago Los Roques', 'Ruta Insular Los Roques')
) AS v (nro_rtn, licencia, er_nom, mr_nom, ruta_nom)
JOIN guia g ON g.nro_rtn = v.nro_rtn AND g.licencia = v.licencia
JOIN estado er ON er.nombre_estado = v.er_nom
JOIN municipio mr ON mr.id_estado = er.id_estado AND mr.nombre_municipio = v.mr_nom
JOIN ruta r ON (r.id_estado, r.id_municipio) = (mr.id_estado, mr.id_municipio)
     AND r.nombre_ruta = v.ruta_nom
ON CONFLICT DO NOTHING;

INSERT INTO completa (id_visitante, id_estado, id_municipio, id_ruta, fecha_hora_inicio, fecha_hora_fin)
SELECT vis.id_visitante, r.id_estado, r.id_municipio, r.id_ruta,
       v.inicio::TIMESTAMP, v.fin::TIMESTAMP
FROM (VALUES
    ('cédula',    '18456321', 'Miranda',                'Baruta',                  'Ruta Cultural de Baruta',         '2026-11-10 09:30:00', '2026-11-10 12:15:00'),
    ('cédula',    '21789456', 'Aragua',                 'Tovar',                   'Ruta de Montaña y Haciendas',     '2026-11-12 08:15:00', '2026-11-12 13:45:00'),
    ('pasaporte', '12345678', 'Dependencias Federales', 'Archipiélago Los Roques', 'Ruta Insular Los Roques',         '2026-11-15 08:45:00', '2026-11-15 12:30:00'),
    ('cédula',    '24123987', 'Distrito Capital',       'Libertador',              'Ruta de los Museos y Teleférico', '2026-11-20 09:10:00', NULL)
) AS v (tipo_doc, nro_doc, er_nom, mr_nom, ruta_nom, inicio, fin)
JOIN visitante vis ON vis.tipo_doc_visitante = v.tipo_doc AND vis.nro_doc_visitante = v.nro_doc
JOIN estado er ON er.nombre_estado = v.er_nom
JOIN municipio mr ON mr.id_estado = er.id_estado AND mr.nombre_municipio = v.mr_nom
JOIN ruta r ON (r.id_estado, r.id_municipio) = (mr.id_estado, mr.id_municipio)
     AND r.nombre_ruta = v.ruta_nom
ON CONFLICT (id_visitante, id_estado, id_municipio, id_ruta, fecha_hora_inicio) DO NOTHING;

INSERT INTO visitante (tipo_doc_visitante, nro_doc_visitante, nombres_visitante, apellidos_visitante, pais_de_origen,
                       idioma_nativo, grupo_sanguineo, accesibilidad_visitante, telefono_visitante)
SELECT CASE WHEN i % 6 = 0 THEN 'pasaporte' ELSE 'cédula' END,
       CASE WHEN i % 6 = 0 THEN 'PA00' || lpad((7000 + i)::text, 4, '0') ELSE (26000000 + i)::text END,
       x.n[i % 12 + 1], x.a[(i * 5) % 12 + 1],
       CASE WHEN i % 6 = 0 THEN (ARRAY['Colombia', 'España', 'Italia', 'Chile'])[(i / 6) % 4 + 1] ELSE 'Venezuela' END,
       CASE WHEN i % 12 = 0 THEN 'inglés' ELSE 'español' END,
       (ARRAY['O+', 'A+', 'B+', 'O-', 'AB+', 'A-'])[i % 6 + 1],
       (ARRAY['Ninguna', 'Ninguna', 'Movilidad reducida', 'Ninguna', 'Discapacidad visual', 'Ninguna'])[i % 6 + 1],
       '0414-' || lpad((5500000 + i * 137)::text, 7, '0')
  FROM generate_series(1, 24) i,
       LATERAL (SELECT ARRAY['María', 'José', 'Carlos', 'Andreína', 'Luis', 'Yusmary', 'Pedro', 'Gabriela', 'Rafael', 'Daniela', 'Miguel', 'Valentina'] AS n,
                       ARRAY['Rodríguez', 'González', 'Pérez', 'Hernández', 'Martínez', 'Ramírez', 'Mendoza', 'Salazar', 'Rojas', 'Figueroa', 'Silva', 'Contreras'] AS a) x
ON CONFLICT DO NOTHING;

INSERT INTO completa (id_visitante, id_estado, id_municipio, id_ruta, fecha_hora_inicio, fecha_hora_fin)
SELECT v.id_visitante, r.id_estado, r.id_municipio, r.id_ruta, t.ts, t.ts + make_interval(mins => r.duracion_estimada)
  FROM visitante v
  JOIN ruta r ON (v.id_visitante + r.id_ruta) % 3 = 0
 CROSS JOIN LATERAL (SELECT timestamp '2026-09-01 08:00'
                            + ((v.id_visitante * 7 + r.id_ruta * 11) % 80) * interval '1 day'
                            + (r.id_ruta % 4) * interval '1 hour' AS ts) t
 WHERE v.nro_doc_visitante ~ '^(26[0-9]{6}|PA00[0-9]{4})$'
ON CONFLICT DO NOTHING;

INSERT INTO pasa_por (id_visitante, id_estado, id_municipio, id_parroquia, id_hito, fecha_hora_paso)
SELECT c.id_visitante, i.id_estado_hito, i.id_municipio_hito, i.id_parroquia, i.id_hito,
       c.fecha_hora_inicio + (i.orden_recorrido - 1) * (c.fecha_hora_fin - c.fecha_hora_inicio) / n.k::float8
  FROM completa c
  JOIN visitante v ON v.id_visitante = c.id_visitante AND v.nro_doc_visitante ~ '^(26[0-9]{6}|PA00[0-9]{4})$'
  JOIN incluye i ON (i.id_estado_ruta, i.id_municipio_ruta, i.id_ruta) = (c.id_estado, c.id_municipio, c.id_ruta)
 CROSS JOIN LATERAL (SELECT count(*) AS k FROM incluye x
                      WHERE (x.id_estado_ruta, x.id_municipio_ruta, x.id_ruta) = (c.id_estado, c.id_municipio, c.id_ruta)) n
ON CONFLICT DO NOTHING;

INSERT INTO evaluacion (codigo_resena, calificacion, seguridad_percibida, fecha_emision, opinion, marca_verificada_recorr,
                        id_visitante, id_estado_ruta, id_municipio_ruta, id_ruta)
SELECT 'RES-' || lpad((100 + row_number() OVER (ORDER BY c.id_visitante, c.id_ruta))::text, 4, '0'),
       (ARRAY[3, 3, 4, 4, 4, 5, 5])[(c.id_visitante + c.id_ruta * 3) % 7 + 1],
       (ARRAY[3, 4, 4, 4, 5, 5, 5])[(c.id_visitante * 2 + c.id_ruta) % 7 + 1],
       c.fecha_hora_fin::date + 1,
       (ARRAY['Recorrido bien organizado y con buena señalización.', 'Los hitos se disfrutan mucho; conviene llevar agua.',
              'Excelente para ir en familia, tramos cómodos.', 'Muy buena narración histórica del guía.',
              'Algunos tramos requieren calzado adecuado.', 'Seguro durante el día; recomiendo salir temprano.'])[(c.id_visitante + c.id_ruta) % 6 + 1],
       TRUE, c.id_visitante, c.id_estado, c.id_municipio, c.id_ruta
  FROM completa c
  JOIN visitante v ON v.id_visitante = c.id_visitante AND v.nro_doc_visitante ~ '^(26[0-9]{6}|PA00[0-9]{4})$'
 WHERE (c.id_visitante * 3 + c.id_ruta) % 5 < 3
ON CONFLICT DO NOTHING;

INSERT INTO incidencia (fecha_deteccion, hora_deteccion, fecha_estimada_resolucion, narrativa, estado_incidencia, nivel_de_severidad,
                        id_reportante, id_estado, id_municipio, id_parroquia, id_hito,
                        rif_institucion_verifica, fecha_de_verificacion, rif_institucion_cierra, fecha_cierre)
SELECT d.f, time '08:30' + (h.k % 6) * interval '1 hour',
       CASE e.s WHEN 'activo' THEN date '2026-12-20' + h.k::int ELSE d.f + 15 END,
       (ARRAY['Trabajos de restauración que limitan el acceso.', 'Falla del suministro eléctrico en el recinto.',
              'Derrumbe parcial en el sendero de acceso.', 'Cierre temporal por manifestación en la zona.',
              'Deterioro de la señalización del hito.'])[h.k % 5 + 1],
       e.s, (ARRAY['bajo', 'medio', 'crítico'])[h.k % 3 + 1],
       rp.ids[1 + h.k % cardinality(rp.ids)], h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito,
       CASE WHEN e.s = 'preliminar' THEN NULL ELSE ins.rif END, CASE WHEN e.s = 'preliminar' THEN NULL ELSE d.f + 1 END,
       CASE WHEN e.s = 'resuelto' THEN ins.rif END, CASE WHEN e.s = 'resuelto' THEN d.f + 6 END
  FROM (SELECT *, row_number() OVER (ORDER BY id_estado, id_municipio, id_parroquia, id_hito) AS k FROM hito) h
 CROSS JOIN LATERAL (SELECT date '2026-10-01' + h.k::int AS f) d
 CROSS JOIN LATERAL (SELECT (ARRAY['preliminar', 'activo', 'resuelto'])[(h.k / 2) % 3 + 1] AS s) e
 CROSS JOIN (SELECT array_agg(id_reportante ORDER BY id_reportante) AS ids FROM reportante) rp
 CROSS JOIN (SELECT min(rif_institucion) AS rif FROM institucion) ins
 WHERE h.k % 2 = 0 AND h.k <= 16
   AND NOT EXISTS (SELECT 1 FROM incidencia x WHERE x.fecha_deteccion = d.f AND x.id_hito = h.id_hito);

COMMIT;

-- ----------------------------------------------------------------------------
-- ARCHIVO: database/14_triggers_andres.sql
-- ----------------------------------------------------------------------------
-- 14_triggers_andres.sql | Autor: Andrés E. Gil B. (C.I. 29.851.688) | Equipo 9 - RutasVenezuela (ERE V1.1)
-- Automatización PL/pgSQL para el Bloque 3 (R26-R36):
--   1. Categoría REPORTANTE (R26): exclusividad entre VISITANTE, GUIA e INSTITUCION.
--   2. INCIDENCIA (R33): RI1, RI2, RI4, RI4b, RF-68, RF-70..RF-74 + procedimientos institucionales.
--   3. EVALUACION (R34): RV2, RV2b, RV3, RF-75.
--   4. CREDENCIAL_DE_ACCESO y ACCEDE_A (R35-R36): RX5, RC3, RC4, participación total (1,n), RF-64..RF-67.
--   5. Comentarios de trazabilidad académica.
--
-- NOTA: Ejecutar después de 00..13. Este archivo está en UTF-8 sin BOM y envuelto en BEGIN ... COMMIT.

SET client_encoding TO 'UTF8';

BEGIN;

-- ============================================================================
-- SECCIÓN 1: CATEGORÍA REPORTANTE (R26) — EXCLUSIVIDAD ENTRE SUPERCLASES
-- Autor: Andrés E. Gil B. | Cobertura: R26 (Categorización ∪ visitante / guia / institucion)
-- ============================================================================

CREATE OR REPLACE FUNCTION fn_andres_reportante_exclusivo()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_colision BOOLEAN := FALSE;
BEGIN
    IF NEW.id_reportante IS NULL THEN
        RETURN NEW;
    END IF;

    IF TG_TABLE_NAME = 'visitante' THEN
        v_colision := EXISTS (SELECT 1 FROM guia g WHERE g.id_reportante = NEW.id_reportante)
                   OR EXISTS (SELECT 1 FROM institucion i WHERE i.id_reportante = NEW.id_reportante);
    ELSIF TG_TABLE_NAME = 'guia' THEN
        v_colision := EXISTS (SELECT 1 FROM visitante v WHERE v.id_reportante = NEW.id_reportante)
                   OR EXISTS (SELECT 1 FROM institucion i WHERE i.id_reportante = NEW.id_reportante);
    ELSIF TG_TABLE_NAME = 'institucion' THEN
        v_colision := EXISTS (SELECT 1 FROM visitante v WHERE v.id_reportante = NEW.id_reportante)
                   OR EXISTS (SELECT 1 FROM guia g WHERE g.id_reportante = NEW.id_reportante);
    END IF;

    IF v_colision THEN
        RAISE EXCEPTION 'R26: El id_reportante % ya está asignado a otro tipo de actor (visitante, guía o institución).', NEW.id_reportante;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_andres_visitante_reportante_exclusivo ON visitante;
CREATE TRIGGER trg_andres_visitante_reportante_exclusivo
BEFORE INSERT OR UPDATE OF id_reportante ON visitante
FOR EACH ROW
EXECUTE FUNCTION fn_andres_reportante_exclusivo();

DROP TRIGGER IF EXISTS trg_andres_guia_reportante_exclusivo ON guia;
CREATE TRIGGER trg_andres_guia_reportante_exclusivo
BEFORE INSERT OR UPDATE OF id_reportante ON guia
FOR EACH ROW
EXECUTE FUNCTION fn_andres_reportante_exclusivo();

DROP TRIGGER IF EXISTS trg_andres_institucion_reportante_exclusivo ON institucion;
CREATE TRIGGER trg_andres_institucion_reportante_exclusivo
BEFORE INSERT OR UPDATE OF id_reportante ON institucion
FOR EACH ROW
EXECUTE FUNCTION fn_andres_reportante_exclusivo();


-- ============================================================================
-- SECCIÓN 2: INCIDENCIAS (R33) — RI1, RI2, RI4, RI4b, RF-68, RF-70..RF-74
-- Autor: Andrés E. Gil B. | Cobertura: R33, RI1, RI2, RI4, RI4b, RI5, RI7, RF-68..RF-74
-- ============================================================================

CREATE OR REPLACE FUNCTION fn_andres_validar_incidencia()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_es_institucion BOOLEAN;
    v_es_usuario     BOOLEAN;
    v_fecha_limite   DATE;
BEGIN
    v_es_institucion := EXISTS (
        SELECT 1 FROM institucion i WHERE i.id_reportante = NEW.id_reportante
    );
    v_es_usuario := EXISTS (
        SELECT 1 FROM visitante v WHERE v.id_reportante = NEW.id_reportante
    ) OR EXISTS (
        SELECT 1 FROM guia g WHERE g.id_reportante = NEW.id_reportante
    );

    IF NOT v_es_institucion AND NOT v_es_usuario THEN
        RAISE EXCEPTION 'R26: El reportante % no corresponde a ningún visitante, guía ni institución registrada.', NEW.id_reportante;
    END IF;

    IF NEW.fecha_deteccion > CURRENT_DATE THEN
        RAISE EXCEPTION 'RI1: La fecha de detección (%) no puede ser superior a la fecha actual (%).',
            NEW.fecha_deteccion, CURRENT_DATE;
    END IF;

    -- RI1 y RI2: estado inicial según tipo de reportante y exigencia de verificación institucional
    IF NOT v_es_institucion THEN
        IF NEW.estado_incidencia = 'preliminar' AND NEW.rif_institucion_verifica IS NOT NULL THEN
            RAISE EXCEPTION 'RI1: Una incidencia en estado preliminar no puede tener institución verificadora asignada.';
        END IF;

        IF NEW.estado_incidencia IN ('activo', 'vencido', 'resuelto', 'rechazado')
           AND NEW.rif_institucion_verifica IS NULL THEN
            RAISE EXCEPTION 'RI2: Toda incidencia reportada por un visitante o guía requiere verificación institucional (rif_institucion_verifica) para pasar al estado %.', NEW.estado_incidencia;
        END IF;
    ELSE
        IF NEW.estado_incidencia = 'preliminar' THEN
            RAISE EXCEPTION 'RI1: Una incidencia reportada directamente por una institución nace en estado activo, no preliminar.';
        END IF;
    END IF;

    -- RI4 y RI4b: vigencia de incidencias activas vs. vencidas
    v_fecha_limite := COALESCE(NEW.fecha_prorroga, NEW.fecha_estimada_resolucion);

    IF NEW.estado_incidencia = 'activo' AND v_fecha_limite < CURRENT_DATE THEN
        RAISE EXCEPTION 'RI4: La incidencia no puede mantenerse activa porque superó su fecha límite de resolución (%).', v_fecha_limite;
    END IF;

    IF NEW.estado_incidencia = 'vencido'
       AND (v_fecha_limite >= CURRENT_DATE OR NEW.rif_institucion_cierra IS NOT NULL) THEN
        RAISE EXCEPTION 'RI4b: Una incidencia solo puede estar vencida si superó su fecha límite (%) y no tiene cierre institucional.', v_fecha_limite;
    END IF;

    -- Reglas de transición y protección post-preliminar en UPDATE (RF-70, RF-72)
    IF TG_OP = 'UPDATE' THEN
        IF OLD.estado_incidencia IN ('resuelto', 'rechazado')
           AND NEW.estado_incidencia IS DISTINCT FROM OLD.estado_incidencia THEN
            RAISE EXCEPTION 'RI2/RI5: La incidencia % se encuentra en estado terminal (%) y no puede cambiar de estado.', OLD.nro_de_reporte, OLD.estado_incidencia;
        END IF;

        IF OLD.estado_incidencia <> 'preliminar' AND NEW.estado_incidencia = 'preliminar' THEN
            RAISE EXCEPTION 'RI2: Una incidencia verificada o cerrada (%) no puede retroceder a estado preliminar.', OLD.nro_de_reporte;
        END IF;

        IF OLD.estado_incidencia <> 'preliminar' AND (
               NEW.id_reportante IS DISTINCT FROM OLD.id_reportante
            OR NEW.fecha_deteccion IS DISTINCT FROM OLD.fecha_deteccion
            OR NEW.hora_deteccion IS DISTINCT FROM OLD.hora_deteccion
            OR NEW.id_estado IS DISTINCT FROM OLD.id_estado
            OR NEW.id_municipio IS DISTINCT FROM OLD.id_municipio
            OR NEW.id_parroquia IS DISTINCT FROM OLD.id_parroquia
            OR NEW.id_hito IS DISTINCT FROM OLD.id_hito
            OR NEW.id_via IS DISTINCT FROM OLD.id_via
        ) THEN
            RAISE EXCEPTION 'RF-70: Solo se puede modificar el elemento afectado o los datos de detección mientras la incidencia esté en estado preliminar.';
        END IF;
    END IF;

    IF NEW.fecha_prorroga IS NOT NULL AND NEW.estado_incidencia IN ('preliminar', 'rechazado') THEN
        RAISE EXCEPTION 'RF-72: Solo se puede registrar prórroga sobre incidencias verificadas (activo, vencido o resuelto).';
    END IF;

    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION fn_andres_bloquear_delete_incidencia()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
    IF OLD.estado_incidencia <> 'preliminar' THEN
        RAISE EXCEPTION 'RF-74: Solo se pueden retirar incidencias en estado preliminar (el reporte % está en estado %).', OLD.nro_de_reporte, OLD.estado_incidencia;
    END IF;
    RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_andres_validar_incidencia ON incidencia;
CREATE TRIGGER trg_andres_validar_incidencia
BEFORE INSERT OR UPDATE ON incidencia
FOR EACH ROW
EXECUTE FUNCTION fn_andres_validar_incidencia();

DROP TRIGGER IF EXISTS trg_andres_bloquear_delete_incidencia ON incidencia;
CREATE TRIGGER trg_andres_bloquear_delete_incidencia
BEFORE DELETE ON incidencia
FOR EACH ROW
EXECUTE FUNCTION fn_andres_bloquear_delete_incidencia();

-- Procedimiento RF-71 / RI2: Verificar o rechazar incidencia preliminar con bloqueo de fila
CREATE OR REPLACE PROCEDURE sp_andres_verificar_incidencia(
    p_nro_reporte        INTEGER,
    p_rif_institucion    VARCHAR,
    p_aprobar            BOOLEAN,
    p_severidad          VARCHAR DEFAULT NULL,
    p_fecha_verificacion DATE DEFAULT CURRENT_DATE
)
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_incidencia incidencia%ROWTYPE;
BEGIN
    SELECT *
    INTO v_incidencia
    FROM incidencia
    WHERE nro_de_reporte = p_nro_reporte
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'RF-71: No existe la incidencia N.º %.', p_nro_reporte;
    END IF;

    IF v_incidencia.estado_incidencia <> 'preliminar' THEN
        RAISE EXCEPTION 'RF-71: La incidencia % está en estado % y solo las preliminares pueden verificarse.', p_nro_reporte, v_incidencia.estado_incidencia;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM institucion i WHERE i.rif_institucion = p_rif_institucion) THEN
        RAISE EXCEPTION 'RI2: La institución con RIF % no existe.', p_rif_institucion;
    END IF;

    UPDATE incidencia
    SET estado_incidencia        = CASE WHEN p_aprobar THEN 'activo' ELSE 'rechazado' END,
        nivel_de_severidad       = COALESCE(p_severidad, nivel_de_severidad),
        rif_institucion_verifica = p_rif_institucion,
        fecha_de_verificacion    = COALESCE(p_fecha_verificacion, CURRENT_DATE)
    WHERE nro_de_reporte = p_nro_reporte;
END;
$$;

-- Procedimiento RF-72 / RI7: Conceder prórroga a incidencia activa o vencida (reactivándola si extiende plazo)
CREATE OR REPLACE PROCEDURE sp_andres_prorrogar_incidencia(
    p_nro_reporte   INTEGER,
    p_fecha_prorroga DATE,
    p_justificacion VARCHAR
)
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_incidencia incidencia%ROWTYPE;
BEGIN
    SELECT *
    INTO v_incidencia
    FROM incidencia
    WHERE nro_de_reporte = p_nro_reporte
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'RF-72: No existe la incidencia N.º %.', p_nro_reporte;
    END IF;

    IF v_incidencia.estado_incidencia NOT IN ('activo', 'vencido') THEN
        RAISE EXCEPTION 'RF-72: Solo se puede conceder prórroga a incidencias activas o vencidas (estado actual: %).', v_incidencia.estado_incidencia;
    END IF;

    IF p_fecha_prorroga IS NULL OR p_justificacion IS NULL OR BTRIM(p_justificacion) = '' THEN
        RAISE EXCEPTION 'RI7: Toda prórroga requiere fecha_prorroga y justificacion_prorroga no vacías.';
    END IF;

    IF p_fecha_prorroga <= v_incidencia.fecha_estimada_resolucion THEN
        RAISE EXCEPTION 'RI7: La fecha de prórroga (%) debe ser posterior a la fecha estimada de resolución (%).', p_fecha_prorroga, v_incidencia.fecha_estimada_resolucion;
    END IF;

    IF p_fecha_prorroga < CURRENT_DATE THEN
        RAISE EXCEPTION 'RI4: La nueva fecha de prórroga (%) no puede estar vencida respecto a hoy (%).', p_fecha_prorroga, CURRENT_DATE;
    END IF;

    UPDATE incidencia
    SET fecha_prorroga         = p_fecha_prorroga,
        justificacion_prorroga = BTRIM(p_justificacion),
        estado_incidencia      = 'activo'
    WHERE nro_de_reporte = p_nro_reporte;
END;
$$;

-- Procedimiento RF-73 / RI5: Cerrar formalmente una incidencia activa o vencida
CREATE OR REPLACE PROCEDURE sp_andres_cerrar_incidencia(
    p_nro_reporte     INTEGER,
    p_rif_institucion VARCHAR,
    p_fecha_cierre    DATE DEFAULT CURRENT_DATE
)
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_incidencia incidencia%ROWTYPE;
BEGIN
    SELECT *
    INTO v_incidencia
    FROM incidencia
    WHERE nro_de_reporte = p_nro_reporte
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'RF-73: No existe la incidencia N.º %.', p_nro_reporte;
    END IF;

    IF v_incidencia.estado_incidencia NOT IN ('activo', 'vencido') THEN
        RAISE EXCEPTION 'RF-73: La incidencia % debe estar en estado activo o vencido para cerrarse (estado actual: %).', p_nro_reporte, v_incidencia.estado_incidencia;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM institucion i WHERE i.rif_institucion = p_rif_institucion) THEN
        RAISE EXCEPTION 'RI5: La institución con RIF % no existe.', p_rif_institucion;
    END IF;

    UPDATE incidencia
    SET estado_incidencia      = 'resuelto',
        rif_institucion_cierra = p_rif_institucion,
        fecha_cierre           = COALESCE(p_fecha_cierre, CURRENT_DATE)
    WHERE nro_de_reporte = p_nro_reporte;
END;
$$;

-- Función RI4b: Vencimiento automático de incidencias activas sin cierre institucional cuya fecha límite expiró
CREATE OR REPLACE FUNCTION fn_andres_vencer_incidencias()
RETURNS INTEGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_actualizadas INTEGER := 0;
BEGIN
    UPDATE incidencia
    SET estado_incidencia = 'vencido'
    WHERE estado_incidencia = 'activo'
      AND rif_institucion_cierra IS NULL
      AND COALESCE(fecha_prorroga, fecha_estimada_resolucion) < CURRENT_DATE;

    GET DIAGNOSTICS v_actualizadas = ROW_COUNT;
    RETURN v_actualizadas;
END;
$$;


-- ============================================================================
-- SECCIÓN 3: EVALUACIONES (R34) — RV2, RV2b, RV3, RF-75
-- Autor: Andrés E. Gil B. | Cobertura: R34, RV1, RV2, RV2b, RV3, RF-75
-- ============================================================================

CREATE OR REPLACE FUNCTION fn_andres_validar_evaluacion()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_verificado BOOLEAN := FALSE;
BEGIN
    IF NEW.id_ruta IS NOT NULL THEN
        -- RV2: El visitante completó la ruta en COMPLETA en o antes de la fecha de emisión
        v_verificado := EXISTS (
            SELECT 1
            FROM completa c
            WHERE c.id_visitante = NEW.id_visitante
              AND c.id_estado    = NEW.id_estado_ruta
              AND c.id_municipio = NEW.id_municipio_ruta
              AND c.id_ruta      = NEW.id_ruta
              AND c.fecha_hora_fin IS NOT NULL
              AND c.fecha_hora_fin::DATE <= NEW.fecha_emision
        );

        IF NOT v_verificado THEN
            RAISE EXCEPTION 'RV2: El visitante % no ha completado la ruta (%, %, %) en o antes del %.',
                NEW.id_visitante, NEW.id_estado_ruta, NEW.id_municipio_ruta, NEW.id_ruta, NEW.fecha_emision;
        END IF;
    ELSIF NEW.id_hito IS NOT NULL THEN
        -- RV2b: El visitante registró su paso por el hito en PASA_POR en o antes de la fecha de emisión
        v_verificado := EXISTS (
            SELECT 1
            FROM pasa_por p
            WHERE p.id_visitante = NEW.id_visitante
              AND p.id_estado    = NEW.id_estado_hito
              AND p.id_municipio = NEW.id_municipio_hito
              AND p.id_parroquia = NEW.id_parroquia
              AND p.id_hito      = NEW.id_hito
              AND p.fecha_hora_paso::DATE <= NEW.fecha_emision
        );

        IF NOT v_verificado THEN
            RAISE EXCEPTION 'RV2b: El visitante % no registra paso por el hito (%, %, %, %) en o antes del %.',
                NEW.id_visitante, NEW.id_estado_hito, NEW.id_municipio_hito, NEW.id_parroquia, NEW.id_hito, NEW.fecha_emision;
        END IF;
    END IF;

    -- RV3: Marca verificada garantizada tras superar RV2 / RV2b
    NEW.marca_verificada_recorr := TRUE;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_andres_validar_evaluacion ON evaluacion;
CREATE TRIGGER trg_andres_validar_evaluacion
BEFORE INSERT OR UPDATE ON evaluacion
FOR EACH ROW
EXECUTE FUNCTION fn_andres_validar_evaluacion();


-- ============================================================================
-- SECCIÓN 4: CREDENCIALES DE ACCESO Y ACCEDE_A (R35, R36)
-- Autor: Andrés E. Gil B. | Cobertura: RX5, RC1..RC4, RF-61..RF-67
-- ============================================================================

CREATE OR REPLACE FUNCTION fn_andres_validar_credencial()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_exp              RECORD;
    v_comercio         RECORD;
    v_ocupados         INTEGER := 0;
    v_hito_fuera_hora  RECORD;
    v_hito_no_englobado RECORD;
BEGIN
    -- RX5: Reglas de experiencia promocional (vigencia, validador y cupo máximo)
    IF NEW.id_exper_promo IS NOT NULL THEN
        SELECT fecha_activacion, fecha_vencimiento, cupo_maximo, id_guia, rif_comercio_aliado
        INTO v_exp
        FROM experiencia_promocional
        WHERE id_exper_promo = NEW.id_exper_promo;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'RX5: La experiencia promocional % no existe.', NEW.id_exper_promo;
        END IF;

        IF NEW.fecha_hora_visita::DATE < v_exp.fecha_activacion
           OR NEW.fecha_hora_visita::DATE > v_exp.fecha_vencimiento THEN
            RAISE EXCEPTION 'RX5: La fecha de visita (%) debe estar dentro de la vigencia de la experiencia (% a %).',
                NEW.fecha_hora_visita::DATE, v_exp.fecha_activacion, v_exp.fecha_vencimiento;
        END IF;

        IF NOT (
               (NEW.id_guia IS NOT NULL AND NEW.id_guia = v_exp.id_guia)
            OR (NEW.rif_comercio_aliado IS NOT NULL AND NEW.rif_comercio_aliado = v_exp.rif_comercio_aliado)
        ) THEN
            RAISE EXCEPTION 'RX5: El validador de la credencial % debe corresponder al guía o comercio aliado de la experiencia promocional %.',
                NEW.codigo_verificacion, NEW.id_exper_promo;
        END IF;

        IF NEW.estado_credencial IN ('emitido', 'canjeado') THEN
            SELECT COALESCE(SUM(ca.nro_beneficiarios), 0)
            INTO v_ocupados
            FROM credencial_de_acceso ca
            WHERE ca.id_exper_promo = NEW.id_exper_promo
              AND ca.estado_credencial IN ('emitido', 'canjeado')
              AND ca.codigo_verificacion <> NEW.codigo_verificacion;

            IF v_ocupados + NEW.nro_beneficiarios > v_exp.cupo_maximo THEN
                RAISE EXCEPTION 'RX5: La experiencia promocional % supera su cupo máximo (%): ocupados %, solicitados %.',
                    NEW.id_exper_promo, v_exp.cupo_maximo, v_ocupados, NEW.nro_beneficiarios;
            END IF;
        END IF;

        IF TG_OP = 'UPDATE' AND NEW.id_exper_promo IS DISTINCT FROM OLD.id_exper_promo THEN
            SELECT a.id_estado, a.id_municipio, a.id_parroquia, a.id_hito
            INTO v_hito_no_englobado
            FROM accede_a a
            WHERE a.codigo_verificacion = NEW.codigo_verificacion
              AND NOT EXISTS (
                  SELECT 1
                  FROM engloba en
                  WHERE en.id_exper_promo = NEW.id_exper_promo
                    AND en.id_estado      = a.id_estado
                    AND en.id_municipio   = a.id_municipio
                    AND en.id_parroquia   = a.id_parroquia
                    AND en.id_hito        = a.id_hito
              )
            LIMIT 1;

            IF FOUND THEN
                RAISE EXCEPTION 'RX5: Existen hitos asociados en accede_a para la credencial % que no pertenecen a la experiencia promocional %.',
                    NEW.codigo_verificacion, NEW.id_exper_promo;
            END IF;
        END IF;
    END IF;

    -- RC3 / RF-64 / RF-65: Canje único e inmutabilidad de estados terminales
    IF TG_OP = 'UPDATE' THEN
        IF OLD.estado_credencial = 'canjeado' THEN
            RAISE EXCEPTION 'RC3: La credencial % ya fue canjeada el % y no puede volver a canjearse ni modificarse.',
                OLD.codigo_verificacion, OLD.fecha_hora_canje;
        END IF;

        IF OLD.estado_credencial IN ('cancelado', 'vencido')
           AND (NEW.estado_credencial IS DISTINCT FROM OLD.estado_credencial
                OR NEW.fecha_hora_canje IS NOT NULL) THEN
            RAISE EXCEPTION 'RC3: La credencial % está en estado % y no admite nuevas transiciones.',
                OLD.codigo_verificacion, OLD.estado_credencial;
        END IF;
    END IF;

    -- RC3: Validación de fecha exacta y horarios operativos al momento de canjear
    IF NEW.estado_credencial = 'canjeado' THEN
        IF NEW.fecha_hora_canje::DATE <> NEW.fecha_hora_visita::DATE THEN
            RAISE EXCEPTION 'RC3: La credencial % solo puede canjearse en la fecha programada de visita (%), no el %.',
                NEW.codigo_verificacion, NEW.fecha_hora_visita::DATE, NEW.fecha_hora_canje::DATE;
        END IF;

        IF NEW.rif_comercio_aliado IS NOT NULL THEN
            SELECT hora_apertura_comercio_aliado, hora_cierre_comercio_aliado, razon_social
            INTO v_comercio
            FROM comercio_aliado
            WHERE rif_comercio_aliado = NEW.rif_comercio_aliado;

            IF NOT FOUND THEN
                RAISE EXCEPTION 'RC1: No existe el comercio aliado con RIF %.', NEW.rif_comercio_aliado;
            END IF;

            IF NEW.fecha_hora_canje::TIME < v_comercio.hora_apertura_comercio_aliado
               OR NEW.fecha_hora_canje::TIME > v_comercio.hora_cierre_comercio_aliado THEN
                RAISE EXCEPTION 'RC3: El canje (%) está fuera del horario operativo del comercio % (% a %).',
                    NEW.fecha_hora_canje::TIME, v_comercio.razon_social,
                    v_comercio.hora_apertura_comercio_aliado, v_comercio.hora_cierre_comercio_aliado;
            END IF;
        END IF;

        SELECT h.nombre_hito, h.hora_apertura_hito, h.horario_cierre_hito
        INTO v_hito_fuera_hora
        FROM accede_a a
        JOIN hito h
          ON (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito)
           = (a.id_estado, a.id_municipio, a.id_parroquia, a.id_hito)
        WHERE a.codigo_verificacion = NEW.codigo_verificacion
          AND NOT h.es_libre_acceso
          AND (NEW.fecha_hora_canje::TIME < h.hora_apertura_hito
               OR NEW.fecha_hora_canje::TIME > h.horario_cierre_hito)
        LIMIT 1;

        IF FOUND THEN
            RAISE EXCEPTION 'RC3: El canje (%) está fuera del horario de visita del hito "%" (% a %).',
                NEW.fecha_hora_canje::TIME, v_hito_fuera_hora.nombre_hito,
                v_hito_fuera_hora.hora_apertura_hito, v_hito_fuera_hora.horario_cierre_hito;
        END IF;
    END IF;

    -- RC4: Coherencia temporal del estado vencido
    IF NEW.estado_credencial = 'vencido' AND NEW.fecha_hora_visita >= CURRENT_TIMESTAMP THEN
        RAISE EXCEPTION 'RC4: No se puede marcar como vencida la credencial % cuya fecha de visita (%) aún no ha transcurrido.',
            NEW.codigo_verificacion, NEW.fecha_hora_visita;
    END IF;

    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION fn_andres_bloquear_delete_credencial()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
    RAISE EXCEPTION 'RF-67: Prohibido el borrado físico de credenciales de acceso (código %). Utilice el estado cancelado o vencido.',
        OLD.codigo_verificacion;
END;
$$;

CREATE OR REPLACE FUNCTION fn_andres_validar_accede_a()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_cred RECORD;
    v_hito RECORD;
BEGIN
    SELECT id_exper_promo, estado_credencial, fecha_hora_canje
    INTO v_cred
    FROM credencial_de_acceso
    WHERE codigo_verificacion = NEW.codigo_verificacion;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'R36: No existe la credencial %.', NEW.codigo_verificacion;
    END IF;

    -- RX5: Si proviene de experiencia promocional, todo hito en accede_a debe estar englobado por dicha experiencia
    IF v_cred.id_exper_promo IS NOT NULL THEN
        IF NOT EXISTS (
            SELECT 1
            FROM engloba en
            WHERE en.id_exper_promo = v_cred.id_exper_promo
              AND en.id_estado      = NEW.id_estado
              AND en.id_municipio   = NEW.id_municipio
              AND en.id_parroquia   = NEW.id_parroquia
              AND en.id_hito        = NEW.id_hito
        ) THEN
            RAISE EXCEPTION 'RX5: El hito (%, %, %, %) no forma parte de los hitos englobados por la experiencia promocional %.',
                NEW.id_estado, NEW.id_municipio, NEW.id_parroquia, NEW.id_hito, v_cred.id_exper_promo;
        END IF;
    END IF;

    -- RC3: Si la credencial ya figura canjeada, verificar horario del hito agregado
    IF v_cred.estado_credencial = 'canjeado' AND v_cred.fecha_hora_canje IS NOT NULL THEN
        SELECT nombre_hito, es_libre_acceso, hora_apertura_hito, horario_cierre_hito
        INTO v_hito
        FROM hito
        WHERE (id_estado, id_municipio, id_parroquia, id_hito)
            = (NEW.id_estado, NEW.id_municipio, NEW.id_parroquia, NEW.id_hito);

        IF FOUND AND NOT v_hito.es_libre_acceso
           AND (v_cred.fecha_hora_canje::TIME < v_hito.hora_apertura_hito
                OR v_cred.fecha_hora_canje::TIME > v_hito.horario_cierre_hito) THEN
            RAISE EXCEPTION 'RC3: El canje (%) de la credencial % queda fuera del horario operativo del hito "%" (% a %).',
                v_cred.fecha_hora_canje::TIME, NEW.codigo_verificacion, v_hito.nombre_hito,
                v_hito.hora_apertura_hito, v_hito.horario_cierre_hito;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

-- Participación total (1,n) de CREDENCIAL_DE_ACCESO en ACCEDE_A mediante constraint triggers diferidos
CREATE OR REPLACE FUNCTION fn_andres_credencial_tiene_hito()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM credencial_de_acceso ca WHERE ca.codigo_verificacion = NEW.codigo_verificacion
    ) AND NOT EXISTS (
        SELECT 1 FROM accede_a a WHERE a.codigo_verificacion = NEW.codigo_verificacion
    ) THEN
        RAISE EXCEPTION 'R35/R36: Toda credencial de acceso (%) debe dar acceso al menos a un hito en accede_a.',
            NEW.codigo_verificacion;
    END IF;

    RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION fn_andres_accede_a_no_vacio()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM credencial_de_acceso ca WHERE ca.codigo_verificacion = OLD.codigo_verificacion
    ) AND NOT EXISTS (
        SELECT 1 FROM accede_a a WHERE a.codigo_verificacion = OLD.codigo_verificacion
    ) THEN
        RAISE EXCEPTION 'R35/R36: No se puede dejar la credencial % sin al menos un hito asociado en accede_a.',
            OLD.codigo_verificacion;
    END IF;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_andres_validar_credencial ON credencial_de_acceso;
CREATE TRIGGER trg_andres_validar_credencial
BEFORE INSERT OR UPDATE ON credencial_de_acceso
FOR EACH ROW
EXECUTE FUNCTION fn_andres_validar_credencial();

DROP TRIGGER IF EXISTS trg_andres_bloquear_delete_credencial ON credencial_de_acceso;
CREATE TRIGGER trg_andres_bloquear_delete_credencial
BEFORE DELETE ON credencial_de_acceso
FOR EACH ROW
EXECUTE FUNCTION fn_andres_bloquear_delete_credencial();

DROP TRIGGER IF EXISTS trg_andres_credencial_tiene_hito ON credencial_de_acceso;
CREATE CONSTRAINT TRIGGER trg_andres_credencial_tiene_hito
AFTER INSERT ON credencial_de_acceso
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION fn_andres_credencial_tiene_hito();

DROP TRIGGER IF EXISTS trg_andres_validar_accede_a ON accede_a;
CREATE TRIGGER trg_andres_validar_accede_a
BEFORE INSERT OR UPDATE ON accede_a
FOR EACH ROW
EXECUTE FUNCTION fn_andres_validar_accede_a();

DROP TRIGGER IF EXISTS trg_andres_accede_a_no_vacio ON accede_a;
CREATE CONSTRAINT TRIGGER trg_andres_accede_a_no_vacio
AFTER DELETE ON accede_a
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION fn_andres_accede_a_no_vacio();

-- Procedimiento RF-64 / RC3: Canje único atómico con bloqueo SELECT ... FOR UPDATE y verificación de validador asignado
CREATE OR REPLACE PROCEDURE sp_andres_canjear_credencial(
    p_codigo_verificacion VARCHAR,
    p_id_guia             INTEGER DEFAULT NULL,
    p_rif_comercio        VARCHAR DEFAULT NULL,
    p_fecha_hora_canje    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_cred credencial_de_acceso%ROWTYPE;
BEGIN
    IF (p_id_guia IS NULL) = (p_rif_comercio IS NULL) THEN
        RAISE EXCEPTION 'RC1/RF-64: Debe indicar exactamente un validador (p_id_guia o p_rif_comercio) para canjear la credencial.';
    END IF;

    SELECT *
    INTO v_cred
    FROM credencial_de_acceso
    WHERE codigo_verificacion = p_codigo_verificacion
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'RF-63: No existe la credencial con código %.', p_codigo_verificacion;
    END IF;

    IF v_cred.estado_credencial <> 'emitido' THEN
        RAISE EXCEPTION 'RC3: La credencial % no puede canjearse porque su estado actual es %.',
            p_codigo_verificacion, v_cred.estado_credencial;
    END IF;

    IF (p_id_guia IS NOT NULL AND v_cred.id_guia IS DISTINCT FROM p_id_guia)
       OR (p_rif_comercio IS NOT NULL AND v_cred.rif_comercio_aliado IS DISTINCT FROM p_rif_comercio) THEN
        RAISE EXCEPTION 'RF-63: La credencial % no está asignada al validador indicado.', p_codigo_verificacion;
    END IF;

    UPDATE credencial_de_acceso
    SET estado_credencial = 'canjeado',
        fecha_hora_canje  = COALESCE(p_fecha_hora_canje, CURRENT_TIMESTAMP)
    WHERE codigo_verificacion = p_codigo_verificacion;
END;
$$;

-- Procedimiento RF-65: Cancelación por el visitante titular únicamente mientras siga emitida
CREATE OR REPLACE PROCEDURE sp_andres_cancelar_credencial(
    p_codigo_verificacion VARCHAR,
    p_id_visitante        INTEGER
)
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_cred credencial_de_acceso%ROWTYPE;
BEGIN
    SELECT *
    INTO v_cred
    FROM credencial_de_acceso
    WHERE codigo_verificacion = p_codigo_verificacion
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'RF-65: No existe la credencial %.', p_codigo_verificacion;
    END IF;

    IF v_cred.id_visitante <> p_id_visitante THEN
        RAISE EXCEPTION 'RF-65: El visitante % no es titular de la credencial %.', p_id_visitante, p_codigo_verificacion;
    END IF;

    IF v_cred.estado_credencial <> 'emitido' THEN
        RAISE EXCEPTION 'RF-65: Solo se pueden cancelar credenciales en estado emitido (estado actual: %).',
            v_cred.estado_credencial;
    END IF;

    UPDATE credencial_de_acceso
    SET estado_credencial = 'cancelado'
    WHERE codigo_verificacion = p_codigo_verificacion;
END;
$$;

-- Función RF-66 / RC4: Vencimiento automático de credenciales emitidas cuya fecha/hora de visita expiró
CREATE OR REPLACE FUNCTION fn_andres_vencer_credenciales()
RETURNS INTEGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_actualizadas INTEGER := 0;
BEGIN
    UPDATE credencial_de_acceso
    SET estado_credencial = 'vencido'
    WHERE estado_credencial = 'emitido'
      AND fecha_hora_visita < CURRENT_TIMESTAMP;

    GET DIAGNOSTICS v_actualizadas = ROW_COUNT;
    RETURN v_actualizadas;
END;
$$;


-- ============================================================================
-- SECCIÓN 5: COMENTARIOS DE TRAZABILIDAD Y AUTORÍA
-- ============================================================================

COMMENT ON FUNCTION fn_andres_reportante_exclusivo() IS
    'Autor: Andrés E. Gil B. (Equipo 9) | R26: Garantiza exclusividad del id_reportante entre visitante, guia e institucion.';
COMMENT ON FUNCTION fn_andres_validar_incidencia() IS
    'Autor: Andrés E. Gil B. (Equipo 9) | R33 (RI1, RI2, RI4, RI4b, RF-68, RF-70, RF-72): Valida ciclo de vida, verificación institucional y vigencia de incidencias.';
COMMENT ON FUNCTION fn_andres_bloquear_delete_incidencia() IS
    'Autor: Andrés E. Gil B. (Equipo 9) | RF-74: Permite eliminar incidencias únicamente mientras permanecen en estado preliminar.';
COMMENT ON PROCEDURE sp_andres_verificar_incidencia(INTEGER, VARCHAR, BOOLEAN, VARCHAR, DATE) IS
    'Autor: Andrés E. Gil B. (Equipo 9) | RF-71 / RI2: Verifica o rechaza una incidencia preliminar mediante bloqueo FOR UPDATE.';
COMMENT ON PROCEDURE sp_andres_prorrogar_incidencia(INTEGER, DATE, VARCHAR) IS
    'Autor: Andrés E. Gil B. (Equipo 9) | RF-72 / RI7: Registra prórroga justificada posterior a la fecha estimada de resolución.';
COMMENT ON PROCEDURE sp_andres_cerrar_incidencia(INTEGER, VARCHAR, DATE) IS
    'Autor: Andrés E. Gil B. (Equipo 9) | RF-73 / RI5: Cierra formalmente una incidencia asignando institución y fecha de cierre.';
COMMENT ON FUNCTION fn_andres_vencer_incidencias() IS
    'Autor: Andrés E. Gil B. (Equipo 9) | RI4b: Marca como vencido toda incidencia activa sin cierre cuyo plazo ya expiró.';
COMMENT ON FUNCTION fn_andres_validar_evaluacion() IS
    'Autor: Andrés E. Gil B. (Equipo 9) | R34 (RV2, RV2b, RV3, RF-75): Exige recorrido completado en completa o paso registrado en pasa_por antes de evaluar.';
COMMENT ON FUNCTION fn_andres_validar_credencial() IS
    'Autor: Andrés E. Gil B. (Equipo 9) | R35 (RX5, RC3, RC4, RF-64, RF-65): Valida vigencia y cupo de experiencia, canje único en fecha/horario y vencimiento.';
COMMENT ON FUNCTION fn_andres_bloquear_delete_credencial() IS
    'Autor: Andrés E. Gil B. (Equipo 9) | RF-67: Bloquea el borrado físico de registros en credencial_de_acceso.';
COMMENT ON FUNCTION fn_andres_validar_accede_a() IS
    'Autor: Andrés E. Gil B. (Equipo 9) | R36 (RX5, RC3): Exige que los hitos de una credencial promocional estén englobados en su experiencia y cumplan horario al canjear.';
COMMENT ON FUNCTION fn_andres_credencial_tiene_hito() IS
    'Autor: Andrés E. Gil B. (Equipo 9) | R35/R36: Constraint trigger diferido que exige al menos un hito en accede_a por cada credencial.';
COMMENT ON FUNCTION fn_andres_accede_a_no_vacio() IS
    'Autor: Andrés E. Gil B. (Equipo 9) | R35/R36: Constraint trigger diferido que impide dejar una credencial sin hitos en accede_a.';
COMMENT ON PROCEDURE sp_andres_canjear_credencial(VARCHAR, INTEGER, VARCHAR, TIMESTAMP) IS
    'Autor: Andrés E. Gil B. (Equipo 9) | RF-64 / RC3: Canje único atómico con SELECT ... FOR UPDATE y verificación del validador asignado.';
COMMENT ON PROCEDURE sp_andres_cancelar_credencial(VARCHAR, INTEGER) IS
    'Autor: Andrés E. Gil B. (Equipo 9) | RF-65: Cancela una credencial emitida verificando su titular.';
COMMENT ON FUNCTION fn_andres_vencer_credenciales() IS
    'Autor: Andrés E. Gil B. (Equipo 9) | RF-66 / RC4: Pasa automáticamente a vencido las credenciales emitidas cuya fecha de visita expiró.';


-- ============================================================================
-- SECCIÓN 6: ESQUEMA PROTEGIDO seguridad (CUENTAS CIFRADAS Y AUDIT TRAIL)
-- Autor: Andrés E. Gil B. (C.I. 29.851.688) | Cobertura: Cifrado de claves, Audit Log / Trail, Trigger WHEN
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS seguridad;

-- Tabla protegida de credenciales [Usuario | Clave cifrada | Rol] (Pág. 7 Clases.pdf)
CREATE TABLE IF NOT EXISTS seguridad.cuenta_usuario (
    usuario         VARCHAR(80)  NOT NULL,
    clave_cifrada   VARCHAR(255) NOT NULL
        CONSTRAINT ck_seguridad_clave_scrypt CHECK (clave_cifrada ~ '^[0-9a-f]{32}:[0-9a-f]{128}$'),
    rol             VARCHAR(25)  NOT NULL
        CONSTRAINT ck_seguridad_rol_app CHECK (rol IN ('visitante', 'guia', 'comercio_aliado', 'institucion', 'administrador')),
    rol_bd          VARCHAR(30)  NOT NULL
        CONSTRAINT ck_seguridad_rol_bd CHECK (rol_bd IN ('rol_visitante', 'rol_guia', 'rol_comercio', 'rol_institucion', 'rol_administrador')),
    nombre_mostrar  VARCHAR(160) NOT NULL,
    estado_cuenta   VARCHAR(15)  NOT NULL DEFAULT 'Activa'
        CONSTRAINT ck_seguridad_estado_cuenta CHECK (estado_cuenta IN ('Activa', 'Pendiente', 'Suspendida', 'Rechazada', 'Baja')),
    fecha_registro  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ultimo_acceso   TIMESTAMP,
    PRIMARY KEY (usuario, rol)
);

-- Bitácora inmutable de auditoría (Audit Log / Audit Trail, Pág. 9 Clases.pdf)
CREATE TABLE IF NOT EXISTS seguridad.auditoria_operaciones (
    id_evento       BIGINT       GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    fecha_hora      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    usuario_bd      VARCHAR(60)  NOT NULL DEFAULT SESSION_USER,
    rol_ejecucion   VARCHAR(60)  NOT NULL DEFAULT CURRENT_USER,
    usuario_app     VARCHAR(80),
    rol_app         VARCHAR(25),
    esquema_tabla   VARCHAR(80)  NOT NULL,
    operacion       VARCHAR(20)  NOT NULL
        CONSTRAINT ck_auditoria_operacion CHECK (operacion IN ('INSERT', 'UPDATE', 'DELETE', 'LOGIN', 'PASSWORD', 'ESTADO_CUENTA', 'CURSOR_SYNC')),
    clave_registro  VARCHAR(120) NOT NULL,
    resumen_cambio  VARCHAR(500) NOT NULL
);

-- Semilla inicial de las 18 cuentas con hash scrypt (salt 16B + clave derivada 64B)
INSERT INTO seguridad.cuenta_usuario (usuario, clave_cifrada, rol, rol_bd, nombre_mostrar, estado_cuenta)
VALUES
    ('cédula:18456321', '0835c1c71e4ab300d884f2d426e7a7ef:bd223c32632b3df264fabab8d0a9bf2f274340e32d0d3f44217218e503b16c8ca41daf49c04f918a6757689087e470285de97dc0c65c04c7d096da99d2f8a247', 'visitante', 'rol_visitante', 'María Fernanda Rodríguez Pérez', 'Activa'),
    ('cédula:21789456', '24fe92a04afaef0954db5cd5d42da308:68343f8d7add8467019f05d48581dac61d746af895a786af6f0244d6e1e49e2aa27b3d0f5e485e066c487bbea90d6d433e097bd9d70465920ec57a442e9cc656', 'visitante', 'rol_visitante', 'José Gregorio Salazar Mora', 'Activa'),
    ('pasaporte:12345678', '9f9c27fca1521a08534006f9e6efb00c:48664ce241a5add506d3dbf2a0cdd35d8a9ed099fd8b0799406f44a78d3504e5fb3177409370b6c79b75facbf586101fd2a77bba61f0ed0ee16d995a41dd6b48', 'visitante', 'rol_visitante', 'Emma Johnson', 'Activa'),
    ('pasaporte:XK987654', 'e2f05b37eb1cf23de373b570584cee2a:c049eacdfe8bc6c15bd9a4af5142d837ddeef1bd039743a5778acb969b083da33c853c3fabcf1dd0c075c9da8334cda0e2a2940c4168b65e357f6c50327b3086', 'visitante', 'rol_visitante', 'Pierre Dubois', 'Activa'),
    ('cédula:24123987', 'd21f72376ec0257312534d1822898756:5f9dcd119b2fe1cf821cd98c04a2c5005ddd0ce24e8f0290a8c210ebe66f93ed46e019db991109a4b4c3858c9c515dc7ac771119d1a0c1a75962235abc73ed6b', 'visitante', 'rol_visitante', 'Andrea Colmenares Díaz', 'Activa'),
    ('cédula:12345678', 'bc10a9a0ea93ad2e79ff5acb1e1f9994:b0bd0fa781fac81dbd57188890bba7e9b8d2d71aba0ba6bd619486a2adb8ea0ecec9e74d7460352cd49923fee7c927eb1d41055cb0ac430163cf67bdce4be37f', 'visitante', 'rol_visitante', 'Carlos Mendoza Rojas', 'Activa'),
    ('RTN-0012345|LIC-2019-0456', 'f620c0309460b25a2375bd1d07b316de:f71fa2157926531cd09194c80faaf6ee9401ebff449a04c89d0ba8ceb9c94415c3dd9a2093a996897f3098a50c495f00b989c3d4fb81ab473914c547101eddca', 'guia', 'rol_guia', 'Guía Nacional de Turismo', 'Activa'),
    ('RTN-0023456|LIC-2018-0789', '801f83729d95b52ccbe25e97e4956736:dcaf98a04645526ee4d4e42b3087487932912e4fc1842469ca2f0bc76a07568100940c12befb05a7695644897d8840efae19ad64e0e759bb349dd951efaf6412', 'guia', 'rol_guia', 'Baquiano certificado Sierra Nevada', 'Activa'),
    ('RTN-0034567|LIC-2021-0123', '19c97d2d72a60ae48e9db206ebf2765d:f581b8ba98fd27f195cc3905d4b3c9559bd68ed9a0ac4be9ec5de82f931db12f4205a71d4331295dc85a36842671906bf1034cc3cf4f8a01791abc333a49e452', 'guia', 'rol_guia', 'Guía local de patrimonio colonial', 'Activa'),
    ('RTN-0045678|LIC-2020-0345', '0316488941df32595bfe77446dd80ad5:80de35478dadbf0f2a0be057ee71c8cf1d1da29574fb328eacb2f415036d22a0777417d3ef1ae60b7683f96d72b49840e0b55818d15379cf57ee1fff8bd65ebc', 'guia', 'rol_guia', 'Guía de turismo gastronómico', 'Activa'),
    ('J-30123456-7', '70865ba71f48a5d075c7edc90c23bfea:6ba6b950c8b84f9062c56be3a3215054607c40618c1411d4aa8258d02b84326510c9c87832c481612f2cdda0849972177b96e1e9196b701f5f55b655ef486f63', 'comercio_aliado', 'rol_comercio', 'Arepera La Candelaria C.A.', 'Activa'),
    ('J-30234567-1', '9f673878683df759bef4067a3284d60e:bf5814ea21f9d52091eb67b5c3998fd6bdc4345ec7aa57fb4c70bd71c9bae0b22bbdabd13b18f4989b98c351aaf2ee151720336845b6f388d37d5227a4931a60', 'comercio_aliado', 'rol_comercio', 'Artesanías Los Andes C.A.', 'Activa'),
    ('J-30345678-5', 'cfaa25efffaa90c88f44779824863114:d5645f222768d7bd097c0062e2f1e31d8b5702d068fbd5aaa68c03e09c0c30fea08d4831b9d389baeb17b66875a4b7cfae60150c6717edda65afbf5431540b52', 'comercio_aliado', 'rol_comercio', 'Cacao Oriente Chocolatería C.A.', 'Activa'),
    ('J-30456789-9', '1f233e7261b683ed9f579bed9a5ec05e:b38d2b245f74b3eedced9dc5e698b4caf27678e08d019a6847e23931dfba1f2367b99346fe0e6d7507d8f0948ede598c0b2784f496dc1647780ea1266c3fb0bd', 'comercio_aliado', 'rol_comercio', 'Posada Colonial Ventanas de Hierro C.A.', 'Activa'),
    ('G-20000001-0', '134fee8653356c34407c4ef2fba384c0:73dedc44ae126239cd487656c6a15e4dd9f6c20eecdddae38be0dd132a78521d69074a9d96d0324be4d3807e8a0f296944b8b65d6a0728597a0b7f7de1a9bbe2', 'institucion', 'rol_institucion', 'Instituto Nacional de Turismo', 'Activa'),
    ('G-20000002-5', '4b1825bba640d60e9a44b87480fd61cb:0f404b8930e053172a070798495266fc1604a0046cc2710a276aee6d117c1ead927cdad86623c354bf6c4e9425720661ac4e1871756a8a8ccaadcc4b3fef7876', 'institucion', 'rol_institucion', 'Instituto del Patrimonio Cultural', 'Activa'),
    ('G-20000003-9', '8669a8e29ab5942454bd28c73bbae9aa:699644bd4eda26e48346bef310f519c13e5db2a57bed89de75ba08af605e4b13804d8188aa408612b3923fa088a91c3a07bb396746bb54e39e47b2a2f82c2665', 'institucion', 'rol_institucion', 'Dirección de Turismo de la Alcaldía de Mérida', 'Activa'),
    ('ADMIN-RV-01', 'ad70b177f395bba607f565c1bb430873:d783c2e37877894c1be7998dae839c94db0f1bee3c7ff7f5cc114e6623a35bdc769b30005e04a2ed204219ae8068b59e4092928cfbaeb53cbb4c340edc62bf14', 'administrador', 'rol_administrador', 'Administrador de Plataforma', 'Activa')
ON CONFLICT (usuario, rol) DO NOTHING;

-- Semilla inicial de auditoría para garantizar Audit Trail poblado desde el inicio
INSERT INTO seguridad.auditoria_operaciones (usuario_app, rol_app, esquema_tabla, operacion, clave_registro, resumen_cambio)
SELECT v.usuario_app, v.rol_app, v.esquema_tabla, v.operacion, v.clave_registro, v.resumen_cambio
FROM (
    VALUES
        ('ADMIN-RV-01', 'administrador', 'seguridad.cuenta_usuario', 'INSERT', 'ADMIN-RV-01 (administrador)', 'Inicialización de tabla cifrada de cuentas con algoritmo scrypt.'),
        ('cédula:18456321', 'visitante', 'public.credencial_de_acceso', 'INSERT', 'SEED-CRED-01', 'Registro de auditoría inicial del módulo de credenciales.'),
        ('G-20000001-0', 'institucion', 'public.incidencia', 'UPDATE', 'SEED-INC-01', 'Registro de auditoría inicial de verificación institucional.')
) AS v(usuario_app, rol_app, esquema_tabla, operacion, clave_registro, resumen_cambio)
WHERE NOT EXISTS (SELECT 1 FROM seguridad.auditoria_operaciones);


-- ============================================================================
-- SECCIÓN 7: RUTINAS SECURITY DEFINER DE AUTENTICACIÓN Y GESTIÓN DE CUENTAS
-- Autor: Andrés E. Gil B. | Protege seguridad.cuenta_usuario ante acceso directo
-- ============================================================================

CREATE OR REPLACE FUNCTION seguridad.fn_obtener_cuenta_login(
    p_rol     VARCHAR,
    p_usuario VARCHAR
)
RETURNS TABLE (
    usuario         VARCHAR,
    clave_cifrada   VARCHAR,
    rol             VARCHAR,
    rol_bd          VARCHAR,
    nombre_mostrar  VARCHAR,
    estado_cuenta   VARCHAR,
    fecha_registro  TIMESTAMP,
    ultimo_acceso   TIMESTAMP
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = seguridad, public, pg_temp
AS $$
    SELECT c.usuario, c.clave_cifrada, c.rol, c.rol_bd,
           c.nombre_mostrar, c.estado_cuenta, c.fecha_registro, c.ultimo_acceso
      FROM seguridad.cuenta_usuario c
     WHERE c.rol = p_rol
       AND c.usuario = p_usuario;
$$;

CREATE OR REPLACE FUNCTION seguridad.fn_obtener_cuenta_publica(
    p_rol     VARCHAR,
    p_usuario VARCHAR
)
RETURNS TABLE (
    usuario         VARCHAR,
    rol             VARCHAR,
    rol_bd          VARCHAR,
    nombre_mostrar  VARCHAR,
    estado_cuenta   VARCHAR,
    fecha_registro  TIMESTAMP,
    ultimo_acceso   TIMESTAMP
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = seguridad, public, pg_temp
AS $$
    SELECT c.usuario, c.rol, c.rol_bd,
           c.nombre_mostrar, c.estado_cuenta, c.fecha_registro, c.ultimo_acceso
      FROM seguridad.cuenta_usuario c
     WHERE c.rol = p_rol
       AND c.usuario = p_usuario;
$$;

CREATE OR REPLACE FUNCTION seguridad.fn_listar_cuentas_usuario(
    p_rol      VARCHAR DEFAULT NULL,
    p_estado   VARCHAR DEFAULT NULL,
    p_busqueda VARCHAR DEFAULT NULL
)
RETURNS TABLE (
    usuario         VARCHAR,
    rol             VARCHAR,
    rol_bd          VARCHAR,
    nombre_mostrar  VARCHAR,
    estado_cuenta   VARCHAR,
    fecha_registro  TIMESTAMP,
    ultimo_acceso   TIMESTAMP
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = seguridad, public, pg_temp
AS $$
    SELECT c.usuario, c.rol, c.rol_bd,
           c.nombre_mostrar, c.estado_cuenta, c.fecha_registro, c.ultimo_acceso
      FROM seguridad.cuenta_usuario c
     WHERE (p_rol IS NULL OR c.rol = p_rol)
       AND (p_estado IS NULL OR c.estado_cuenta = p_estado)
       AND (
           p_busqueda IS NULL
           OR c.usuario ILIKE '%' || p_busqueda || '%'
           OR c.nombre_mostrar ILIKE '%' || p_busqueda || '%'
       )
     ORDER BY c.rol ASC, c.usuario ASC;
$$;

CREATE OR REPLACE PROCEDURE seguridad.sp_registrar_cuenta_usuario(
    p_usuario         VARCHAR,
    p_clave_cifrada   VARCHAR,
    p_rol             VARCHAR,
    p_rol_bd          VARCHAR,
    p_nombre_mostrar  VARCHAR,
    p_estado_cuenta   VARCHAR DEFAULT 'Activa'
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = seguridad, public, pg_temp
AS $$
BEGIN
    IF EXISTS (SELECT 1 FROM seguridad.cuenta_usuario WHERE usuario = p_usuario AND rol = p_rol) THEN
        RAISE EXCEPTION 'CUENTA_DUPLICADA: Ya existe una cuenta registrada para % con rol %.', p_usuario, p_rol;
    END IF;

    INSERT INTO seguridad.cuenta_usuario (
        usuario, clave_cifrada, rol, rol_bd, nombre_mostrar, estado_cuenta
    ) VALUES (
        p_usuario, p_clave_cifrada, p_rol, p_rol_bd, p_nombre_mostrar, COALESCE(p_estado_cuenta, 'Activa')
    );

    INSERT INTO seguridad.auditoria_operaciones (
        usuario_app, rol_app, esquema_tabla, operacion, clave_registro, resumen_cambio
    ) VALUES (
        p_usuario, p_rol, 'seguridad.cuenta_usuario', 'INSERT',
        p_usuario || ' (' || p_rol || ')',
        'Registro de cuenta con estado inicial ' || COALESCE(p_estado_cuenta, 'Activa') || '.'
    );
END;
$$;

CREATE OR REPLACE PROCEDURE seguridad.sp_registrar_acceso_usuario(
    p_rol     VARCHAR,
    p_usuario VARCHAR
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = seguridad, public, pg_temp
AS $$
BEGIN
    UPDATE seguridad.cuenta_usuario
       SET ultimo_acceso = CURRENT_TIMESTAMP
     WHERE rol = p_rol
       AND usuario = p_usuario;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'CUENTA_NO_ENCONTRADA: No existe la cuenta % (%).', p_usuario, p_rol;
    END IF;

    INSERT INTO seguridad.auditoria_operaciones (
        usuario_app, rol_app, esquema_tabla, operacion, clave_registro, resumen_cambio
    ) VALUES (
        p_usuario, p_rol, 'seguridad.cuenta_usuario', 'LOGIN',
        p_usuario || ' (' || p_rol || ')',
        'Inicio de sesión verificado con clave cifrada.'
    );
END;
$$;

CREATE OR REPLACE PROCEDURE seguridad.sp_cambiar_clave_usuario(
    p_rol                   VARCHAR,
    p_usuario               VARCHAR,
    p_nueva_clave_cifrada   VARCHAR
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = seguridad, public, pg_temp
AS $$
BEGIN
    UPDATE seguridad.cuenta_usuario
       SET clave_cifrada = p_nueva_clave_cifrada
     WHERE rol = p_rol
       AND usuario = p_usuario;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'CUENTA_NO_ENCONTRADA: No existe la cuenta % (%).', p_usuario, p_rol;
    END IF;

    INSERT INTO seguridad.auditoria_operaciones (
        usuario_app, rol_app, esquema_tabla, operacion, clave_registro, resumen_cambio
    ) VALUES (
        p_usuario, p_rol, 'seguridad.cuenta_usuario', 'PASSWORD',
        p_usuario || ' (' || p_rol || ')',
        'Actualización de contraseña cifrada (RF-08).'
    );
END;
$$;

CREATE OR REPLACE PROCEDURE seguridad.sp_actualizar_estado_cuenta(
    p_rol           VARCHAR,
    p_usuario       VARCHAR,
    p_nuevo_estado  VARCHAR
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = seguridad, public, pg_temp
AS $$
BEGIN
    UPDATE seguridad.cuenta_usuario
       SET estado_cuenta = p_nuevo_estado
     WHERE rol = p_rol
       AND usuario = p_usuario;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'CUENTA_NO_ENCONTRADA: No existe la cuenta % (%).', p_usuario, p_rol;
    END IF;
END;
$$;

CREATE OR REPLACE PROCEDURE seguridad.sp_eliminar_cuenta_usuario(
    p_rol     VARCHAR,
    p_usuario VARCHAR
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = seguridad, public, pg_temp
AS $$
BEGIN
    IF p_rol = 'administrador' AND p_usuario = 'ADMIN-RV-01' THEN
        RAISE EXCEPTION 'CUENTA_PROTEGIDA: No se puede eliminar la cuenta administrativa principal.';
    END IF;

    DELETE FROM seguridad.cuenta_usuario
     WHERE rol = p_rol
       AND usuario = p_usuario;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'CUENTA_NO_ENCONTRADA: No existe la cuenta % (%).', p_usuario, p_rol;
    END IF;

    INSERT INTO seguridad.auditoria_operaciones (
        usuario_app, rol_app, esquema_tabla, operacion, clave_registro, resumen_cambio
    ) VALUES (
        p_usuario, p_rol, 'seguridad.cuenta_usuario', 'DELETE',
        p_usuario || ' (' || p_rol || ')',
        'Eliminación administrativa de cuenta de acceso.'
    );
END;
$$;


-- ============================================================================
-- SECCIÓN 8: TRIGGERS DE AUDITORÍA (NEW/OLD) Y TRIGGER CON CLÁUSULA WHEN
-- Autor: Andrés E. Gil B. | Cobertura: Audit Trail (Pág. 9) + WHEN (Págs. 5-6)
-- ============================================================================

CREATE OR REPLACE FUNCTION seguridad.fn_trg_auditar_operacion()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = seguridad, public, pg_temp
AS $$
DECLARE
    v_clave    VARCHAR(120);
    v_resumen  VARCHAR(500);
BEGIN
    IF TG_TABLE_NAME = 'incidencia' THEN
        IF TG_OP = 'DELETE' THEN
            v_clave := OLD.nro_de_reporte::VARCHAR;
            v_resumen := 'Retiro de incidencia preliminar (severidad ' || OLD.nivel_de_severidad || ').';
        ELSIF TG_OP = 'INSERT' THEN
            v_clave := NEW.nro_de_reporte::VARCHAR;
            v_resumen := 'Nueva incidencia (' || NEW.estado_incidencia || ', severidad ' || NEW.nivel_de_severidad || ').';
        ELSE
            v_clave := NEW.nro_de_reporte::VARCHAR;
            v_resumen := 'Actualización de incidencia: ' || OLD.estado_incidencia || ' -> ' || NEW.estado_incidencia || '.';
        END IF;
    ELSIF TG_TABLE_NAME = 'evaluacion' THEN
        IF TG_OP = 'DELETE' THEN
            v_clave := OLD.codigo_resena;
            v_resumen := 'Eliminación de reseña de visitante ID ' || OLD.id_visitante || '.';
        ELSIF TG_OP = 'INSERT' THEN
            v_clave := NEW.codigo_resena;
            v_resumen := 'Nueva reseña verificada (calificación ' || NEW.calificacion || '/5, seguridad ' || NEW.seguridad_percibida || '/5).';
        ELSE
            v_clave := NEW.codigo_resena;
            v_resumen := 'Edición de reseña (calificación ' || NEW.calificacion || '/5, seguridad ' || NEW.seguridad_percibida || '/5).';
        END IF;
    ELSIF TG_TABLE_NAME = 'credencial_de_acceso' THEN
        IF TG_OP = 'DELETE' THEN
            v_clave := OLD.codigo_verificacion;
            v_resumen := 'Intento/operación DELETE sobre credencial.';
        ELSIF TG_OP = 'INSERT' THEN
            v_clave := NEW.codigo_verificacion;
            v_resumen := 'Emisión de credencial para ' || NEW.nro_beneficiarios || ' beneficiario(s), estado ' || NEW.estado_credencial || '.';
        ELSE
            v_clave := NEW.codigo_verificacion;
            v_resumen := 'Cambio de credencial: ' || OLD.estado_credencial || ' -> ' || NEW.estado_credencial || '.';
        END IF;
    ELSE
        v_clave := 'desconocido';
        v_resumen := TG_OP || ' sobre ' || TG_TABLE_NAME;
    END IF;

    INSERT INTO seguridad.auditoria_operaciones (
        esquema_tabla, operacion, clave_registro, resumen_cambio
    ) VALUES (
        TG_TABLE_SCHEMA || '.' || TG_TABLE_NAME, TG_OP, v_clave, v_resumen
    );

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_andres_auditar_incidencia ON incidencia;
CREATE TRIGGER trg_andres_auditar_incidencia
AFTER INSERT OR UPDATE OR DELETE ON incidencia
FOR EACH ROW
EXECUTE FUNCTION seguridad.fn_trg_auditar_operacion();

DROP TRIGGER IF EXISTS trg_andres_auditar_evaluacion ON evaluacion;
CREATE TRIGGER trg_andres_auditar_evaluacion
AFTER INSERT OR UPDATE OR DELETE ON evaluacion
FOR EACH ROW
EXECUTE FUNCTION seguridad.fn_trg_auditar_operacion();

DROP TRIGGER IF EXISTS trg_andres_auditar_credencial ON credencial_de_acceso;
CREATE TRIGGER trg_andres_auditar_credencial
AFTER INSERT OR UPDATE OR DELETE ON credencial_de_acceso
FOR EACH ROW
EXECUTE FUNCTION seguridad.fn_trg_auditar_operacion();

-- Trigger con cláusula WHEN (Págs. 5-6 Clases.pdf) para cambios de estado en cuenta_usuario
CREATE OR REPLACE FUNCTION seguridad.fn_trg_auditar_estado_cuenta()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = seguridad, public, pg_temp
AS $$
BEGIN
    INSERT INTO seguridad.auditoria_operaciones (
        usuario_app, rol_app, esquema_tabla, operacion, clave_registro, resumen_cambio
    ) VALUES (
        NEW.usuario, NEW.rol, 'seguridad.cuenta_usuario', 'ESTADO_CUENTA',
        NEW.usuario || ' (' || NEW.rol || ')',
        'Cambio de estado de cuenta: ' || OLD.estado_cuenta || ' -> ' || NEW.estado_cuenta || '.'
    );
    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_andres_auditar_estado_cuenta ON seguridad.cuenta_usuario;
CREATE TRIGGER trg_andres_auditar_estado_cuenta
AFTER UPDATE ON seguridad.cuenta_usuario
FOR EACH ROW
WHEN (OLD.estado_cuenta IS DISTINCT FROM NEW.estado_cuenta)
EXECUTE FUNCTION seguridad.fn_trg_auditar_estado_cuenta();


-- ============================================================================
-- SECCIÓN 9: FUNCIÓN + PROCEDIMIENTO CON CURSOR EXPLÍCITO E INOUT (Págs. 4 y 6)
-- Autor: Andrés E. Gil B. | Cobertura: RI4b, RC4, RF-66
-- ============================================================================

CREATE OR REPLACE FUNCTION fn_andres_calcular_estado_vigencia_incidencia(
    p_nro_reporte INTEGER
)
RETURNS VARCHAR
LANGUAGE plpgsql
STABLE
SET search_path = public, pg_temp
AS $$
DECLARE
    v_estado     VARCHAR(15);
    v_limite     DATE;
    v_cierre_rif VARCHAR(12);
BEGIN
    SELECT estado_incidencia,
           COALESCE(fecha_prorroga, fecha_estimada_resolucion),
           rif_institucion_cierra
      INTO v_estado, v_limite, v_cierre_rif
      FROM incidencia
     WHERE nro_de_reporte = p_nro_reporte;

    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    IF v_estado = 'activo' AND v_cierre_rif IS NULL AND v_limite < CURRENT_DATE THEN
        RETURN 'vencido';
    END IF;

    RETURN v_estado;
END;
$$;

CREATE OR REPLACE PROCEDURE sp_andres_sincronizar_vigencias_cursor(
    INOUT p_incidencias_vencidas  INTEGER DEFAULT 0,
    INOUT p_credenciales_vencidas INTEGER DEFAULT 0
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, seguridad, pg_temp
AS $$
DECLARE
    v_nro_reporte    INTEGER;
    v_estado_actual  VARCHAR(15);
    v_nuevo_estado   VARCHAR(15);
    v_cod_credencial VARCHAR(20);
    v_fecha_visita   TIMESTAMP;

    cur_incidencias CURSOR FOR
        SELECT nro_de_reporte, estado_incidencia
          FROM incidencia
         WHERE estado_incidencia = 'activo'
           AND rif_institucion_cierra IS NULL
         FOR UPDATE;

    cur_credenciales CURSOR FOR
        SELECT codigo_verificacion, fecha_hora_visita
          FROM credencial_de_acceso
         WHERE estado_credencial = 'emitido'
         FOR UPDATE;
BEGIN
    p_incidencias_vencidas := 0;
    p_credenciales_vencidas := 0;

    OPEN cur_incidencias;
    LOOP
        FETCH cur_incidencias INTO v_nro_reporte, v_estado_actual;
        EXIT WHEN NOT FOUND;

        v_nuevo_estado := fn_andres_calcular_estado_vigencia_incidencia(v_nro_reporte);
        IF v_nuevo_estado = 'vencido' AND v_estado_actual <> 'vencido' THEN
            UPDATE incidencia
               SET estado_incidencia = 'vencido'
             WHERE nro_de_reporte = v_nro_reporte;
            p_incidencias_vencidas := p_incidencias_vencidas + 1;
        END IF;
    END LOOP;
    CLOSE cur_incidencias;

    OPEN cur_credenciales;
    LOOP
        FETCH cur_credenciales INTO v_cod_credencial, v_fecha_visita;
        EXIT WHEN NOT FOUND;

        IF v_fecha_visita < CURRENT_TIMESTAMP THEN
            UPDATE credencial_de_acceso
               SET estado_credencial = 'vencido'
             WHERE codigo_verificacion = v_cod_credencial;
            p_credenciales_vencidas := p_credenciales_vencidas + 1;
        END IF;
    END LOOP;
    CLOSE cur_credenciales;

    INSERT INTO seguridad.auditoria_operaciones (
        esquema_tabla, operacion, clave_registro, resumen_cambio
    ) VALUES (
        'public.incidencia+credencial_de_acceso',
        'CURSOR_SYNC',
        'LOTE_VIGENCIAS',
        'Sincronización con CURSOR: ' || p_incidencias_vencidas || ' incidencia(s) y ' ||
        p_credenciales_vencidas || ' credencial(es) marcadas como vencidas.'
    );
END;
$$;


-- ============================================================================
-- SECCIÓN 10: VISTAS DE SEGURIDAD POR ROL (Págs. 1 y 7 Clases.pdf)
-- Autor: Andrés E. Gil B. | Ocultan PII sensible y exponen solo lo autorizado
-- ============================================================================

CREATE OR REPLACE VIEW v_andres_visitantes_publico AS
SELECT v.id_visitante,
       v.tipo_doc_visitante || ' ****' || RIGHT(v.nro_doc_visitante, 4) AS documento_enmascarado,
       v.nombres_visitante || ' ' || LEFT(v.apellidos_visitante, 1) || '.' AS nombre_publico,
       v.pais_de_origen,
       v.idioma_nativo,
       v.accesibilidad_visitante
  FROM visitante v;

CREATE OR REPLACE VIEW v_andres_alertas_activas_publico AS
SELECT inc.nro_de_reporte,
       inc.fecha_deteccion,
       inc.hora_deteccion,
       inc.fecha_estimada_resolucion,
       inc.fecha_prorroga,
       COALESCE(inc.fecha_prorroga, inc.fecha_estimada_resolucion) AS fecha_limite_vigente,
       inc.nivel_de_severidad,
       inc.estado_incidencia,
       inc.narrativa,
       CASE WHEN inc.id_hito IS NOT NULL THEN 'hito' ELSE 'via' END AS tipo_afectado,
       COALESCE(h.nombre_hito, vi.nombre_via) AS nombre_afectado,
       e.nombre_estado,
       m.nombre_municipio,
       p.nombre_parroquia,
       iv.denominacion_oficial AS institucion_verifica_nombre
  FROM incidencia inc
  LEFT JOIN hito h
    ON (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito)
     = (inc.id_estado, inc.id_municipio, inc.id_parroquia, inc.id_hito)
  LEFT JOIN parroquia p
    ON (p.id_estado, p.id_municipio, p.id_parroquia)
     = (h.id_estado, h.id_municipio, h.id_parroquia)
  LEFT JOIN municipio m
    ON (m.id_estado, m.id_municipio) = (p.id_estado, p.id_municipio)
  LEFT JOIN estado e ON e.id_estado = m.id_estado
  LEFT JOIN via vi ON vi.id_via = inc.id_via
  LEFT JOIN institucion iv ON iv.rif_institucion = inc.rif_institucion_verifica
 WHERE inc.estado_incidencia IN ('activo', 'vencido');

CREATE OR REPLACE VIEW v_andres_evaluaciones_publico AS
SELECT ev.codigo_resena,
       ev.calificacion,
       ev.seguridad_percibida,
       ev.fecha_emision,
       ev.opinion,
       ev.marca_verificada_recorr,
       vt.nombres_visitante || ' ' || LEFT(vt.apellidos_visitante, 1) || '.' AS visitante_publico,
       vt.pais_de_origen,
       CASE WHEN ev.id_ruta IS NOT NULL THEN 'ruta' ELSE 'hito' END AS objetivo_tipo,
       COALESCE(r.nombre_ruta, h.nombre_hito) AS objetivo_nombre
  FROM evaluacion ev
  JOIN visitante vt ON vt.id_visitante = ev.id_visitante
  LEFT JOIN ruta r
    ON (r.id_estado, r.id_municipio, r.id_ruta)
     = (ev.id_estado_ruta, ev.id_municipio_ruta, ev.id_ruta)
  LEFT JOIN hito h
    ON (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito)
     = (ev.id_estado_hito, ev.id_municipio_hito, ev.id_parroquia, ev.id_hito)
 WHERE ev.marca_verificada_recorr = TRUE;

CREATE OR REPLACE VIEW v_andres_credenciales_validador AS
SELECT ca.codigo_verificacion,
       ca.estado_credencial,
       ca.fecha_hora_visita,
       ca.fecha_hora_canje,
       ca.nro_beneficiarios,
       ca.id_guia,
       g.acreditacion AS guia_nombre,
       ca.rif_comercio_aliado,
       co.razon_social AS comercio_nombre,
       ex.titulo_exper_promo,
       vt.nombres_visitante || ' ' || LEFT(vt.apellidos_visitante, 1) || '.' AS titular_publico,
       vt.tipo_doc_visitante || ' ****' || RIGHT(vt.nro_doc_visitante, 4) AS documento_enmascarado,
       COALESCE(array_agg(DISTINCT h.nombre_hito) FILTER (WHERE h.nombre_hito IS NOT NULL), '{}') AS hitos_autorizados
  FROM credencial_de_acceso ca
  JOIN visitante vt ON vt.id_visitante = ca.id_visitante
  LEFT JOIN guia g ON g.id_guia = ca.id_guia
  LEFT JOIN comercio_aliado co ON co.rif_comercio_aliado = ca.rif_comercio_aliado
  LEFT JOIN experiencia_promocional ex ON ex.id_exper_promo = ca.id_exper_promo
  LEFT JOIN accede_a a ON a.codigo_verificacion = ca.codigo_verificacion
  LEFT JOIN hito h
    ON (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito)
     = (a.id_estado, a.id_municipio, a.id_parroquia, a.id_hito)
 GROUP BY ca.codigo_verificacion, ca.estado_credencial, ca.fecha_hora_visita, ca.fecha_hora_canje,
          ca.nro_beneficiarios, ca.id_guia, g.acreditacion, ca.rif_comercio_aliado, co.razon_social,
          ex.titulo_exper_promo, vt.nombres_visitante, vt.apellidos_visitante,
          vt.tipo_doc_visitante, vt.nro_doc_visitante;

CREATE OR REPLACE VIEW v_andres_audit_trail_admin AS
SELECT ao.id_evento,
       ao.fecha_hora,
       ao.usuario_bd,
       ao.rol_ejecucion,
       ao.usuario_app,
       ao.rol_app,
       cu.nombre_mostrar,
       cu.estado_cuenta,
       ao.esquema_tabla,
       ao.operacion,
       ao.clave_registro,
       ao.resumen_cambio
  FROM seguridad.auditoria_operaciones ao
  LEFT JOIN seguridad.cuenta_usuario cu
    ON cu.usuario = ao.usuario_app
   AND cu.rol = ao.rol_app;


-- ============================================================================
-- SECCIÓN 11: ÍNDICES SECUNDARIOS B-TREE DE RENDIMIENTO (Págs. 1-3 Clases.pdf)
-- Autor: Andrés E. Gil B. | Optimización de FKs y filtros frecuentes R26-R36
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_andres_incidencia_estado_severidad
    ON incidencia (estado_incidencia, nivel_de_severidad);
CREATE INDEX IF NOT EXISTS idx_andres_incidencia_fecha_deteccion
    ON incidencia (fecha_deteccion DESC);
CREATE INDEX IF NOT EXISTS idx_andres_incidencia_hito
    ON incidencia (id_estado, id_municipio, id_parroquia, id_hito) WHERE id_hito IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_andres_incidencia_via
    ON incidencia (id_via) WHERE id_via IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_andres_incidencia_reportante
    ON incidencia (id_reportante);

CREATE INDEX IF NOT EXISTS idx_andres_evaluacion_visitante
    ON evaluacion (id_visitante, fecha_emision DESC);
CREATE INDEX IF NOT EXISTS idx_andres_evaluacion_ruta
    ON evaluacion (id_estado_ruta, id_municipio_ruta, id_ruta) WHERE id_ruta IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_andres_evaluacion_hito
    ON evaluacion (id_estado_hito, id_municipio_hito, id_parroquia, id_hito) WHERE id_hito IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_andres_credencial_visitante_estado
    ON credencial_de_acceso (id_visitante, estado_credencial);
CREATE INDEX IF NOT EXISTS idx_andres_credencial_guia
    ON credencial_de_acceso (id_guia) WHERE id_guia IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_andres_credencial_comercio
    ON credencial_de_acceso (rif_comercio_aliado) WHERE rif_comercio_aliado IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_andres_credencial_experiencia
    ON credencial_de_acceso (id_exper_promo) WHERE id_exper_promo IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_andres_pasa_por_hito
    ON pasa_por (id_estado, id_municipio, id_parroquia, id_hito);
CREATE INDEX IF NOT EXISTS idx_andres_accede_a_hito
    ON accede_a (id_estado, id_municipio, id_parroquia, id_hito);

CREATE INDEX IF NOT EXISTS idx_andres_cuenta_rol_estado
    ON seguridad.cuenta_usuario (rol, estado_cuenta);
CREATE INDEX IF NOT EXISTS idx_andres_auditoria_fecha
    ON seguridad.auditoria_operaciones (fecha_hora DESC);

COMMENT ON TABLE seguridad.cuenta_usuario IS
    'Autor: Andrés E. Gil B. (Equipo 9) | Tabla protegida [Usuario | Clave cifrada scrypt | Rol] aislada en esquema seguridad.';
COMMENT ON TABLE seguridad.auditoria_operaciones IS
    'Autor: Andrés E. Gil B. (Equipo 9) | Audit Log / Audit Trail inmutable de eventos críticos de seguridad y negocio.';
COMMENT ON FUNCTION fn_andres_calcular_estado_vigencia_incidencia(INTEGER) IS
    'Autor: Andrés E. Gil B. (Equipo 9) | RI4b: Evalúa vigencia de una incidencia activa respecto a su fecha límite.';
COMMENT ON PROCEDURE sp_andres_sincronizar_vigencias_cursor(INTEGER, INTEGER) IS
    'Autor: Andrés E. Gil B. (Equipo 9) | RI4b/RC4/RF-66: Procedimiento con CURSOR explícito e INOUT que sincroniza incidencias y credenciales vencidas.';
COMMENT ON VIEW v_andres_audit_trail_admin IS
    'Autor: Andrés E. Gil B. (Equipo 9) | Vista de Audit Trail para rol_administrador uniendo bitácora y cuentas sin exponer clave_cifrada.';

COMMIT;

-- ----------------------------------------------------------------------------
-- ARCHIVO: database/14_triggers_views_lilian.sql
-- ----------------------------------------------------------------------------
-- 14_triggers_views_lilian.sql | Autor: Lilian Morales | Equipo 9 - RutasVenezuela (ERE V1.1)
-- Módulo de vías, paradas, comercios aliados y experiencias promocionales (R14-R25).
--   1. Triggers de reglas explícitas: RD5 (vía con al menos un modo), participación total de
--      PARADA_TRASBORDO en SE_UBICA_EN, RT2 (trasbordo fuera de vías con cierre total),
--      RX3 (hitos de la experiencia dentro de su ruta) y RX4 (guía de la experiencia encabeza la ruta).
--   2. Funciones y procedimientos almacenados llamados desde los controladores de Express.
--   3. Vistas de seguridad (ocultan la cuenta bancaria del comercio y calculan datos derivados).
--   4. Índices secundarios para los filtros y uniones más usados del módulo.
-- NOTA: ejecutar después de 00..13 (puede ir antes o después de los otros 14_*). Es idempotente:
-- se puede volver a ejecutar sin borrar nada. Los permisos por rol se dan en 15_roles_andres.sql (3.9).
SET client_encoding TO 'UTF8';

BEGIN;

-- ============================================================================
-- 0. VERIFICACIÓN PREVIA: los datos actuales deben cumplir las reglas antes de crear los triggers
-- ============================================================================
DO $$
DECLARE
    v_n INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_n FROM via v
     WHERE NOT EXISTS (SELECT 1 FROM via_modos_de_recorrido m WHERE m.id_via = v.id_via);
    IF v_n > 0 THEN RAISE EXCEPTION 'Hay % vía(s) sin modo de recorrido. Corrígelas antes de crear los triggers.', v_n; END IF;

    SELECT COUNT(*) INTO v_n FROM parada_trasbordo p
     WHERE NOT EXISTS (SELECT 1 FROM se_ubica_en s WHERE s.codigo_oficial = p.codigo_oficial);
    IF v_n > 0 THEN RAISE EXCEPTION 'Hay % parada(s) sin vía. Corrígelas antes de crear los triggers.', v_n; END IF;

    SELECT COUNT(*) INTO v_n
      FROM transborda_en t
      JOIN se_ubica_en s ON s.codigo_oficial = t.codigo_oficial
      JOIN via v         ON v.id_via = s.id_via
     WHERE v.estado_transitabilidad = 'cierre total';
    IF v_n > 0 THEN RAISE EXCEPTION 'Hay % trasbordo(s) en vías con cierre total (RT2).', v_n; END IF;

    SELECT COUNT(*) INTO v_n
      FROM engloba e
      JOIN experiencia_promocional x ON x.id_exper_promo = e.id_exper_promo
     WHERE NOT EXISTS (
           SELECT 1 FROM incluye i
            WHERE (i.id_estado_ruta, i.id_municipio_ruta, i.id_ruta) = (x.id_estado, x.id_municipio, x.id_ruta)
              AND (i.id_estado_hito, i.id_municipio_hito, i.id_parroquia, i.id_hito)
                = (e.id_estado, e.id_municipio, e.id_parroquia, e.id_hito));
    IF v_n > 0 THEN RAISE EXCEPTION 'Hay % hito(s) de experiencias fuera de su ruta (RX3).', v_n; END IF;

    SELECT COUNT(*) INTO v_n FROM experiencia_promocional x
     WHERE NOT EXISTS (SELECT 1 FROM encabeza en
                        WHERE en.id_guia = x.id_guia
                          AND (en.id_estado, en.id_municipio, en.id_ruta) = (x.id_estado, x.id_municipio, x.id_ruta));
    IF v_n > 0 THEN RAISE EXCEPTION 'Hay % experiencia(s) cuyo guía no encabeza la ruta (RX4).', v_n; END IF;
END
$$;


-- ============================================================================
-- 1. FUNCIONES AUXILIARES (también las usan las vistas y los controladores)
-- ============================================================================

-- RT2: una parada solo puede ofrecerse como trasbordo si ninguna de sus vías tiene cierre total.
CREATE OR REPLACE FUNCTION fn_lilian_parada_apta_trasbordo(p_codigo VARCHAR)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
AS $$
    SELECT NOT EXISTS (
        SELECT 1
          FROM se_ubica_en s
          JOIN via v ON v.id_via = s.id_via
         WHERE s.codigo_oficial = p_codigo
           AND v.estado_transitabilidad = 'cierre total');
$$;

-- Estado de una experiencia según la fecha de hoy (dato derivado: no se guarda en la tabla).
CREATE OR REPLACE FUNCTION fn_lilian_estado_experiencia(p_activacion DATE, p_vencimiento DATE)
RETURNS VARCHAR
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
    IF CURRENT_DATE < p_activacion THEN
        RETURN 'por activar';
    ELSIF CURRENT_DATE <= p_vencimiento THEN
        RETURN 'vigente';
    END IF;
    RETURN 'vencida';
END;
$$;

-- RX3: nombres de los hitos de una experiencia que NO están en su ruta (NULL si todos están).
CREATE OR REPLACE FUNCTION fn_lilian_hitos_fuera_de_ruta(p_id_exper_promo INTEGER)
RETURNS TEXT
LANGUAGE sql
STABLE
AS $$
    SELECT string_agg(h.nombre_hito, ', ' ORDER BY h.nombre_hito)
      FROM engloba e
      JOIN experiencia_promocional x ON x.id_exper_promo = e.id_exper_promo
      JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito)
                   = (e.id_estado, e.id_municipio, e.id_parroquia, e.id_hito)
     WHERE e.id_exper_promo = p_id_exper_promo
       AND NOT EXISTS (
           SELECT 1 FROM incluye i
            WHERE (i.id_estado_ruta, i.id_municipio_ruta, i.id_ruta) = (x.id_estado, x.id_municipio, x.id_ruta)
              AND (i.id_estado_hito, i.id_municipio_hito, i.id_parroquia, i.id_hito)
                = (e.id_estado, e.id_municipio, e.id_parroquia, e.id_hito));
$$;


-- ============================================================================
-- 2. TRIGGERS DE REGLAS EXPLÍCITAS
--    Modelo evento-condición-acción (Elmasri y Navathe, cap. 24.1). Las reglas de "al menos uno"
--    se revisan al final de la transacción (consideración diferida, sec. 24.1.2), porque la fila
--    hija (modo o vía) se inserta después de la fila padre.
-- ============================================================================

-- 2.1 RD5: toda vía permite al menos un modo de recorrido (VIA_MODOS_DE_RECORRIDO 1..n)
CREATE OR REPLACE FUNCTION fn_lilian_trg_rd5_via_con_modo()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_id_via INTEGER;
    v_nombre VARCHAR;
BEGIN
    v_id_via := CASE WHEN TG_TABLE_NAME = 'via' THEN NEW.id_via ELSE OLD.id_via END;

    SELECT nombre_via INTO v_nombre FROM via WHERE id_via = v_id_via;
    IF NOT FOUND THEN
        RETURN NULL;  -- la vía se borró completa: no queda nada que revisar
    END IF;

    IF NOT EXISTS (SELECT 1 FROM via_modos_de_recorrido WHERE id_via = v_id_via) THEN
        RAISE EXCEPTION 'La vía "%" debe permitir al menos un modo de recorrido.', v_nombre
              USING HINT = 'RD5';
    END IF;
    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_lilian_rd5_via ON via;
CREATE CONSTRAINT TRIGGER trg_lilian_rd5_via
AFTER INSERT ON via
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION fn_lilian_trg_rd5_via_con_modo();

DROP TRIGGER IF EXISTS trg_lilian_rd5_modos ON via_modos_de_recorrido;
CREATE CONSTRAINT TRIGGER trg_lilian_rd5_modos
AFTER DELETE OR UPDATE ON via_modos_de_recorrido
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION fn_lilian_trg_rd5_via_con_modo();


-- 2.2 Participación total: toda parada de trasbordo se ubica en al menos una vía (SE_UBICA_EN 1..n)
CREATE OR REPLACE FUNCTION fn_lilian_trg_parada_con_via()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_codigo VARCHAR;
    v_nombre VARCHAR;
BEGIN
    v_codigo := CASE WHEN TG_TABLE_NAME = 'parada_trasbordo' THEN NEW.codigo_oficial ELSE OLD.codigo_oficial END;

    SELECT nombre_parada INTO v_nombre FROM parada_trasbordo WHERE codigo_oficial = v_codigo;
    IF NOT FOUND THEN
        RETURN NULL;  -- la parada se borró completa
    END IF;

    IF NOT EXISTS (SELECT 1 FROM se_ubica_en WHERE codigo_oficial = v_codigo) THEN
        RAISE EXCEPTION 'La parada "%" debe estar ubicada en al menos una vía.', v_nombre
              USING HINT = 'SE_UBICA_EN (1,n)';
    END IF;
    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_lilian_parada_con_via ON parada_trasbordo;
CREATE CONSTRAINT TRIGGER trg_lilian_parada_con_via
AFTER INSERT ON parada_trasbordo
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION fn_lilian_trg_parada_con_via();

DROP TRIGGER IF EXISTS trg_lilian_se_ubica_en_no_vacio ON se_ubica_en;
CREATE CONSTRAINT TRIGGER trg_lilian_se_ubica_en_no_vacio
AFTER DELETE OR UPDATE ON se_ubica_en
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION fn_lilian_trg_parada_con_via();


-- 2.3 RT2: una parada ubicada en una vía con "cierre total" no puede ofrecerse como trasbordo.
--     Se vigila desde los tres lados: TRANSBORDA_EN, SE_UBICA_EN y VIA.

-- a) Al agregar o cambiar un trasbordo
CREATE OR REPLACE FUNCTION fn_lilian_trg_rt2_transborda_en()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_parada VARCHAR;
    v_via    VARCHAR;
BEGIN
    SELECT p.nombre_parada, v.nombre_via
      INTO v_parada, v_via
      FROM se_ubica_en s
      JOIN via v              ON v.id_via = s.id_via
      JOIN parada_trasbordo p ON p.codigo_oficial = s.codigo_oficial
     WHERE s.codigo_oficial = NEW.codigo_oficial
       AND v.estado_transitabilidad = 'cierre total'
     LIMIT 1;

    IF FOUND THEN
        RAISE EXCEPTION 'La parada "%" no puede ser de trasbordo porque la vía "%" tiene cierre total.', v_parada, v_via
              USING HINT = 'RT2';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lilian_rt2_transborda_en ON transborda_en;
CREATE TRIGGER trg_lilian_rt2_transborda_en
BEFORE INSERT OR UPDATE ON transborda_en
FOR EACH ROW
EXECUTE FUNCTION fn_lilian_trg_rt2_transborda_en();

-- b) Al ubicar en una vía cerrada una parada que ya es trasbordo
CREATE OR REPLACE FUNCTION fn_lilian_trg_rt2_se_ubica_en()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_parada VARCHAR;
    v_via    VARCHAR;
BEGIN
    SELECT p.nombre_parada, v.nombre_via
      INTO v_parada, v_via
      FROM via v, parada_trasbordo p
     WHERE v.id_via = NEW.id_via
       AND p.codigo_oficial = NEW.codigo_oficial
       AND v.estado_transitabilidad = 'cierre total'
       AND EXISTS (SELECT 1 FROM transborda_en t WHERE t.codigo_oficial = NEW.codigo_oficial);

    IF FOUND THEN
        RAISE EXCEPTION 'La parada "%" es trasbordo de una ruta y no puede ubicarse en la vía "%", que tiene cierre total.', v_parada, v_via
              USING HINT = 'RT2';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lilian_rt2_se_ubica_en ON se_ubica_en;
CREATE TRIGGER trg_lilian_rt2_se_ubica_en
BEFORE INSERT OR UPDATE ON se_ubica_en
FOR EACH ROW
EXECUTE FUNCTION fn_lilian_trg_rt2_se_ubica_en();

-- c) Al cerrar totalmente una vía que tiene paradas de trasbordo (trigger con cláusula WHEN)
CREATE OR REPLACE FUNCTION fn_lilian_trg_rt2_via()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_paradas TEXT;
BEGIN
    SELECT string_agg(DISTINCT p.nombre_parada, ', ')
      INTO v_paradas
      FROM se_ubica_en s
      JOIN transborda_en t    ON t.codigo_oficial = s.codigo_oficial
      JOIN parada_trasbordo p ON p.codigo_oficial = s.codigo_oficial
     WHERE s.id_via = NEW.id_via;

    IF v_paradas IS NOT NULL THEN
        RAISE EXCEPTION 'No se puede cerrar totalmente la vía "%": tiene paradas de trasbordo (%). Primero quítalas de sus rutas o cámbialas de vía.', NEW.nombre_via, v_paradas
              USING HINT = 'RT2';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lilian_rt2_via ON via;
CREATE TRIGGER trg_lilian_rt2_via
BEFORE UPDATE OF estado_transitabilidad ON via
FOR EACH ROW
WHEN (NEW.estado_transitabilidad = 'cierre total'
      AND OLD.estado_transitabilidad IS DISTINCT FROM NEW.estado_transitabilidad)
EXECUTE FUNCTION fn_lilian_trg_rt2_via();


-- 2.4 RX3: los hitos que engloba una experiencia forman parte de la ruta de esa experiencia.
--     Se revisa al final de la transacción porque la experiencia y sus hitos se guardan juntos.
CREATE OR REPLACE FUNCTION fn_lilian_trg_rx3()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    r         RECORD;
    v_fuera   TEXT;
    v_id      INTEGER;
    v_ruta    INTEGER[];
BEGIN
    -- Qué experiencias hay que revisar depende de la tabla que disparó el trigger
    IF TG_TABLE_NAME = 'incluye' THEN
        v_ruta := ARRAY[OLD.id_estado_ruta, OLD.id_municipio_ruta, OLD.id_ruta];
    ELSE
        v_id := NEW.id_exper_promo;  -- engloba o experiencia_promocional
    END IF;

    FOR r IN
        SELECT x.id_exper_promo, x.titulo_exper_promo
          FROM experiencia_promocional x
         WHERE x.id_exper_promo = v_id
            OR ARRAY[x.id_estado, x.id_municipio, x.id_ruta] = v_ruta
    LOOP
        v_fuera := fn_lilian_hitos_fuera_de_ruta(r.id_exper_promo);
        IF v_fuera IS NOT NULL THEN
            RAISE EXCEPTION 'La experiencia "%" incluye hitos que no forman parte de su ruta: %.', r.titulo_exper_promo, v_fuera
                  USING HINT = 'RX3';
        END IF;
    END LOOP;
    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_lilian_rx3_engloba ON engloba;
CREATE CONSTRAINT TRIGGER trg_lilian_rx3_engloba
AFTER INSERT OR UPDATE ON engloba
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION fn_lilian_trg_rx3();

DROP TRIGGER IF EXISTS trg_lilian_rx3_experiencia ON experiencia_promocional;
CREATE CONSTRAINT TRIGGER trg_lilian_rx3_experiencia
AFTER UPDATE OF id_estado, id_municipio, id_ruta ON experiencia_promocional
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION fn_lilian_trg_rx3();

DROP TRIGGER IF EXISTS trg_lilian_rx3_incluye ON incluye;
CREATE CONSTRAINT TRIGGER trg_lilian_rx3_incluye
AFTER DELETE OR UPDATE ON incluye
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION fn_lilian_trg_rx3();


-- 2.5 RX4: el guía que dirige una experiencia encabeza la ruta de esa experiencia.
-- a) Al crear la experiencia o cambiar su guía o su ruta
CREATE OR REPLACE FUNCTION fn_lilian_trg_rx4_experiencia()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_guia VARCHAR;
    v_ruta VARCHAR;
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM encabeza en
         WHERE en.id_guia = NEW.id_guia
           AND (en.id_estado, en.id_municipio, en.id_ruta) = (NEW.id_estado, NEW.id_municipio, NEW.id_ruta)
    ) THEN
        SELECT acreditacion INTO v_guia FROM guia WHERE id_guia = NEW.id_guia;
        SELECT nombre_ruta  INTO v_ruta FROM ruta
         WHERE (id_estado, id_municipio, id_ruta) = (NEW.id_estado, NEW.id_municipio, NEW.id_ruta);
        RAISE EXCEPTION 'El guía "%" no encabeza la ruta "%". Elige un guía que encabece esa ruta.',
              COALESCE(v_guia, NEW.id_guia::TEXT), COALESCE(v_ruta, 'indicada')
              USING HINT = 'RX4';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lilian_rx4_experiencia ON experiencia_promocional;
CREATE TRIGGER trg_lilian_rx4_experiencia
BEFORE INSERT OR UPDATE OF id_guia, id_estado, id_municipio, id_ruta ON experiencia_promocional
FOR EACH ROW
EXECUTE FUNCTION fn_lilian_trg_rx4_experiencia();

-- b) Al quitar a un guía de una ruta (ENCABEZA) que todavía tiene experiencias con él
CREATE OR REPLACE FUNCTION fn_lilian_trg_rx4_encabeza()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_titulos TEXT;
BEGIN
    IF EXISTS (SELECT 1 FROM encabeza en
                WHERE en.id_guia = OLD.id_guia
                  AND (en.id_estado, en.id_municipio, en.id_ruta) = (OLD.id_estado, OLD.id_municipio, OLD.id_ruta)) THEN
        RETURN NULL;  -- la fila sigue existiendo (por ejemplo, un UPDATE que no cambió la clave)
    END IF;

    SELECT string_agg(x.titulo_exper_promo, ', ' ORDER BY x.titulo_exper_promo)
      INTO v_titulos
      FROM experiencia_promocional x
     WHERE x.id_guia = OLD.id_guia
       AND (x.id_estado, x.id_municipio, x.id_ruta) = (OLD.id_estado, OLD.id_municipio, OLD.id_ruta);

    IF v_titulos IS NOT NULL THEN
        RAISE EXCEPTION 'El guía no puede dejar de encabezar la ruta: dirige las experiencias %.', v_titulos
              USING HINT = 'RX4';
    END IF;
    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_lilian_rx4_encabeza ON encabeza;
CREATE CONSTRAINT TRIGGER trg_lilian_rx4_encabeza
AFTER DELETE OR UPDATE ON encabeza
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION fn_lilian_trg_rx4_encabeza();


-- ============================================================================
-- 3. PROCEDIMIENTOS Y FUNCIONES QUE LLAMAN LOS CONTROLADORES
-- ============================================================================

-- RF-31: la institución o el administrador cambia la transitabilidad de una vía.
-- Si la vía pasa a "cierre total" y tiene trasbordos, el trigger 2.3 c) lo impide (RT2).
CREATE OR REPLACE PROCEDURE sp_lilian_cambiar_transitabilidad(
    p_id_via INTEGER,
    p_estado VARCHAR
)
LANGUAGE plpgsql
AS $$
BEGIN
    IF p_estado NOT IN ('abierta', 'cierre parcial', 'cierre total') THEN
        RAISE EXCEPTION 'El estado de transitabilidad "%" no es válido.', p_estado
              USING ERRCODE = '22023', HINT = 'RD5b';
    END IF;

    UPDATE via SET estado_transitabilidad = p_estado WHERE id_via = p_id_via;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'La vía % no existe.', p_id_via USING ERRCODE = 'P0002';
    END IF;
END;
$$;

-- RF-37: la institución o el administrador cambia el estado operativo de una parada.
CREATE OR REPLACE PROCEDURE sp_lilian_cambiar_estado_parada(
    p_codigo VARCHAR,
    p_estado VARCHAR
)
LANGUAGE plpgsql
AS $$
BEGIN
    IF p_estado NOT IN ('activa', 'en mantenimiento', 'fuera de servicio') THEN
        RAISE EXCEPTION 'El estado de parada "%" no es válido.', p_estado
              USING ERRCODE = '22023', HINT = 'RD6';
    END IF;

    UPDATE parada_trasbordo SET estado_parada = p_estado WHERE codigo_oficial = p_codigo;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'La parada % no existe.', p_codigo USING ERRCODE = 'P0002';
    END IF;
END;
$$;

-- RF-57: crea una experiencia con sus hitos (ENGLOBA) en un solo paso y devuelve su id.
-- p_hitos es una lista JSON: [{"id_estado":1,"id_municipio":1,"id_parroquia":3,"id_hito":5}, ...]
-- RX1, RX2 y RD7 los cuidan los CHECK/UNIQUE de la tabla; RX3 y RX4, los triggers 2.4 y 2.5.
CREATE OR REPLACE FUNCTION fn_lilian_crear_experiencia(
    p_titulo        VARCHAR,
    p_activacion    DATE,
    p_descripcion   VARCHAR,
    p_precio        NUMERIC,
    p_cupo          INTEGER,
    p_descuento     NUMERIC,
    p_vencimiento   DATE,
    p_codigo        VARCHAR,
    p_rif           VARCHAR,
    p_id_guia       INTEGER,
    p_id_estado     INTEGER,
    p_id_municipio  INTEGER,
    p_id_ruta       INTEGER,
    p_hitos         JSONB
)
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_id INTEGER;
BEGIN
    IF p_hitos IS NULL OR jsonb_typeof(p_hitos) <> 'array' OR jsonb_array_length(p_hitos) = 0 THEN
        RAISE EXCEPTION 'La experiencia debe incluir al menos un hito.' USING ERRCODE = '22023';
    END IF;

    INSERT INTO experiencia_promocional (
        titulo_exper_promo, fecha_activacion, descripcion_exper_promo, precio, cupo_maximo,
        porcentaje_descuento, fecha_vencimiento, codigo_promocional, rif_comercio_aliado,
        id_guia, id_estado, id_municipio, id_ruta)
    VALUES (
        p_titulo, p_activacion, p_descripcion, p_precio, p_cupo,
        p_descuento, p_vencimiento, NULLIF(p_codigo, ''), p_rif,
        p_id_guia, p_id_estado, p_id_municipio, p_id_ruta)
    RETURNING id_exper_promo INTO v_id;

    INSERT INTO engloba (id_estado, id_municipio, id_parroquia, id_hito, id_exper_promo)
    SELECT DISTINCT x.id_estado, x.id_municipio, x.id_parroquia, x.id_hito, v_id
      FROM jsonb_to_recordset(p_hitos) AS x(id_estado INTEGER, id_municipio INTEGER, id_parroquia INTEGER, id_hito INTEGER);

    RETURN v_id;
END;
$$;

-- RF-59: reemplaza los hitos de una experiencia existente.
CREATE OR REPLACE PROCEDURE sp_lilian_reemplazar_hitos_experiencia(
    p_id_exper_promo INTEGER,
    p_hitos          JSONB
)
LANGUAGE plpgsql
AS $$
BEGIN
    IF p_hitos IS NULL OR jsonb_typeof(p_hitos) <> 'array' OR jsonb_array_length(p_hitos) = 0 THEN
        RAISE EXCEPTION 'La experiencia debe incluir al menos un hito.' USING ERRCODE = '22023';
    END IF;

    DELETE FROM engloba WHERE id_exper_promo = p_id_exper_promo;

    INSERT INTO engloba (id_estado, id_municipio, id_parroquia, id_hito, id_exper_promo)
    SELECT DISTINCT x.id_estado, x.id_municipio, x.id_parroquia, x.id_hito, p_id_exper_promo
      FROM jsonb_to_recordset(p_hitos) AS x(id_estado INTEGER, id_municipio INTEGER, id_parroquia INTEGER, id_hito INTEGER);
END;
$$;


-- ============================================================================
-- 4. VISTAS DE SEGURIDAD Y DE CONSULTA
-- ============================================================================

-- Comercios sin la cuenta bancaria completa (solo los 4 últimos dígitos)
CREATE OR REPLACE VIEW v_comercios_publico AS
SELECT c.rif_comercio_aliado,
       c.razon_social,
       c.categoria_comercio_aliado,
       c.aforo,
       c.nro_permiso_sanitario,
       to_char(c.hora_apertura_comercio_aliado, 'HH24:MI') AS hora_apertura_comercio_aliado,
       to_char(c.hora_cierre_comercio_aliado, 'HH24:MI')   AS hora_cierre_comercio_aliado,
       '****' || right(c.cuenta_bancaria, 4)               AS cuenta_bancaria_enmascarada,
       (SELECT COUNT(*)::int FROM experiencia_promocional ex
         WHERE ex.rif_comercio_aliado = c.rif_comercio_aliado) AS total_experiencias,
       (SELECT COUNT(*)::int FROM experiencia_promocional ex
         WHERE ex.rif_comercio_aliado = c.rif_comercio_aliado
           AND fn_lilian_estado_experiencia(ex.fecha_activacion, ex.fecha_vencimiento) = 'vigente') AS experiencias_vigentes
  FROM comercio_aliado c;

-- Vías con sus modos, sus conexiones y cuántas paradas tienen
CREATE OR REPLACE VIEW v_vias_publico AS
SELECT v.id_via,
       v.nombre_via,
       v.tipo_de_infraestructura,
       v.condiciones_de_terreno,
       v.tridimensionalidad,
       v.estado_transitabilidad,
       COALESCE((SELECT json_agg(m.modos_de_recorrido ORDER BY m.modos_de_recorrido)
                   FROM via_modos_de_recorrido m WHERE m.id_via = v.id_via), '[]') AS modos_de_recorrido,
       COALESCE((SELECT json_agg(json_build_object('id_via', s.id_via, 'nombre_via', s.nombre_via) ORDER BY s.nombre_via)
                   FROM conecta c JOIN via s ON s.id_via = c.id_via_siguiente
                  WHERE c.id_via_anterior = v.id_via), '[]') AS vias_siguientes,
       COALESCE((SELECT json_agg(json_build_object('id_via', a.id_via, 'nombre_via', a.nombre_via) ORDER BY a.nombre_via)
                   FROM conecta c JOIN via a ON a.id_via = c.id_via_anterior
                  WHERE c.id_via_siguiente = v.id_via), '[]') AS vias_anteriores,
       (SELECT COUNT(*)::int FROM se_ubica_en su WHERE su.id_via = v.id_via) AS total_paradas
  FROM via v;

-- Paradas con territorio, instalaciones, vías y si pueden ofrecerse como trasbordo (RT2)
CREATE OR REPLACE VIEW v_paradas_publico AS
SELECT p.codigo_oficial,
       p.nombre_parada,
       p.modalidad_transporte,
       p.tarifa_basica,
       p.capac_maxima,
       p.frecuencia_paso_min,
       p.accesibilidad_parada,
       p.latitud_parada,
       p.longitud_parada,
       p.elevacion_parada,
       to_char(p.hora_apertura_parada, 'HH24:MI') AS hora_apertura_parada,
       to_char(p.hora_cierre_parada, 'HH24:MI')   AS hora_cierre_parada,
       p.estado_parada,
       p.tiene_estacionamiento,
       p.id_estado,
       p.id_municipio,
       p.id_parroquia,
       pq.nombre_parroquia,
       m.nombre_municipio,
       e.nombre_estado,
       COALESCE((SELECT json_agg(i.instalaciones ORDER BY i.instalaciones)
                   FROM parada_instalaciones i WHERE i.codigo_oficial = p.codigo_oficial), '[]') AS instalaciones,
       COALESCE((SELECT json_agg(json_build_object('id_via', v.id_via, 'nombre_via', v.nombre_via,
                                                   'estado_transitabilidad', v.estado_transitabilidad)
                                 ORDER BY v.nombre_via)
                   FROM se_ubica_en s JOIN via v ON v.id_via = s.id_via
                  WHERE s.codigo_oficial = p.codigo_oficial), '[]') AS vias,
       fn_lilian_parada_apta_trasbordo(p.codigo_oficial) AS apta_trasbordo
  FROM parada_trasbordo p
  JOIN parroquia pq ON (pq.id_estado, pq.id_municipio, pq.id_parroquia) = (p.id_estado, p.id_municipio, p.id_parroquia)
  JOIN municipio m  ON (m.id_estado, m.id_municipio) = (p.id_estado, p.id_municipio)
  JOIN estado e     ON e.id_estado = p.id_estado;

-- Experiencias con estado, precio final, días para vencer, cupo disponible y sus hitos
CREATE OR REPLACE VIEW v_experiencias_publico AS
SELECT ex.id_exper_promo,
       ex.titulo_exper_promo,
       to_char(ex.fecha_activacion, 'YYYY-MM-DD')  AS fecha_activacion,
       to_char(ex.fecha_vencimiento, 'YYYY-MM-DD') AS fecha_vencimiento,
       ex.descripcion_exper_promo,
       ex.precio,
       ex.cupo_maximo,
       ex.porcentaje_descuento,
       ex.codigo_promocional,
       ROUND(ex.precio * (1 - ex.porcentaje_descuento / 100), 2) AS precio_final,
       fn_lilian_estado_experiencia(ex.fecha_activacion, ex.fecha_vencimiento) AS estado_promo,
       (ex.fecha_vencimiento - CURRENT_DATE) AS dias_para_vencer,
       (ex.cupo_maximo - COALESCE((SELECT SUM(c.nro_beneficiarios) FROM credencial_de_acceso c
                                    WHERE c.id_exper_promo = ex.id_exper_promo
                                      AND c.estado_credencial IN ('emitido', 'canjeado')), 0))::int AS cupo_disponible,
       ex.rif_comercio_aliado,
       ca.razon_social,
       ca.categoria_comercio_aliado,
       ex.id_guia,
       g.nro_rtn,
       g.licencia,
       g.acreditacion AS guia_acreditacion,
       ex.id_estado,
       ex.id_municipio,
       ex.id_ruta,
       r.nombre_ruta,
       m.nombre_municipio,
       e.nombre_estado,
       COALESCE((SELECT json_agg(json_build_object(
                          'id_estado', h.id_estado, 'id_municipio', h.id_municipio,
                          'id_parroquia', h.id_parroquia, 'id_hito', h.id_hito, 'nombre_hito', h.nombre_hito)
                        ORDER BY h.nombre_hito)
                   FROM engloba eg
                   JOIN hito h ON (h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito)
                                = (eg.id_estado, eg.id_municipio, eg.id_parroquia, eg.id_hito)
                  WHERE eg.id_exper_promo = ex.id_exper_promo), '[]') AS hitos
  FROM experiencia_promocional ex
  JOIN comercio_aliado ca ON ca.rif_comercio_aliado = ex.rif_comercio_aliado
  JOIN guia g             ON g.id_guia = ex.id_guia
  JOIN ruta r      ON (r.id_estado, r.id_municipio, r.id_ruta) = (ex.id_estado, ex.id_municipio, ex.id_ruta)
  JOIN municipio m ON (m.id_estado, m.id_municipio) = (ex.id_estado, ex.id_municipio)
  JOIN estado e    ON e.id_estado = ex.id_estado;


-- ============================================================================
-- 5. ÍNDICES SECUNDARIOS (filtros y uniones frecuentes del módulo)
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_lilian_via_transitabilidad   ON via (estado_transitabilidad);
CREATE INDEX IF NOT EXISTS idx_lilian_se_ubica_en_via       ON se_ubica_en (id_via);
CREATE INDEX IF NOT EXISTS idx_lilian_conecta_siguiente     ON conecta (id_via_siguiente);
CREATE INDEX IF NOT EXISTS idx_lilian_comprende_via         ON comprende (id_via);
CREATE INDEX IF NOT EXISTS idx_lilian_parada_territorio     ON parada_trasbordo (id_estado, id_municipio, id_parroquia);
CREATE INDEX IF NOT EXISTS idx_lilian_parada_modalidad_est  ON parada_trasbordo (modalidad_transporte, estado_parada);
CREATE INDEX IF NOT EXISTS idx_lilian_cercana_a_hito        ON cercana_a (id_estado, id_municipio, id_parroquia, id_hito);
CREATE INDEX IF NOT EXISTS idx_lilian_transborda_en_ruta    ON transborda_en (id_estado, id_municipio, id_ruta);
CREATE INDEX IF NOT EXISTS idx_lilian_experiencia_ruta      ON experiencia_promocional (id_estado, id_municipio, id_ruta);
CREATE INDEX IF NOT EXISTS idx_lilian_experiencia_guia      ON experiencia_promocional (id_guia);
CREATE INDEX IF NOT EXISTS idx_lilian_experiencia_comercio  ON experiencia_promocional (rif_comercio_aliado);
CREATE INDEX IF NOT EXISTS idx_lilian_experiencia_vigencia  ON experiencia_promocional (fecha_activacion, fecha_vencimiento);
CREATE INDEX IF NOT EXISTS idx_lilian_engloba_experiencia   ON engloba (id_exper_promo);


-- ============================================================================
-- 6. DOCUMENTACIÓN EN EL CATÁLOGO (COMMENT ON)
-- ============================================================================
COMMENT ON FUNCTION fn_lilian_parada_apta_trasbordo(VARCHAR) IS
    'Autor: Lilian Morales (Equipo 9) | RT2: true si ninguna vía de la parada tiene cierre total.';
COMMENT ON FUNCTION fn_lilian_estado_experiencia(DATE, DATE) IS
    'Autor: Lilian Morales (Equipo 9) | Estado derivado de una experiencia: por activar, vigente o vencida.';
COMMENT ON FUNCTION fn_lilian_hitos_fuera_de_ruta(INTEGER) IS
    'Autor: Lilian Morales (Equipo 9) | RX3: hitos de la experiencia que no están en su ruta.';
COMMENT ON PROCEDURE sp_lilian_cambiar_transitabilidad(INTEGER, VARCHAR) IS
    'Autor: Lilian Morales (Equipo 9) | RF-31: cambia la transitabilidad de una vía (RT2 lo vigila un trigger).';
COMMENT ON PROCEDURE sp_lilian_cambiar_estado_parada(VARCHAR, VARCHAR) IS
    'Autor: Lilian Morales (Equipo 9) | RF-37: cambia el estado operativo de una parada.';
COMMENT ON FUNCTION fn_lilian_crear_experiencia(VARCHAR, DATE, VARCHAR, NUMERIC, INTEGER, NUMERIC, DATE, VARCHAR, VARCHAR, INTEGER, INTEGER, INTEGER, INTEGER, JSONB) IS
    'Autor: Lilian Morales (Equipo 9) | RF-57: crea una experiencia con sus hitos y devuelve su id.';
COMMENT ON PROCEDURE sp_lilian_reemplazar_hitos_experiencia(INTEGER, JSONB) IS
    'Autor: Lilian Morales (Equipo 9) | RF-59: reemplaza los hitos (ENGLOBA) de una experiencia.';
COMMENT ON VIEW v_comercios_publico IS
    'Autor: Lilian Morales (Equipo 9) | Comercios aliados con la cuenta bancaria enmascarada.';
COMMENT ON VIEW v_vias_publico IS
    'Autor: Lilian Morales (Equipo 9) | Vías con modos, conexiones y total de paradas.';
COMMENT ON VIEW v_paradas_publico IS
    'Autor: Lilian Morales (Equipo 9) | Paradas con territorio, instalaciones, vías y aptitud de trasbordo (RT2).';
COMMENT ON VIEW v_experiencias_publico IS
    'Autor: Lilian Morales (Equipo 9) | Experiencias con estado, precio final, cupo disponible e hitos.';

COMMIT;

-- ----------------------------------------------------------------------------
-- ARCHIVO: database/14_views_indices_plpgsql_luis.sql
-- ----------------------------------------------------------------------------
-- 14_views_indices_plpgsql_luis.sql | Autor: Luis | Equipo 9 - RutasVenezuela
-- Implementa Vistas de seguridad, Índices, Funciones, Procedimientos Almacenados,
-- Triggers de reglas explícitas (RR2, RR3, RR5) y Seguridad Lógica (roles + GRANT/REVOKE).
SET client_encoding TO 'UTF8';

BEGIN;

-- ============================================================================
-- 1. VISTAS DE SEGURIDAD (Clase 30 nov: vistas para dar permisos sin exponer tablas base)
-- ============================================================================

-- Vista pública de hitos con ubicación territorial, categorías y conteo AR
CREATE OR REPLACE VIEW v_hitos_publico AS
SELECT h.id_estado,
       h.id_municipio,
       h.id_parroquia,
       h.id_hito,
       h.nombre_hito,
       e.nombre_estado,
       m.nombre_municipio,
       p.nombre_parroquia,
       h.latitud_hito,
       h.longitud_hito,
       h.elevacion_hito,
       h.estado_operativo_hito,
       h.es_libre_acceso,
       h.hora_apertura_hito,
       h.horario_cierre_hito,
       COALESCE(array_agg(DISTINCT hc.categoria_hito) FILTER (WHERE hc.categoria_hito IS NOT NULL), '{}') AS categorias,
       COUNT(DISTINCT pa.id_recurso_tridimensional)::int AS anclajes_count
  FROM hito h
  JOIN parroquia p USING (id_estado, id_municipio, id_parroquia)
  JOIN municipio m USING (id_estado, id_municipio)
  JOIN estado e    USING (id_estado)
  LEFT JOIN hito_categoria hc USING (id_estado, id_municipio, id_parroquia, id_hito)
  LEFT JOIN punto_de_anclaje pa USING (id_estado, id_municipio, id_parroquia, id_hito)
 GROUP BY h.id_estado, h.id_municipio, h.id_parroquia, h.id_hito,
          e.nombre_estado, m.nombre_municipio, p.nombre_parroquia;

-- Vista pública de rutas (oculta id_visitante de ruta_dinamica por privacidad)
CREATE OR REPLACE VIEW v_rutas_publico AS
SELECT r.id_estado,
       r.id_municipio,
       r.id_ruta,
       r.nombre_ruta,
       e.nombre_estado,
       m.nombre_municipio,
       r.duracion_estimada,
       r.nivel_dificultad,
       r.mejor_horario_inicio,
       CASE WHEN rf.id_ruta IS NOT NULL THEN 'Fija' ELSE 'Dinámica' END AS tipo_ruta,
       rf.guia_curador,
       COUNT(DISTINCT i.orden_recorrido)::int AS total_hitos
  FROM ruta r
  JOIN estado e    USING (id_estado)
  JOIN municipio m USING (id_estado, id_municipio)
  LEFT JOIN ruta_fija rf USING (id_estado, id_municipio, id_ruta)
  LEFT JOIN incluye i ON i.id_estado_ruta = r.id_estado
                     AND i.id_municipio_ruta = r.id_municipio
                     AND i.id_ruta = r.id_ruta
 GROUP BY r.id_estado, r.id_municipio, r.id_ruta,
          e.nombre_estado, m.nombre_municipio, rf.id_ruta, rf.guia_curador;

-- Vista de puntos de anclaje AR con nombre y estado operativo del hito
CREATE OR REPLACE VIEW v_anclajes_ar AS
SELECT pa.id_recurso_tridimensional,
       pa.latitud,
       pa.longitud,
       pa.altitud,
       pa.azimut,
       pa.inclinacion,
       pa.rotacion,
       pa.radio_activacion,
       pa.escala,
       h.id_estado,
       h.id_municipio,
       h.id_parroquia,
       h.id_hito,
       h.nombre_hito,
       h.estado_operativo_hito,
       e.nombre_estado
  FROM punto_de_anclaje pa
  JOIN hito h   USING (id_estado, id_municipio, id_parroquia, id_hito)
  JOIN estado e USING (id_estado);

-- Vista resumen de recorridos sin exponer datos personales sensibles del visitante
CREATE OR REPLACE VIEW v_recorridos_resumen AS
SELECT c.id_estado,
       c.id_municipio,
       c.id_ruta,
       r.nombre_ruta,
       e.nombre_estado,
       m.nombre_municipio,
       c.fecha_hora_inicio,
       c.fecha_hora_fin,
       CASE WHEN c.fecha_hora_fin IS NULL THEN 'en curso' ELSE 'completado' END AS estado_recorrido,
       CASE WHEN c.fecha_hora_fin IS NOT NULL
            THEN ROUND(EXTRACT(EPOCH FROM (c.fecha_hora_fin - c.fecha_hora_inicio)) / 60.0)::int
            ELSE NULL END AS duracion_real_min
  FROM completa c
  JOIN ruta r      USING (id_estado, id_municipio, id_ruta)
  JOIN estado e    ON c.id_estado = e.id_estado
  JOIN municipio m ON c.id_estado = m.id_estado AND c.id_municipio = m.id_municipio;

-- ============================================================================
-- 2. ÍNDICES SECUNDARIOS (Clase 30 nov: optimización de búsquedas y joins)
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_hito_nombre           ON hito (nombre_hito);
CREATE INDEX IF NOT EXISTS idx_hito_estado_operativo ON hito (estado_operativo_hito);
CREATE INDEX IF NOT EXISTS idx_ruta_nombre           ON ruta (nombre_ruta);
CREATE INDEX IF NOT EXISTS idx_ruta_dificultad       ON ruta (nivel_dificultad);
CREATE INDEX IF NOT EXISTS idx_incluye_hito          ON incluye (id_estado_hito, id_municipio_hito, id_parroquia, id_hito);
CREATE INDEX IF NOT EXISTS idx_completa_ruta         ON completa (id_estado, id_municipio, id_ruta);

-- ============================================================================
-- 3. FUNCIONES Y PROCEDIMIENTOS ALMACENADOS (PL/pgSQL)
-- ============================================================================

-- Función: distancia euclidiana 3D aproximada en metros (RV-05 / Visor AR)
CREATE OR REPLACE FUNCTION fn_distancia_3d_metros(
    lat1 NUMERIC, lng1 NUMERIC, alt1 NUMERIC,
    lat2 NUMERIC, lng2 NUMERIC, alt2 NUMERIC
) RETURNS NUMERIC
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
    cos_lat NUMERIC;
    dx NUMERIC;
    dy NUMERIC;
    dz NUMERIC;
BEGIN
    cos_lat := COS(RADIANS((lat1 + lat2) / 2.0));
    dx := (lat1 - lat2) * 111320.0;
    dy := (lng1 - lng2) * 111320.0 * cos_lat;
    dz := COALESCE(alt1, 0) - COALESCE(alt2, 0);
    RETURN ROUND(SQRT(dx * dx + dy * dy + dz * dz)::NUMERIC, 2);
END;
$$;

-- Función: promedio de calificación, seguridad y total de reseñas de una ruta (RV-02, RV-04, RV-08)
CREATE OR REPLACE FUNCTION fn_promedio_ruta(
    p_id_estado INTEGER,
    p_id_municipio INTEGER,
    p_id_ruta INTEGER
) RETURNS TABLE (
    calificacion_promedio NUMERIC,
    seguridad_promedio NUMERIC,
    total_resenas INTEGER
)
LANGUAGE sql
STABLE
AS $$
    SELECT COALESCE(ROUND(AVG(ev.calificacion)::NUMERIC, 1), 0),
           COALESCE(ROUND(AVG(ev.seguridad_percibida)::NUMERIC, 1), 0),
           COUNT(*)::int
      FROM evaluacion ev
     WHERE ev.id_estado_ruta = p_id_estado
       AND ev.id_municipio_ruta = p_id_municipio
       AND ev.id_ruta = p_id_ruta;
$$;

-- Procedimiento almacenado: iniciar un recorrido en COMPLETA
CREATE OR REPLACE PROCEDURE sp_iniciar_recorrido(
    p_id_visitante INTEGER,
    p_id_estado INTEGER,
    p_id_municipio INTEGER,
    p_id_ruta INTEGER
)
LANGUAGE plpgsql
AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ruta
         WHERE id_estado = p_id_estado AND id_municipio = p_id_municipio AND id_ruta = p_id_ruta
    ) THEN
        RAISE EXCEPTION 'La ruta (%, %, %) no existe.', p_id_estado, p_id_municipio, p_id_ruta;
    END IF;

    INSERT INTO completa (id_visitante, id_estado, id_municipio, id_ruta, fecha_hora_inicio, fecha_hora_fin)
    VALUES (p_id_visitante, p_id_estado, p_id_municipio, p_id_ruta, NOW(), NULL);
END;
$$;

-- Procedimiento almacenado: finalizar un recorrido en curso en COMPLETA
CREATE OR REPLACE PROCEDURE sp_finalizar_recorrido(
    p_id_visitante INTEGER,
    p_id_estado INTEGER,
    p_id_municipio INTEGER,
    p_id_ruta INTEGER,
    p_fecha_inicio TIMESTAMP
)
LANGUAGE plpgsql
AS $$
BEGIN
    UPDATE completa
       SET fecha_hora_fin = NOW()
     WHERE id_visitante = p_id_visitante
       AND id_estado = p_id_estado
       AND id_municipio = p_id_municipio
       AND id_ruta = p_id_ruta
       AND fecha_hora_inicio = p_fecha_inicio
       AND fecha_hora_fin IS NULL;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'No existe un recorrido en curso para finalizar.';
    END IF;
END;
$$;

-- ============================================================================
-- 4. TRIGGERS DE REGLAS EXPLÍCITAS (RR2, RR3, RR5)
-- ============================================================================

-- RR2: orden_recorrido consecutivo 1..k sin huecos por ruta
CREATE OR REPLACE FUNCTION fn_trg_rr2_incluye()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_ie INTEGER;
    v_im INTEGER;
    v_ir INTEGER;
    v_cnt INTEGER;
    v_max INTEGER;
BEGIN
    IF TG_OP = 'DELETE' THEN
        v_ie := OLD.id_estado_ruta;
        v_im := OLD.id_municipio_ruta;
        v_ir := OLD.id_ruta;
    ELSE
        v_ie := NEW.id_estado_ruta;
        v_im := NEW.id_municipio_ruta;
        v_ir := NEW.id_ruta;
    END IF;

    SELECT COUNT(*)::int, COALESCE(MAX(orden_recorrido), 0)
      INTO v_cnt, v_max
      FROM incluye
     WHERE id_estado_ruta = v_ie
       AND id_municipio_ruta = v_im
       AND id_ruta = v_ir;

    IF v_cnt > 0 AND v_max <> v_cnt THEN
        RAISE EXCEPTION 'RR2 violada: la secuencia de hitos de la ruta (%, %, %) debe ser consecutiva 1..% sin huecos (max=%).',
            v_ie, v_im, v_ir, v_cnt, v_max;
    END IF;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_rr2_incluye ON incluye;
CREATE CONSTRAINT TRIGGER trg_rr2_incluye
AFTER INSERT OR UPDATE OR DELETE ON incluye
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION fn_trg_rr2_incluye();

-- RR3: el municipio del hito de orden 1 debe coincidir con el municipio de origen de la ruta
CREATE OR REPLACE FUNCTION fn_trg_rr3_incluye()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.orden_recorrido = 1 THEN
        IF NEW.id_estado_hito <> NEW.id_estado_ruta
           OR NEW.id_municipio_hito <> NEW.id_municipio_ruta THEN
            RAISE EXCEPTION 'RR3 violada: el hito de orden 1 debe pertenecer al municipio de origen de la ruta.';
        END IF;
    END IF;
    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_rr3_incluye ON incluye;
CREATE CONSTRAINT TRIGGER trg_rr3_incluye
AFTER INSERT OR UPDATE ON incluye
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION fn_trg_rr3_incluye();

-- RR5: fechas de recorrido no pueden estar en el futuro y fin > inicio
CREATE OR REPLACE FUNCTION fn_trg_rr5_completa()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.fecha_hora_inicio > NOW() THEN
        RAISE EXCEPTION 'RR5 violada: fecha_hora_inicio no puede estar en el futuro.';
    END IF;
    IF NEW.fecha_hora_fin IS NOT NULL THEN
        IF NEW.fecha_hora_fin <= NEW.fecha_hora_inicio THEN
            RAISE EXCEPTION 'RR5 violada: fecha_hora_fin debe ser posterior a fecha_hora_inicio.';
        END IF;
        IF NEW.fecha_hora_fin > NOW() THEN
            RAISE EXCEPTION 'RR5 violada: fecha_hora_fin no puede estar en el futuro.';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_rr5_completa ON completa;
CREATE TRIGGER trg_rr5_completa
BEFORE INSERT OR UPDATE ON completa
FOR EACH ROW
EXECUTE FUNCTION fn_trg_rr5_completa();

-- XOR: toda ruta debe ser exactamente ruta_fija XOR ruta_dinamica (herencia disjunta y total)
CREATE OR REPLACE FUNCTION fn_trg_ruta_xor_subtipo()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_ie INTEGER;
    v_im INTEGER;
    v_ir INTEGER;
    v_es_fija BOOLEAN;
    v_es_dinamica BOOLEAN;
BEGIN
    IF TG_OP = 'DELETE' THEN
        v_ie := OLD.id_estado;
        v_im := OLD.id_municipio;
        v_ir := OLD.id_ruta;
    ELSE
        v_ie := NEW.id_estado;
        v_im := NEW.id_municipio;
        v_ir := NEW.id_ruta;
    END IF;

    -- Si la ruta padre ya fue eliminada (ej. ON DELETE CASCADE), no hay nada que validar
    IF NOT EXISTS (
        SELECT 1 FROM ruta WHERE id_estado = v_ie AND id_municipio = v_im AND id_ruta = v_ir
    ) THEN
        RETURN NULL;
    END IF;

    v_es_fija := EXISTS (
        SELECT 1 FROM ruta_fija WHERE id_estado = v_ie AND id_municipio = v_im AND id_ruta = v_ir
    );
    v_es_dinamica := EXISTS (
        SELECT 1 FROM ruta_dinamica WHERE id_estado = v_ie AND id_municipio = v_im AND id_ruta = v_ir
    );

    IF v_es_fija = v_es_dinamica THEN
        RAISE EXCEPTION 'XOR violado: la ruta (%, %, %) debe pertenecer exactamente a ruta_fija o a ruta_dinamica.',
            v_ie, v_im, v_ir;
    END IF;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_ruta_xor_ruta ON ruta;
CREATE CONSTRAINT TRIGGER trg_ruta_xor_ruta
AFTER INSERT OR UPDATE ON ruta
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION fn_trg_ruta_xor_subtipo();

DROP TRIGGER IF EXISTS trg_ruta_xor_fija ON ruta_fija;
CREATE CONSTRAINT TRIGGER trg_ruta_xor_fija
AFTER INSERT OR UPDATE OR DELETE ON ruta_fija
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION fn_trg_ruta_xor_subtipo();

DROP TRIGGER IF EXISTS trg_ruta_xor_dinamica ON ruta_dinamica;
CREATE CONSTRAINT TRIGGER trg_ruta_xor_dinamica
AFTER INSERT OR UPDATE OR DELETE ON ruta_dinamica
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION fn_trg_ruta_xor_subtipo();

-- RH1: todo hito debe tener al menos una categoría en hito_categoria
CREATE OR REPLACE FUNCTION fn_trg_rh1_hito_categoria()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_ie INTEGER;
    v_im INTEGER;
    v_ip INTEGER;
    v_ih INTEGER;
BEGIN
    IF TG_OP = 'DELETE' THEN
        v_ie := OLD.id_estado;
        v_im := OLD.id_municipio;
        v_ip := OLD.id_parroquia;
        v_ih := OLD.id_hito;
    ELSE
        v_ie := NEW.id_estado;
        v_im := NEW.id_municipio;
        v_ip := NEW.id_parroquia;
        v_ih := NEW.id_hito;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM hito
         WHERE id_estado = v_ie AND id_municipio = v_im AND id_parroquia = v_ip AND id_hito = v_ih
    ) THEN
        RETURN NULL;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM hito_categoria
         WHERE id_estado = v_ie AND id_municipio = v_im AND id_parroquia = v_ip AND id_hito = v_ih
    ) THEN
        RAISE EXCEPTION 'RH1 violada: el hito (%, %, %, %) debe tener al menos una categoría en hito_categoria.',
            v_ie, v_im, v_ip, v_ih;
    END IF;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_rh1_hito ON hito;
CREATE CONSTRAINT TRIGGER trg_rh1_hito
AFTER INSERT OR UPDATE ON hito
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION fn_trg_rh1_hito_categoria();

DROP TRIGGER IF EXISTS trg_rh1_hito_cat ON hito_categoria;
CREATE CONSTRAINT TRIGGER trg_rh1_hito_cat
AFTER UPDATE OR DELETE ON hito_categoria
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION fn_trg_rh1_hito_categoria();

-- Cardinalidad (1,n) en incluye: toda ruta debe tener al menos un hito
CREATE OR REPLACE FUNCTION fn_trg_ruta_min_incluye()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_ie INTEGER;
    v_im INTEGER;
    v_ir INTEGER;
BEGIN
    IF TG_OP = 'DELETE' THEN
        v_ie := OLD.id_estado_ruta;
        v_im := OLD.id_municipio_ruta;
        v_ir := OLD.id_ruta;
    ELSIF TG_TABLE_NAME = 'ruta' THEN
        v_ie := NEW.id_estado;
        v_im := NEW.id_municipio;
        v_ir := NEW.id_ruta;
    ELSE
        v_ie := NEW.id_estado_ruta;
        v_im := NEW.id_municipio_ruta;
        v_ir := NEW.id_ruta;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM ruta WHERE id_estado = v_ie AND id_municipio = v_im AND id_ruta = v_ir
    ) THEN
        RETURN NULL;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM incluye
         WHERE id_estado_ruta = v_ie AND id_municipio_ruta = v_im AND id_ruta = v_ir
    ) THEN
        RAISE EXCEPTION 'Cardinalidad (1,n) violada: la ruta (%, %, %) debe incluir al menos un hito.',
            v_ie, v_im, v_ir;
    END IF;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_min_incluye_ruta ON ruta;
CREATE CONSTRAINT TRIGGER trg_min_incluye_ruta
AFTER INSERT OR UPDATE ON ruta
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION fn_trg_ruta_min_incluye();

DROP TRIGGER IF EXISTS trg_min_incluye_item ON incluye;
CREATE CONSTRAINT TRIGGER trg_min_incluye_item
AFTER UPDATE OR DELETE ON incluye
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION fn_trg_ruta_min_incluye();

-- ============================================================================
-- 5. SEGURIDAD LÓGICA (DCL: Roles no-superusuario, GRANT y REVOKE)
-- ============================================================================
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rol_visitante') THEN
        CREATE ROLE rol_visitante NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rol_guia') THEN
        CREATE ROLE rol_guia NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rol_institucion') THEN
        CREATE ROLE rol_institucion NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rol_comercio') THEN
        CREATE ROLE rol_comercio NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rutas_app_visitante') THEN
        CREATE ROLE rutas_app_visitante WITH LOGIN PASSWORD 'visitante_rv' IN ROLE rol_visitante;
    END IF;
END
$$;

-- Restringir acceso público por defecto y conceder permisos mínimos sobre vistas y objetos
REVOKE ALL ON v_hitos_publico, v_rutas_publico, v_anclajes_ar, v_recorridos_resumen FROM PUBLIC;
GRANT SELECT ON v_hitos_publico, v_rutas_publico, v_anclajes_ar, v_recorridos_resumen
   TO rol_visitante, rol_guia, rol_institucion, rol_comercio;

GRANT SELECT ON estado, municipio, parroquia, hito, hito_categoria, punto_de_anclaje, ruta_fija, encabeza
   TO rol_visitante, rol_guia, rol_institucion, rol_comercio;

GRANT SELECT, INSERT, UPDATE, DELETE ON ruta, ruta_dinamica, ruta_dinamica_preferencias, incluye, completa
   TO rol_visitante;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO rol_visitante, rol_guia;

GRANT EXECUTE ON FUNCTION fn_distancia_3d_metros(NUMERIC, NUMERIC, NUMERIC, NUMERIC, NUMERIC, NUMERIC)
   TO rol_visitante, rol_guia, rol_institucion;
GRANT EXECUTE ON FUNCTION fn_promedio_ruta(INTEGER, INTEGER, INTEGER)
   TO rol_visitante, rol_guia, rol_institucion;
GRANT EXECUTE ON PROCEDURE sp_iniciar_recorrido(INTEGER, INTEGER, INTEGER, INTEGER)
   TO rol_visitante;
GRANT EXECUTE ON PROCEDURE sp_finalizar_recorrido(INTEGER, INTEGER, INTEGER, INTEGER, TIMESTAMP)
   TO rol_visitante;

COMMIT;

-- ----------------------------------------------------------------------------
-- ARCHIVO: database/15_roles_andres.sql
-- ----------------------------------------------------------------------------
-- 15_roles_andres.sql | Autor: Andrés E. Gil B. (C.I. 29.851.688) | Equipo 9 - RutasVenezuela (ERE V1.1)
-- Seguridad lógica en PostgreSQL:
--   1. Roles de grupo (NOLOGIN) alineados con los actores del dominio y plataforma.
--   2. Principio de mínimo privilegio sobre esquema, tablas, columnas, secuencias y rutinas PL/pgSQL.
--   3. Cuentas de usuario (LOGIN) asignadas a cada rol de grupo.
--   4. Documentación COMMENT ON ROLE con autoría y trazabilidad.
--
-- NOTA: Ejecutar después de 00..14. Archivo en UTF-8 sin BOM, envuelto en BEGIN ... COMMIT.
-- Las contraseñas incluidas en este script son ÚNICAMENTE para el entorno académico local
-- de pruebas; en cualquier entorno productivo deben rotarse mediante variables de entorno.

SET client_encoding TO 'UTF8';

BEGIN;

-- ============================================================================
-- SECCIÓN 1: ROLES DE GRUPO (NOLOGIN) — IDEMPOTENTE
-- Autor: Andrés E. Gil B. | Actores: Invitado, Visitante, Guía, Comercio, Institución, Admin
-- ============================================================================

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rol_invitado') THEN
        CREATE ROLE rol_invitado NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rol_visitante') THEN
        CREATE ROLE rol_visitante NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rol_guia') THEN
        CREATE ROLE rol_guia NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rol_comercio') THEN
        CREATE ROLE rol_comercio NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rol_institucion') THEN
        CREATE ROLE rol_institucion NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rol_administrador') THEN
        CREATE ROLE rol_administrador NOLOGIN;
    END IF;
END
$$;


-- ============================================================================
-- SECCIÓN 2: PRINCIPIO DE MÍNIMO PRIVILEGIO (REVOKE INICIAL)
-- ============================================================================

REVOKE ALL ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL PROCEDURES IN SCHEMA public FROM PUBLIC;

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM
    rol_invitado, rol_visitante, rol_guia, rol_comercio, rol_institucion, rol_administrador;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM
    rol_invitado, rol_visitante, rol_guia, rol_comercio, rol_institucion, rol_administrador;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM
    rol_invitado, rol_visitante, rol_guia, rol_comercio, rol_institucion, rol_administrador;
REVOKE ALL ON ALL PROCEDURES IN SCHEMA public FROM
    rol_invitado, rol_visitante, rol_guia, rol_comercio, rol_institucion, rol_administrador;

GRANT USAGE ON SCHEMA public TO
    rol_invitado, rol_visitante, rol_guia, rol_comercio, rol_institucion, rol_administrador;


-- ============================================================================
-- SECCIÓN 3: PRIVILEGIOS GRANULARES POR ROL DE GRUPO
-- ============================================================================

-- 3.1. rol_invitado: Solo consulta del catálogo público (sin datos financieros/personales)
GRANT SELECT ON TABLE
    estado, municipio, parroquia, hito, hito_categoria, punto_de_anclaje,
    ruta, ruta_fija, incluye, encabeza,
    via, via_modos_de_recorrido, conecta, comprende,
    parada_trasbordo, parada_instalaciones, se_ubica_en, cercana_a, transborda_en,
    experiencia_promocional, engloba,
    incidencia, evaluacion,
    guia, guia_especialidades, guia_idiomas, institucion
TO rol_invitado;

GRANT SELECT (
    rif_comercio_aliado,
    razon_social,
    categoria_comercio_aliado,
    aforo,
    hora_apertura_comercio_aliado,
    hora_cierre_comercio_aliado
) ON TABLE comercio_aliado TO rol_invitado;


-- 3.2. rol_visitante: Catálogo público + rutas dinámicas, recorridos, pasos, reseñas, incidencias y credenciales
GRANT SELECT ON TABLE
    estado, municipio, parroquia, hito, hito_categoria, punto_de_anclaje,
    ruta, ruta_fija, incluye, encabeza,
    via, via_modos_de_recorrido, conecta, comprende,
    parada_trasbordo, parada_instalaciones, se_ubica_en, cercana_a, transborda_en,
    experiencia_promocional, engloba,
    incidencia, evaluacion,
    guia, guia_especialidades, guia_idiomas, institucion
TO rol_visitante;

GRANT SELECT (
    rif_comercio_aliado,
    razon_social,
    categoria_comercio_aliado,
    aforo,
    hora_apertura_comercio_aliado,
    hora_cierre_comercio_aliado
) ON TABLE comercio_aliado TO rol_visitante;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
    ruta, ruta_dinamica, ruta_dinamica_preferencias, incluye,
    completa, pasa_por, evaluacion, incidencia
TO rol_visitante;

GRANT SELECT, INSERT ON TABLE
    reportante, accede_a
TO rol_visitante;

-- RF-67: El visitante puede emitir, consultar y cancelar (UPDATE), nunca borrar físicamente (sin DELETE)
GRANT SELECT, INSERT, UPDATE ON TABLE
    credencial_de_acceso
TO rol_visitante;

GRANT SELECT, UPDATE, DELETE ON TABLE
    visitante
TO rol_visitante;

GRANT USAGE, SELECT ON SEQUENCE
    ruta_id_ruta_seq,
    reportante_id_reportante_seq,
    incidencia_nro_de_reporte_seq
TO rol_visitante;

GRANT EXECUTE ON PROCEDURE sp_andres_cancelar_credencial(VARCHAR, INTEGER) TO rol_visitante;


-- 3.3. rol_guia: Catálogo + perfil de guía, rutas fijas, experiencias promocionales, reportes RG-01..05 y canje
GRANT SELECT ON TABLE
    estado, municipio, parroquia, hito, hito_categoria, punto_de_anclaje,
    ruta, ruta_fija, incluye, encabeza,
    via, via_modos_de_recorrido, conecta, comprende,
    parada_trasbordo, parada_instalaciones, se_ubica_en, cercana_a, transborda_en,
    experiencia_promocional, engloba,
    incidencia, evaluacion,
    guia, guia_especialidades, guia_idiomas, institucion,
    completa, pasa_por, accede_a
TO rol_guia;

GRANT SELECT (
    rif_comercio_aliado,
    razon_social,
    categoria_comercio_aliado,
    aforo,
    hora_apertura_comercio_aliado,
    hora_cierre_comercio_aliado
) ON TABLE comercio_aliado TO rol_guia;

-- Columnas estrictamente necesarias para RG-05 (Perfil de visitantes) sin exponer grupo sanguíneo ni teléfono
GRANT SELECT (
    id_visitante,
    pais_de_origen,
    idioma_nativo,
    accesibilidad_visitante,
    nombres_visitante,
    apellidos_visitante
) ON TABLE visitante TO rol_guia;

GRANT SELECT, UPDATE, DELETE ON TABLE
    guia
TO rol_guia;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
    guia_especialidades, guia_idiomas,
    ruta, ruta_fija, incluye, comprende, transborda_en, encabeza,
    experiencia_promocional, engloba, incidencia
TO rol_guia;

GRANT SELECT, INSERT ON TABLE
    reportante
TO rol_guia;

GRANT SELECT ON TABLE credencial_de_acceso TO rol_guia;
GRANT UPDATE (estado_credencial, fecha_hora_canje) ON TABLE credencial_de_acceso TO rol_guia;

GRANT USAGE, SELECT ON SEQUENCE
    ruta_id_ruta_seq,
    experiencia_promocional_id_exper_promo_seq,
    reportante_id_reportante_seq,
    incidencia_nro_de_reporte_seq
TO rol_guia;

GRANT EXECUTE ON PROCEDURE sp_andres_canjear_credencial(VARCHAR, INTEGER, VARCHAR, TIMESTAMP) TO rol_guia;


-- 3.4. rol_comercio: Catálogo + comercio aliado, experiencias, reportes RC-01..05 y canje en taquilla
GRANT SELECT ON TABLE
    estado, municipio, parroquia, hito, hito_categoria, punto_de_anclaje,
    ruta, ruta_fija, incluye, encabeza,
    via, via_modos_de_recorrido, conecta, comprende,
    parada_trasbordo, parada_instalaciones, se_ubica_en, cercana_a, transborda_en,
    experiencia_promocional, engloba,
    incidencia, evaluacion,
    guia, guia_especialidades, guia_idiomas, institucion,
    completa, pasa_por, accede_a
TO rol_comercio;

-- Columnas necesarias para RC-02 (conciliación) y RC-04 (perfil del cliente)
GRANT SELECT (
    id_visitante,
    tipo_doc_visitante,
    nro_doc_visitante,
    nombres_visitante,
    apellidos_visitante,
    pais_de_origen,
    idioma_nativo
) ON TABLE visitante TO rol_comercio;

GRANT SELECT, UPDATE, DELETE ON TABLE
    comercio_aliado
TO rol_comercio;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
    experiencia_promocional, engloba
TO rol_comercio;

GRANT SELECT ON TABLE credencial_de_acceso TO rol_comercio;
GRANT UPDATE (estado_credencial, fecha_hora_canje) ON TABLE credencial_de_acceso TO rol_comercio;

GRANT USAGE, SELECT ON SEQUENCE
    experiencia_promocional_id_exper_promo_seq
TO rol_comercio;

GRANT EXECUTE ON PROCEDURE sp_andres_canjear_credencial(VARCHAR, INTEGER, VARCHAR, TIMESTAMP) TO rol_comercio;


-- 3.5. rol_institucion: Observatorio completo (RI-01..09), verificación/prórroga/cierre de incidencias y estados operativos
GRANT SELECT ON ALL TABLES IN SCHEMA public TO rol_institucion;

GRANT UPDATE (estado_operativo_hito) ON TABLE hito TO rol_institucion;
GRANT UPDATE (estado_transitabilidad) ON TABLE via TO rol_institucion;
GRANT UPDATE (
    estado_parada,
    hora_apertura_parada,
    hora_cierre_parada,
    frecuencia_paso_min,
    capac_maxima,
    tarifa_basica,
    accesibilidad_parada
) ON TABLE parada_trasbordo TO rol_institucion;

GRANT SELECT, INSERT, UPDATE ON TABLE incidencia TO rol_institucion;
GRANT SELECT, INSERT ON TABLE reportante TO rol_institucion;

GRANT USAGE, SELECT ON SEQUENCE
    reportante_id_reportante_seq,
    incidencia_nro_de_reporte_seq
TO rol_institucion;

GRANT EXECUTE ON PROCEDURE sp_andres_verificar_incidencia(INTEGER, VARCHAR, BOOLEAN, VARCHAR, DATE) TO rol_institucion;
GRANT EXECUTE ON PROCEDURE sp_andres_prorrogar_incidencia(INTEGER, DATE, VARCHAR) TO rol_institucion;
GRANT EXECUTE ON PROCEDURE sp_andres_cerrar_incidencia(INTEGER, VARCHAR, DATE) TO rol_institucion;
GRANT EXECUTE ON FUNCTION fn_andres_vencer_incidencias() TO rol_institucion;
GRANT EXECUTE ON FUNCTION fn_andres_calcular_estado_vigencia_incidencia(INTEGER) TO rol_institucion;
GRANT EXECUTE ON PROCEDURE sp_andres_sincronizar_vigencias_cursor(INTEGER, INTEGER) TO rol_institucion;


-- 3.6. rol_administrador: Administración integral del catálogo y cuentas, respetando bloqueo RF-67
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO rol_administrador;
REVOKE DELETE ON TABLE credencial_de_acceso FROM rol_administrador;

GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO rol_administrador;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO rol_administrador;
GRANT EXECUTE ON ALL PROCEDURES IN SCHEMA public TO rol_administrador;


-- 3.7. Vistas de seguridad por rol (Págs. 1 y 7 Clases.pdf) — aplicado DESPUÉS de GRANTS generales
REVOKE ALL ON TABLE
    v_andres_visitantes_publico,
    v_andres_alertas_activas_publico,
    v_andres_evaluaciones_publico,
    v_andres_credenciales_validador,
    v_andres_audit_trail_admin
FROM PUBLIC, rol_invitado, rol_visitante, rol_guia, rol_comercio, rol_institucion, rol_administrador;

GRANT SELECT ON TABLE
    v_andres_alertas_activas_publico,
    v_andres_evaluaciones_publico
TO rol_invitado, rol_visitante, rol_guia, rol_comercio, rol_institucion, rol_administrador;

GRANT SELECT ON TABLE
    v_andres_visitantes_publico,
    v_andres_credenciales_validador
TO rol_guia, rol_comercio, rol_institucion, rol_administrador;

GRANT SELECT ON TABLE
    v_andres_audit_trail_admin
TO rol_administrador;


-- 3.8. Compatibilidad con vistas y rutinas de Luis (14_views_indices_plpgsql_luis.sql) si están presentes
DO $$
BEGIN
    IF to_regclass('public.v_hitos_publico') IS NOT NULL THEN
        EXECUTE 'GRANT SELECT ON TABLE v_hitos_publico, v_rutas_publico, v_anclajes_ar, v_recorridos_resumen TO rol_invitado, rol_visitante, rol_guia, rol_comercio, rol_institucion, rol_administrador';
    END IF;
    IF to_regprocedure('public.fn_distancia_3d_metros(numeric,numeric,numeric,numeric,numeric,numeric)') IS NOT NULL THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION fn_distancia_3d_metros(NUMERIC, NUMERIC, NUMERIC, NUMERIC, NUMERIC, NUMERIC) TO rol_visitante, rol_guia, rol_institucion, rol_administrador';
    END IF;
    IF to_regprocedure('public.fn_promedio_ruta(integer,integer,integer)') IS NOT NULL THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION fn_promedio_ruta(INTEGER, INTEGER, INTEGER) TO rol_visitante, rol_guia, rol_institucion, rol_administrador';
    END IF;
    IF to_regprocedure('public.sp_iniciar_recorrido(integer,integer,integer,integer)') IS NOT NULL THEN
        EXECUTE 'GRANT EXECUTE ON PROCEDURE sp_iniciar_recorrido(INTEGER, INTEGER, INTEGER, INTEGER) TO rol_visitante, rol_administrador';
    END IF;
    IF to_regprocedure('public.sp_finalizar_recorrido(integer,integer,integer,integer,timestamp without time zone)') IS NOT NULL THEN
        EXECUTE 'GRANT EXECUTE ON PROCEDURE sp_finalizar_recorrido(INTEGER, INTEGER, INTEGER, INTEGER, TIMESTAMP) TO rol_visitante, rol_administrador';
    END IF;
END
$$;


-- 3.9. Compatibilidad con vistas y rutinas de Lilian (14_triggers_views_lilian.sql) si están presentes
-- Autor del bloque: Lilian Morales (Equipo 9). Mismo patrón que 3.8.
DO $$
BEGIN
    IF to_regclass('public.v_comercios_publico') IS NOT NULL THEN
        EXECUTE 'GRANT SELECT ON TABLE v_comercios_publico, v_vias_publico, v_paradas_publico, v_experiencias_publico TO rol_invitado, rol_visitante, rol_guia, rol_comercio, rol_institucion, rol_administrador';
    END IF;
    IF to_regprocedure('public.fn_lilian_parada_apta_trasbordo(character varying)') IS NOT NULL THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION fn_lilian_parada_apta_trasbordo(VARCHAR), fn_lilian_estado_experiencia(DATE, DATE), fn_lilian_hitos_fuera_de_ruta(INTEGER) TO rol_invitado, rol_visitante, rol_guia, rol_comercio, rol_institucion, rol_administrador';
    END IF;
    IF to_regprocedure('public.sp_lilian_cambiar_transitabilidad(integer,character varying)') IS NOT NULL THEN
        EXECUTE 'GRANT EXECUTE ON PROCEDURE sp_lilian_cambiar_transitabilidad(INTEGER, VARCHAR), sp_lilian_cambiar_estado_parada(VARCHAR, VARCHAR) TO rol_institucion, rol_administrador';
    END IF;
    IF to_regprocedure('public.fn_lilian_crear_experiencia(character varying,date,character varying,numeric,integer,numeric,date,character varying,character varying,integer,integer,integer,integer,jsonb)') IS NOT NULL THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION fn_lilian_crear_experiencia(VARCHAR, DATE, VARCHAR, NUMERIC, INTEGER, NUMERIC, DATE, VARCHAR, VARCHAR, INTEGER, INTEGER, INTEGER, INTEGER, JSONB) TO rol_guia, rol_comercio, rol_administrador';
        EXECUTE 'GRANT EXECUTE ON PROCEDURE sp_lilian_reemplazar_hitos_experiencia(INTEGER, JSONB) TO rol_guia, rol_comercio, rol_administrador';
    END IF;
END
$$;


-- ============================================================================
-- SECCIÓN 4: CUENTAS DE USUARIO (LOGIN) SIN PRIVILEGIOS DBA Y BLINDAJE DE seguridad
-- ============================================================================

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'usr_invitado') THEN
        CREATE ROLE usr_invitado LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD 'rv_invitado_dev';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'usr_visitante_demo') THEN
        CREATE ROLE usr_visitante_demo LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD 'rv_visitante_dev';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'usr_guia_demo') THEN
        CREATE ROLE usr_guia_demo LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD 'rv_guia_dev';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'usr_comercio_demo') THEN
        CREATE ROLE usr_comercio_demo LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD 'rv_comercio_dev';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'usr_institucion_demo') THEN
        CREATE ROLE usr_institucion_demo LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD 'rv_institucion_dev';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'usr_admin_rv') THEN
        CREATE ROLE usr_admin_rv LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD 'rv_admin_dev';
    END IF;
    -- Usuario gestor para crear usuarios con privilegios restringidos (Pág. 7 Clases.pdf)
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'usr_gestor_accesos') THEN
        CREATE ROLE usr_gestor_accesos LOGIN NOSUPERUSER NOCREATEDB CREATEROLE NOREPLICATION PASSWORD 'rv_gestor_roles_dev';
    ELSE
        ALTER ROLE usr_gestor_accesos NOSUPERUSER NOCREATEDB CREATEROLE NOREPLICATION PASSWORD 'rv_gestor_roles_dev';
    END IF;
    -- Usuario operativo de la aplicación web SIN privilegios de DBA/SUPERUSER (Pág. 7 Clases.pdf)
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'usr_app_rv') THEN
        CREATE ROLE usr_app_rv LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION PASSWORD 'rv_app_restringido_2026';
    ELSE
        ALTER ROLE usr_app_rv NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION PASSWORD 'rv_app_restringido_2026';
    END IF;
END
$$;

GRANT rol_invitado      TO usr_invitado;
GRANT rol_visitante     TO usr_visitante_demo;
GRANT rol_guia          TO usr_guia_demo;
GRANT rol_comercio      TO usr_comercio_demo;
GRANT rol_institucion   TO usr_institucion_demo;
GRANT rol_administrador TO usr_admin_rv;

-- El usuario operativo de la app puede asumir cualquiera de los 6 roles funcionales mediante SET LOCAL ROLE
GRANT rol_invitado, rol_visitante, rol_guia, rol_comercio, rol_institucion, rol_administrador
   TO usr_app_rv;

-- Blindaje estricto del esquema seguridad: cero acceso directo a cuenta_usuario ni auditoria_operaciones
REVOKE ALL ON SCHEMA seguridad FROM
    PUBLIC, rol_invitado, rol_visitante, rol_guia, rol_comercio, rol_institucion, rol_administrador, usr_app_rv, usr_gestor_accesos;
REVOKE ALL ON ALL TABLES IN SCHEMA seguridad FROM
    PUBLIC, rol_invitado, rol_visitante, rol_guia, rol_comercio, rol_institucion, rol_administrador, usr_app_rv, usr_gestor_accesos;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA seguridad FROM
    PUBLIC, rol_invitado, rol_visitante, rol_guia, rol_comercio, rol_institucion, rol_administrador, usr_app_rv, usr_gestor_accesos;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA seguridad FROM
    PUBLIC, rol_invitado, rol_visitante, rol_guia, rol_comercio, rol_institucion, usr_gestor_accesos;
REVOKE ALL ON ALL PROCEDURES IN SCHEMA seguridad FROM
    PUBLIC, rol_invitado, rol_visitante, rol_guia, rol_comercio, rol_institucion, usr_gestor_accesos;

GRANT USAGE ON SCHEMA seguridad TO rol_administrador, usr_app_rv;

GRANT EXECUTE ON FUNCTION
    seguridad.fn_obtener_cuenta_login(VARCHAR, VARCHAR),
    seguridad.fn_obtener_cuenta_publica(VARCHAR, VARCHAR),
    seguridad.fn_listar_cuentas_usuario(VARCHAR, VARCHAR, VARCHAR)
TO rol_administrador, usr_app_rv;

GRANT EXECUTE ON PROCEDURE
    seguridad.sp_registrar_cuenta_usuario(VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR),
    seguridad.sp_registrar_acceso_usuario(VARCHAR, VARCHAR),
    seguridad.sp_cambiar_clave_usuario(VARCHAR, VARCHAR, VARCHAR),
    seguridad.sp_actualizar_estado_cuenta(VARCHAR, VARCHAR, VARCHAR),
    seguridad.sp_eliminar_cuenta_usuario(VARCHAR, VARCHAR)
TO rol_administrador, usr_app_rv;


-- ============================================================================
-- SECCIÓN 5: DOCUMENTACIÓN DE ROLES (COMMENT ON ROLE)
-- ============================================================================

COMMENT ON ROLE rol_invitado IS
    'Autor: Andrés E. Gil B. (Equipo 9) | Rol de solo lectura sobre catálogo público turístico (sin datos financieros ni PII).';
COMMENT ON ROLE rol_visitante IS
    'Autor: Andrés E. Gil B. (Equipo 9) | Rol de visitante: rutas dinámicas, recorridos, pasos, reseñas, incidencias y credenciales sin DELETE físico (RF-67).';
COMMENT ON ROLE rol_guia IS
    'Autor: Andrés E. Gil B. (Equipo 9) | Rol de guía turístico acreditado: rutas fijas, experiencias, reportes RG-01..05 y canje único de credenciales.';
COMMENT ON ROLE rol_comercio IS
    'Autor: Andrés E. Gil B. (Equipo 9) | Rol de comercio aliado: experiencias promocionales, reportes RC-01..05 y validación/canje de credenciales.';
COMMENT ON ROLE rol_institucion IS
    'Autor: Andrés E. Gil B. (Equipo 9) | Rol institucional: observatorio RI-01..09, estados operativos (RF-22, RF-31, RF-37) y verificación/prórroga/cierre de incidencias.';
COMMENT ON ROLE rol_administrador IS
    'Autor: Andrés E. Gil B. (Equipo 9) | Rol de administración integral sobre catálogo, Audit Trail y cuentas, sujeto a RF-67 en credencial_de_acceso.';
COMMENT ON ROLE usr_app_rv IS
    'Autor: Andrés E. Gil B. (Equipo 9) | Cuenta operativa de la aplicación Express SIN SUPERUSER (no-DBA), con acceso controlado a seguridad mediante rutinas SECURITY DEFINER.';
COMMENT ON ROLE usr_gestor_accesos IS
    'Autor: Andrés E. Gil B. (Equipo 9) | Cuenta administrativa restringida con CREATEROLE y NOSUPERUSER para aprovisionamiento de usuarios.';

COMMIT;

