-- Identidade estável do dispositivo, resolvida no servidor a partir de
-- install_id / Código do Dispositivo / device_id. Default '' mantém a coluna
-- compatível com linhas antigas e com o fallback via JSONExtractString na query.
ALTER TABLE events
    ADD COLUMN IF NOT EXISTS install_id String DEFAULT '';
