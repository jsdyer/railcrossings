#!/usr/bin/env python3
"""Import Transport Canada's 2023 grade-crossing inventory."""
import argparse
import csv
from collections import defaultdict
from datetime import datetime, timezone
import io
import json
from pathlib import Path
import tempfile
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
URL = "https://open.canada.ca/data/dataset/d0f54727-6c0b-4e5a-aa04-ea1463cf9f4c/resource/a53fda5b-134f-449d-a639-9b896065fc21/download/en-grade-crossing-inventory-2023-update.csv"
SOURCE = "https://tc.canada.ca/en/rail-transportation/grade-crossings/grade-crossings-inventory"


def refresh(path=None):
    if path:
        raw = Path(path).read_bytes()
    else:
        request = urllib.request.Request(URL, headers={"User-Agent": "CoolCode.ca rail crossing data"})
        with urllib.request.urlopen(request, timeout=120) as response:
            raw = response.read()
    reader = csv.DictReader(io.StringIO(raw.decode("utf-8-sig")))
    required = {"TC Number", "Province", "Location", "Road  Authority", "Railway Company", "Protection", "Trains Daily", "Vehicles Daily"}
    if not required.issubset(reader.fieldnames or []):
        raise ValueError("The crossing file is missing required columns")
    groups = defaultdict(list)
    for row in reader:
        province = row["Province"].strip()
        number = row["TC Number"].strip()
        if not province or not number:
            continue
        place = row["Road  Authority"].strip()
        location = row["Location"].strip() or "Unnamed crossing"
        details = []
        for label, key in [("Railway", "Railway Company"), ("Crossing number", "TC Number"), ("Road authority", "Road  Authority"), ("Warning protection", "Protection"), ("Reported trains per day", "Trains Daily"), ("Reported vehicles per day", "Vehicles Daily"), ("Tracks", "Tracks"), ("Train speed limit (mph)", "Train Max Speed (mph)"), ("Road speed limit (km/h)", "Road Speed (km/h)"), ("Access", "Access")]:
            value = row.get(key, "").strip()
            if value and value != "-":
                details.append([label, value])
        groups[province].append({"t": location, "s": f'{place} · Crossing {number}', "a": place, "d": details, "k": ' '.join([number, place, row["Railway Company"], row["Subdivision"]]), "l": SOURCE})
    if sum(map(len, groups.values())) < 10000 or not groups.get("BC") or not groups.get("ON"):
        raise ValueError("The crossing download is unexpectedly small; previous data was kept")
    dest = ROOT / "web/data"
    dest.mkdir(parents=True, exist_ok=True)
    entries = []
    for province, records in sorted(groups.items()):
        records.sort(key=lambda r: (r["a"], r["t"]))
        filename = province.lower() + ".json"
        atomic_json(dest / filename, records)
        entries.append({"code": province, "name": province, "file": filename, "count": len(records)})
    atomic_json(dest / "index.json", {"groups": entries, "count": sum(map(len, groups.values())), "retrieved": datetime.now(timezone.utc).date().isoformat(), "edition": "Transport Canada 2023 inventory", "source": SOURCE})
    print(f'Saved {sum(map(len, groups.values())):,} crossing records')


def atomic_json(path, value):
    with tempfile.NamedTemporaryFile("w", encoding="utf-8", dir=path.parent, delete=False) as handle:
        json.dump(value, handle, ensure_ascii=False, separators=(",", ":"))
        temporary = Path(handle.name)
    temporary.replace(path)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--file", help="Use a downloaded Transport Canada CSV")
    refresh(parser.parse_args().file)
