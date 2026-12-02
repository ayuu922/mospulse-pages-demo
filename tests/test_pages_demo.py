import importlib.util
from pathlib import Path
import unittest


SCRIPT = Path(__file__).resolve().parents[1] / "deploy/pages_demo.py"
SPEC = importlib.util.spec_from_file_location("pages_demo", SCRIPT)
demo = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(demo)


class PagesDemoTests(unittest.TestCase):
    def test_filter_checks_both_grid_and_district(self):
        rows = [["R001_C001", "440104"], ["R001_C002", "440104"], ["R001_C001", "440106"]]
        table = {"columns": ["grid_id", "district_code"], "rows": rows}
        self.assertEqual(demo.filter_table(table, {"R001_C001"})["rows"], rows[:1])
        self.assertEqual(table["rows"], rows)

    def test_report_index_drops_other_districts(self):
        shards = {"2025-Q3": {"440104": "a.json", "440105": "b.json", "440106": "c.json"}}
        self.assertEqual(demo.report_shards(shards), {"2025-Q3": {"440104": "a.json", "440105": "b.json"}})


if __name__ == "__main__":
    unittest.main()
