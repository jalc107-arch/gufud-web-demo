-- Synthetic seed only; apply after gufud-pilot-schema.sql to isolated test DB.
INSERT OR IGNORE INTO pilot_people VALUES ('P001','MY','Funcionario de prueba 001'),('P002','SI','Funcionario de prueba 002'),('P003','PT','Funcionario de prueba 003'),('P004','AXP','Funcionario de prueba 004');
INSERT OR IGNORE INTO pilot_daily VALUES ('2026-12-09','P001','Formación'),('2026-12-09','P002','Servicio'),('2026-12-09','P003','Franquicia'),('2026-12-09','P004','Formación');
INSERT OR IGNORE INTO pilot_assets VALUES ('V001','Motocicleta','Vehículo ficticio 001','Disponible'),('V002','Automóvil','Vehículo ficticio 002','Asignado'),('M001','Radio','Medio ficticio 001','Asignado'),('M002','PDA','Medio ficticio 002','Disponible');
INSERT OR IGNORE INTO pilot_services VALUES ('S001','2026-12-09','Punto Alfa ficticio','2026-12-09T14:00:00-05:00','2026-12-09T22:00:00-05:00');
INSERT OR IGNORE INTO pilot_assignments VALUES ('S001','P002');
INSERT OR IGNORE INTO pilot_asset_assignments VALUES ('S001','V002'),('S001','M001');
