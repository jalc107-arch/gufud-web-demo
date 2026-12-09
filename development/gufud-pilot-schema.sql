-- GUFUD integral: ejecutar exclusivamente en una base D1 de pruebas separada.
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS pilot_people(id TEXT PRIMARY KEY, rank TEXT NOT NULL, display_name TEXT NOT NULL CHECK(display_name LIKE 'Funcionario de prueba %'));
CREATE TABLE IF NOT EXISTS pilot_daily(day TEXT NOT NULL, person_id TEXT NOT NULL REFERENCES pilot_people(id), status TEXT NOT NULL CHECK(status IN ('Formación','Servicio','Franquicia','Vacaciones','Permiso','Incapacidad','Comisión','Otra novedad')), PRIMARY KEY(day,person_id));
CREATE TABLE IF NOT EXISTS pilot_assets(id TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK(kind IN ('Motocicleta','Automóvil','Camioneta','Camión','Radio','PDA','Otro')), label TEXT NOT NULL, state TEXT NOT NULL CHECK(state IN ('Disponible','Asignado','Mantenimiento','Fuera de servicio')));
CREATE TABLE IF NOT EXISTS pilot_services(id TEXT PRIMARY KEY, day TEXT NOT NULL, point TEXT NOT NULL, starts_at TEXT NOT NULL, ends_at TEXT NOT NULL, CHECK(ends_at>starts_at));
CREATE TABLE IF NOT EXISTS pilot_assignments(service_id TEXT REFERENCES pilot_services(id), person_id TEXT REFERENCES pilot_people(id), PRIMARY KEY(service_id,person_id));
CREATE TABLE IF NOT EXISTS pilot_asset_assignments(service_id TEXT REFERENCES pilot_services(id), asset_id TEXT REFERENCES pilot_assets(id), PRIMARY KEY(service_id,asset_id));
CREATE TABLE IF NOT EXISTS pilot_events(id TEXT PRIMARY KEY, service_id TEXT NOT NULL, person_id TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('5-41','Novedad','5-42')), occurred_at TEXT NOT NULL, source TEXT NOT NULL CHECK(source IN ('simulation','telegram_test')), external_id TEXT NOT NULL, UNIQUE(source,external_id), FOREIGN KEY(service_id,person_id) REFERENCES pilot_assignments(service_id,person_id));
CREATE UNIQUE INDEX IF NOT EXISTS pilot_event_once ON pilot_events(service_id,person_id,kind) WHERE kind IN ('5-41','5-42');
CREATE TRIGGER IF NOT EXISTS pilot_event_order BEFORE INSERT ON pilot_events BEGIN
 SELECT CASE WHEN NEW.kind IN ('Novedad','5-42') AND NOT EXISTS(SELECT 1 FROM pilot_events WHERE service_id=NEW.service_id AND person_id=NEW.person_id AND kind='5-41') THEN RAISE(ABORT,'Inicio requerido') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM pilot_events WHERE service_id=NEW.service_id AND person_id=NEW.person_id AND kind='5-42') THEN RAISE(ABORT,'Servicio finalizado') END;
END;
CREATE VIEW IF NOT EXISTS pilot_daily_totals AS SELECT day, COUNT(*) AS fe, SUM(status='Formación') AS fd, SUM(status='Servicio') AS service, SUM(status NOT IN ('Formación','Servicio')) AS novelties FROM pilot_daily GROUP BY day;

-- Separate immutable import snapshots; never overwrite a daily part silently.
CREATE TABLE IF NOT EXISTS pilot_import_snapshots(day TEXT PRIMARY KEY NOT NULL, payload TEXT NOT NULL CHECK(json_valid(payload) AND json_type(payload)='array'));
