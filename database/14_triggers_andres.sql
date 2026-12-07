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
