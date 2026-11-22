-- 07_alter_luis.sql | Autor: Luis | Equipo 9 - RutasVenezuela (ERE V1.1)
-- Agrega las FK de R9, R12 y R13 hacia VISITANTE y GUIA, que se crean después (06).
SET client_encoding TO 'UTF8';

BEGIN;

-- R9 RUTA_DINAMICA -> VISITANTE (CREA es (1,1): no se borra un visitante que creó rutas)
ALTER TABLE ruta_dinamica
    ADD CONSTRAINT fk_ruta_dinamica_visitante
    FOREIGN KEY (tipo_doc_visitante, nro_doc_visitante)
    REFERENCES visitante (tipo_doc_visitante, nro_doc_visitante)
    ON UPDATE CASCADE;

-- R12 ENCABEZA -> GUIA
ALTER TABLE encabeza
    ADD CONSTRAINT fk_encabeza_guia
    FOREIGN KEY (nro_rtn, licencia) REFERENCES guia (nro_rtn, licencia)
    ON UPDATE CASCADE ON DELETE CASCADE;

-- R13 COMPLETA -> VISITANTE
ALTER TABLE completa
    ADD CONSTRAINT fk_completa_visitante
    FOREIGN KEY (tipo_doc_visitante, nro_doc_visitante)
    REFERENCES visitante (tipo_doc_visitante, nro_doc_visitante)
    ON UPDATE CASCADE ON DELETE CASCADE;

COMMIT;
