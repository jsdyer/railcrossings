import sys
from pathlib import Path
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from refresh import DATASET, inventory_source


def resource(filename, host="open.canada.ca", modified=""):
    return {
        "url": f"https://{host}/data/dataset/{DATASET}/resource/42a/download/{filename}",
        "format": "CSV",
        "last_modified": modified,
    }


class InventorySourceTest(unittest.TestCase):
    def test_selects_latest_supported_english_edition(self):
        expected = resource("en-grade-crossing-inventory-2026-update.csv", modified="2026-11-12")
        selected = inventory_source([
            resource("en-grade-crossing-inventory-2023-update.csv"),
            resource("en-grade-crossing-inventory-2026.csv", modified="2026-10-12"),
            resource("en-grade-crossing-inventory-2027.csv", host="example.com"),
            resource("fr-inventaire-des-passages-a-niveau-mise-a-jour-2027.csv"),
            expected,
        ])
        self.assertEqual(selected, (2026, expected["url"]))

    def test_rejects_unrecognized_resources(self):
        with self.assertRaisesRegex(ValueError, "No supported English inventory"):
            inventory_source([resource("other.csv")])
