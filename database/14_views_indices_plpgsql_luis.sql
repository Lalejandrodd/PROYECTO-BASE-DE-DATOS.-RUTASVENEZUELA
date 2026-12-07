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

-- Normalización y control de catálogo de categorías en hito_categoria (evita duplicados/errores ortográficos)
CREATE OR REPLACE FUNCTION fn_trg_validar_categoria_hito()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_cat VARCHAR(60);
BEGIN
    v_cat := LOWER(BTRIM(COALESCE(NEW.categoria_hito, '')));

    IF v_cat <> ALL (ARRAY[
        'arquitectura colonial',
        'arquitectura contemporánea',
        'bulevar costero',
        'casco histórico',
        'edificio institucional',
        'edificio religioso',
        'fortificación',
        'hacienda histórica',
        'iglesia',
        'mirador',
        'monumento histórico',
        'monumento religioso',
        'museo',
        'obra de arte urbano',
        'parque cultural',
        'parque recreacional',
        'patrimonio colonial',
        'patrimonio industrial',
        'patrimonio natural',
        'plaza',
        'sitio natural',
        'turismo gastronómico'
    ]) THEN
        RAISE EXCEPTION 'Categoría inválida: "%". Debe pertenecer al catálogo oficial de categorías de hito.',
            NEW.categoria_hito;
    END IF;

    NEW.categoria_hito := v_cat;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validar_categoria_hito ON hito_categoria;
CREATE TRIGGER trg_validar_categoria_hito
BEFORE INSERT OR UPDATE OF categoria_hito ON hito_categoria
FOR EACH ROW
EXECUTE FUNCTION fn_trg_validar_categoria_hito();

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
