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
