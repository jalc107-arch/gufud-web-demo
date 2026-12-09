import sqlite3
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

class PilotTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.executescript((ROOT / "development/gufud-pilot-schema.sql").read_text())
        self.db.executescript((ROOT / "development/gufud-pilot-seed.sql").read_text())

    def tearDown(self):
        self.db.close()

    def event(self, ident, kind, person="P002", external=None):
        self.db.execute("INSERT INTO pilot_events VALUES (?,?,?,?,?,?,?)",
                        (ident, "S001", person, kind, "2026-12-09T15:00:00-05:00", "simulation", external or ident))

    def test_strength(self):
        self.assertEqual(self.db.execute("SELECT fe,fd,service,novelties FROM pilot_daily_totals").fetchone(), (4,2,1,1))

    def test_service_excluded_from_fd(self):
        self.db.execute("UPDATE pilot_daily SET status='Servicio' WHERE person_id='P001'")
        self.assertEqual(self.db.execute("SELECT fe,fd,service,novelties FROM pilot_daily_totals").fetchone(), (4,1,2,1))

    def test_assignments(self):
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM pilot_asset_assignments").fetchone()[0], 2)
        with self.assertRaises(sqlite3.IntegrityError):
            self.event("x", "5-41", "P003")

    def test_event_sequence(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.event("a", "5-42")
        self.event("b", "5-41")
        with self.assertRaises(sqlite3.IntegrityError):
            self.event("c", "5-41")
        self.event("d", "Novedad")
        with self.assertRaises(sqlite3.IntegrityError):
            self.event("e", "Novedad", external="d")
        self.event("f", "5-42")
        with self.assertRaises(sqlite3.IntegrityError):
            self.event("g", "Novedad")
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM pilot_events").fetchone()[0], 3)

    def test_synthetic_name_guard(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO pilot_people VALUES ('X','PT','invalid fixture')")

if __name__ == "__main__":
    unittest.main(verbosity=2)
