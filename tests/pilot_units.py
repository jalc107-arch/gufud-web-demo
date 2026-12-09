import sqlite3
from pathlib import Path
db=sqlite3.connect(':memory:')
db.executescript(Path('development/gufud-pilot-units.sql').read_text())
for unit in ('gufud','esval'):
 db.execute('INSERT INTO pilot_unit_parts VALUES (?,?,?)',(unit,'2026-12-09','[]'))
 db.execute('INSERT INTO pilot_unit_assets VALUES (?,?,?,?)',(unit,'V001','Motocicleta','Disponible'))
assert db.execute('SELECT count(*) FROM pilot_unit_parts').fetchone()[0]==2
try:
 db.execute("INSERT INTO pilot_unit_parts VALUES ('gufud','2026-12-09','[]')")
 raise AssertionError('duplicate accepted')
except sqlite3.IntegrityError: pass
try:
 db.execute("INSERT INTO pilot_unit_parts VALUES ('unknown','2026-12-09','[]')")
 raise AssertionError('unknown unit accepted')
except sqlite3.IntegrityError: pass
db.execute("INSERT INTO pilot_unit_services VALUES ('gufud','S001','2026-12-09','Programado')")
try:
 db.execute("INSERT INTO pilot_unit_events VALUES ('esval','S001','E001','5-41')")
 raise AssertionError('cross-unit event accepted')
except sqlite3.IntegrityError: pass
print('PASS: unit isolation, duplicate prevention and cross-unit foreign keys')
