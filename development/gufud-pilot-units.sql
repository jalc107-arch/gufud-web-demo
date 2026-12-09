-- New isolated multi-dependency model; does not alter existing pilot or production tables.
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS pilot_units(unit_id TEXT PRIMARY KEY, label TEXT NOT NULL UNIQUE, active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)));
CREATE TABLE IF NOT EXISTS pilot_unit_parts(unit_id TEXT NOT NULL REFERENCES pilot_units(unit_id), day TEXT NOT NULL, payload TEXT NOT NULL CHECK(json_valid(payload) AND json_type(payload)='array'), PRIMARY KEY(unit_id,day));
CREATE TABLE IF NOT EXISTS pilot_unit_assets(unit_id TEXT NOT NULL REFERENCES pilot_units(unit_id), asset_id TEXT NOT NULL, kind TEXT NOT NULL, state TEXT NOT NULL, PRIMARY KEY(unit_id,asset_id));
CREATE TABLE IF NOT EXISTS pilot_unit_services(unit_id TEXT NOT NULL REFERENCES pilot_units(unit_id), service_id TEXT NOT NULL, day TEXT NOT NULL, state TEXT NOT NULL CHECK(state IN ('Programado','En ejecución','Finalizado')), PRIMARY KEY(unit_id,service_id));
CREATE TABLE IF NOT EXISTS pilot_unit_events(unit_id TEXT NOT NULL, service_id TEXT NOT NULL, event_id TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('5-41','Novedad','5-42')), PRIMARY KEY(unit_id,event_id), FOREIGN KEY(unit_id,service_id) REFERENCES pilot_unit_services(unit_id,service_id));
INSERT OR IGNORE INTO pilot_units(unit_id,label) VALUES ('gufud','GUFUD — piloto ficticio'),('esval','Estación Valledupar — piloto ficticio');
