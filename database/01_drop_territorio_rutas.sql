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
