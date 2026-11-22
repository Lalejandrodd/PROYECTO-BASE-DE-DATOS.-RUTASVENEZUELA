-- 04_create_luis.sql | Autor: Luis | Equipo 9 - RutasVenezuela (ERE V1.1)
-- Crea R1-R13. Las FK hacia VISITANTE y GUIA se agregan en 07_alter_luis.sql.
SET client_encoding TO 'UTF8';

BEGIN;

-- R1 ESTADO | Autor: Luis
CREATE TABLE estado (
    nombre_estado     VARCHAR(50) PRIMARY KEY
);

-- R2 MUNICIPIO (débil de ESTADO por PERTENECE_A) | Autor: Luis
CREATE TABLE municipio (
    nombre_estado     VARCHAR(50) NOT NULL,
    nombre_municipio  VARCHAR(80) NOT NULL,
    PRIMARY KEY (nombre_estado, nombre_municipio),
    FOREIGN KEY (nombre_estado) REFERENCES estado (nombre_estado)
        ON UPDATE CASCADE ON DELETE CASCADE
);

-- R3 PARROQUIA (débil de MUNICIPIO por FORMA_PARTE_DE) | Autor: Luis
CREATE TABLE parroquia (
    nombre_estado     VARCHAR(50) NOT NULL,
    nombre_municipio  VARCHAR(80) NOT NULL,
    nombre_parroquia  VARCHAR(80) NOT NULL,
    PRIMARY KEY (nombre_estado, nombre_municipio, nombre_parroquia),
    FOREIGN KEY (nombre_estado, nombre_municipio)
        REFERENCES municipio (nombre_estado, nombre_municipio)
        ON UPDATE CASCADE ON DELETE CASCADE
);

-- R4 HITO (débil de PARROQUIA por UBICADO_EN) | Autor: Luis
CREATE TABLE hito (
    nombre_estado          VARCHAR(50)  NOT NULL,
    nombre_municipio       VARCHAR(80)  NOT NULL,
    nombre_parroquia       VARCHAR(80)  NOT NULL,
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
    PRIMARY KEY (nombre_estado, nombre_municipio, nombre_parroquia, nombre_hito),
    FOREIGN KEY (nombre_estado, nombre_municipio, nombre_parroquia)
        REFERENCES parroquia (nombre_estado, nombre_municipio, nombre_parroquia)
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
    nombre_estado     VARCHAR(50)  NOT NULL,
    nombre_municipio  VARCHAR(80)  NOT NULL,
    nombre_parroquia  VARCHAR(80)  NOT NULL,
    nombre_hito       VARCHAR(120) NOT NULL,
    categoria_hito    VARCHAR(60)  NOT NULL,
    PRIMARY KEY (nombre_estado, nombre_municipio, nombre_parroquia, nombre_hito, categoria_hito),
    FOREIGN KEY (nombre_estado, nombre_municipio, nombre_parroquia, nombre_hito)
        REFERENCES hito (nombre_estado, nombre_municipio, nombre_parroquia, nombre_hito)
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
    nombre_estado      VARCHAR(50)  NOT NULL,
    nombre_municipio   VARCHAR(80)  NOT NULL,
    nombre_parroquia   VARCHAR(80)  NOT NULL,
    nombre_hito        VARCHAR(120) NOT NULL,
    FOREIGN KEY (nombre_estado, nombre_municipio, nombre_parroquia, nombre_hito)
        REFERENCES hito (nombre_estado, nombre_municipio, nombre_parroquia, nombre_hito)
        ON UPDATE CASCADE ON DELETE CASCADE
);

-- R7 RUTA (débil de MUNICIPIO por ES_ORIGEN_DE) | Autor: Luis
CREATE TABLE ruta (
    nombre_estado         VARCHAR(50)  NOT NULL,
    nombre_municipio      VARCHAR(80)  NOT NULL,
    nombre_ruta           VARCHAR(120) NOT NULL,
    duracion_estimada     INTEGER      NOT NULL CHECK (duracion_estimada > 0),  -- RD4 (minutos)
    nivel_dificultad      VARCHAR(10)  NOT NULL CHECK (nivel_dificultad IN ('bajo', 'medio', 'alto')),  -- RD4
    mejor_horario_inicio  TIME         NOT NULL,
    PRIMARY KEY (nombre_estado, nombre_municipio, nombre_ruta),
    FOREIGN KEY (nombre_estado, nombre_municipio)
        REFERENCES municipio (nombre_estado, nombre_municipio)
        ON UPDATE CASCADE ON DELETE CASCADE
);

-- R8 RUTA_FIJA (especialización de RUTA) | Autor: Luis
CREATE TABLE ruta_fija (
    nombre_estado     VARCHAR(50)  NOT NULL,
    nombre_municipio  VARCHAR(80)  NOT NULL,
    nombre_ruta       VARCHAR(120) NOT NULL,
    guia_curador      VARCHAR(100) NOT NULL,
    PRIMARY KEY (nombre_estado, nombre_municipio, nombre_ruta),
    FOREIGN KEY (nombre_estado, nombre_municipio, nombre_ruta)
        REFERENCES ruta (nombre_estado, nombre_municipio, nombre_ruta)
        ON UPDATE CASCADE ON DELETE CASCADE
);

-- R9 RUTA_DINAMICA (especialización de RUTA; CREA: la crea un visitante) | Autor: Luis
-- La FK a VISITANTE se agrega en 07_alter_luis.sql (VISITANTE se crea después).
CREATE TABLE ruta_dinamica (
    nombre_estado        VARCHAR(50)  NOT NULL,
    nombre_municipio     VARCHAR(80)  NOT NULL,
    nombre_ruta          VARCHAR(120) NOT NULL,
    tipo_doc_visitante   VARCHAR(10)  NOT NULL,
    nro_doc_visitante    VARCHAR(20)  NOT NULL,
    PRIMARY KEY (nombre_estado, nombre_municipio, nombre_ruta),
    FOREIGN KEY (nombre_estado, nombre_municipio, nombre_ruta)
        REFERENCES ruta (nombre_estado, nombre_municipio, nombre_ruta)
        ON UPDATE CASCADE ON DELETE CASCADE
);

-- R10 RUTA_DINAMICA_PREFERENCIAS (multivaluado preferencias_de_transporte) | Autor: Luis
CREATE TABLE ruta_dinamica_preferencias (
    nombre_estado              VARCHAR(50)  NOT NULL,
    nombre_municipio           VARCHAR(80)  NOT NULL,
    nombre_ruta                VARCHAR(120) NOT NULL,
    preferencias_de_transporte VARCHAR(30)  NOT NULL
        CHECK (preferencias_de_transporte IN ('a pie', 'bicicleta', 'transporte público', 'vehículo adaptado')),
    PRIMARY KEY (nombre_estado, nombre_municipio, nombre_ruta, preferencias_de_transporte),
    FOREIGN KEY (nombre_estado, nombre_municipio, nombre_ruta)
        REFERENCES ruta_dinamica (nombre_estado, nombre_municipio, nombre_ruta)
        ON UPDATE CASCADE ON DELETE CASCADE
);

-- R11 INCLUYE (RUTA - HITO, con orden_recorrido) | Autor: Luis
CREATE TABLE incluye (
    nombre_estado_ruta     VARCHAR(50)  NOT NULL,
    nombre_municipio_ruta  VARCHAR(80)  NOT NULL,
    nombre_ruta            VARCHAR(120) NOT NULL,
    nombre_estado_hito     VARCHAR(50)  NOT NULL,
    nombre_municipio_hito  VARCHAR(80)  NOT NULL,
    nombre_parroquia       VARCHAR(80)  NOT NULL,
    nombre_hito            VARCHAR(120) NOT NULL,
    orden_recorrido        INTEGER      NOT NULL CHECK (orden_recorrido >= 1),  -- RR2 (parte simple)
    PRIMARY KEY (nombre_estado_ruta, nombre_municipio_ruta, nombre_ruta,
                 nombre_estado_hito, nombre_municipio_hito, nombre_parroquia, nombre_hito),
    -- RR1: en una misma ruta no hay dos hitos con el mismo orden
    CONSTRAINT uq_rr1_orden_recorrido
        UNIQUE (nombre_estado_ruta, nombre_municipio_ruta, nombre_ruta, orden_recorrido),
    FOREIGN KEY (nombre_estado_ruta, nombre_municipio_ruta, nombre_ruta)
        REFERENCES ruta (nombre_estado, nombre_municipio, nombre_ruta)
        ON UPDATE CASCADE ON DELETE CASCADE,
    FOREIGN KEY (nombre_estado_hito, nombre_municipio_hito, nombre_parroquia, nombre_hito)
        REFERENCES hito (nombre_estado, nombre_municipio, nombre_parroquia, nombre_hito)
        ON UPDATE CASCADE ON DELETE CASCADE
);

-- R12 ENCABEZA (GUIA - RUTA) | Autor: Luis
-- La FK a GUIA se agrega en 07_alter_luis.sql.
CREATE TABLE encabeza (
    nro_rtn           VARCHAR(20)  NOT NULL,
    licencia          VARCHAR(20)  NOT NULL,
    nombre_estado     VARCHAR(50)  NOT NULL,
    nombre_municipio  VARCHAR(80)  NOT NULL,
    nombre_ruta       VARCHAR(120) NOT NULL,
    PRIMARY KEY (nro_rtn, licencia, nombre_estado, nombre_municipio, nombre_ruta),
    FOREIGN KEY (nombre_estado, nombre_municipio, nombre_ruta)
        REFERENCES ruta (nombre_estado, nombre_municipio, nombre_ruta)
        ON UPDATE CASCADE ON DELETE CASCADE
);

-- R13 COMPLETA (VISITANTE - RUTA, historial de recorridos) | Autor: Luis
-- La FK a VISITANTE se agrega en 07_alter_luis.sql.
CREATE TABLE completa (
    tipo_doc_visitante  VARCHAR(10)  NOT NULL,
    nro_doc_visitante   VARCHAR(20)  NOT NULL,
    nombre_estado       VARCHAR(50)  NOT NULL,
    nombre_municipio    VARCHAR(80)  NOT NULL,
    nombre_ruta         VARCHAR(120) NOT NULL,
    fecha_hora_inicio   TIMESTAMP    NOT NULL,
    fecha_hora_fin      TIMESTAMP,          -- NULL mientras el recorrido está en curso
    PRIMARY KEY (tipo_doc_visitante, nro_doc_visitante, nombre_estado, nombre_municipio,
                 nombre_ruta, fecha_hora_inicio),
    -- RR5 (versión corregida): si terminó, termina después de empezar
    CONSTRAINT ck_rr5_fin_posterior CHECK (fecha_hora_fin IS NULL OR fecha_hora_fin > fecha_hora_inicio),
    FOREIGN KEY (nombre_estado, nombre_municipio, nombre_ruta)
        REFERENCES ruta (nombre_estado, nombre_municipio, nombre_ruta)
        ON UPDATE CASCADE ON DELETE CASCADE
);

COMMIT;
