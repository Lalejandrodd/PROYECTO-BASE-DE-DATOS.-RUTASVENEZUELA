-- 08_alter_lilian.sql | Autor: Lilian | Equipo 9 - RutasVenezuela (ERE V1.1)
-- Agrega la FK de R24 hacia GUIA (DIRIGE es (1,1)), pues GUIA se crea en 06.
SET client_encoding TO 'UTF8';

BEGIN;

-- R24 EXPERIENCIA_PROMOCIONAL -> GUIA (no se borra un guía que dirige experiencias)
ALTER TABLE experiencia_promocional
    ADD CONSTRAINT fk_experiencia_guia
    FOREIGN KEY (id_guia) REFERENCES guia (id_guia)
    ON UPDATE CASCADE;

COMMIT;
