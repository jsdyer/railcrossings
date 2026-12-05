#!/usr/bin/env python3
"""Check and import a supported English Transport Canada grade-crossing inventory."""
import argparse
import csv
from collections import defaultdict
from datetime import datetime, timezone
from hashlib import sha256
import io
import json
from pathlib import Path
import re
import tempfile
import urllib.request
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
DATASET = "d0f54727-6c0b-4e5a-aa04-ea1463cf9f4c"
CATALOGUE = f"https://open.canada.ca/data/api/action/package_show?id={DATASET}"
SOURCE = "https://tc.canada.ca/en/rail-transportation/grade-crossings/grade-crossings-inventory"
INVENTORY_PATH = re.compile(rf"/data/dataset/{DATASET}/resource/[a-f0-9-]+/download/en-grade-crossing-inventory-(20\d\d)(?:-update)?\.csv")


# Deliberately broad checks for clearly misplaced points. These rectangles
# do not certify that a crossing lies within a provincial boundary.
REGIONS = {
    'AB': ('Alberta', 48, 61, -121, -109),
    'BC': ('British Columbia', 47, 61, -141, -113),
    'MB': ('Manitoba', 48, 61, -103, -88),
    'NB': ('New Brunswick', 44, 49, -70, -63),
    'NL': ('Newfoundland and Labrador', 46, 61, -68, -52),
    'NS': ('Nova Scotia', 43, 48, -67, -59),
    'NT': ('Northwest Territories', 59, 80, -137, -101),
    'ON': ('Ontario', 41, 58, -96, -73),
    'QC': ('Quebec', 44, 63, -80, -56),
    'SK': ('Saskatchewan', 48, 61, -111, -100),
    'YT': ('Yukon', 59, 71, -142, -122),
    'PE': ('Prince Edward Island', 45, 48, -65, -61),
    'NU': ('Nunavut', 50, 84, -121, -60),
}


def point(province, row):
    try:
        lat, lon = float(row['Latitude']), float(row['Longitude'])
    except (ValueError, TypeError):
        return None
    _, south, north, west, east = REGIONS[province]
    return [lat, lon] if south <= lat <= north and west <= lon <= east else None


def fetch(url, limit):
    request = urllib.request.Request(url, headers={"User-Agent": "CoolCode.ca rail crossing data"})
    with urllib.request.urlopen(request, timeout=120) as response:
        content = response.read(limit + 1)
    if len(content) > limit:
        raise ValueError("Inventory response exceeds the expected size")
    return content


def inventory_source(resources):
    candidates = []
    for resource in resources:
        url = resource.get("url", "")
        address = urlsplit(url)
        if address.scheme != "https" or address.netloc != "open.canada.ca" or address.query or address.fragment:
            continue
        match = INVENTORY_PATH.fullmatch(address.path)
        if match and resource.get("format", "").upper() == "CSV":
            candidates.append((int(match[1]), resource.get("last_modified") or "", url))
    if not candidates:
        raise ValueError("No supported English inventory CSV was found in the official catalogue")
    year, _, url = max(candidates)
    return year, url


def refresh(path=None):
    dest = ROOT / "web/data"
    index = dest / "index.json"
    previous = json.loads(index.read_text(encoding="utf-8"))
    year, url = inventory_source([{"url": previous["download"], "format": "CSV"}])
    if path:
        raw = Path(path).read_bytes()
    else:
        package = json.loads(fetch(CATALOGUE, 2_000_000))
        if not package.get("success") or package["result"]["id"] != DATASET:
            raise ValueError("The official inventory catalogue did not return the expected dataset")
        latest, discovered = inventory_source(package["result"]["resources"])
        if latest < year:
            raise ValueError("The official catalogue offered an older inventory than the published edition")
        year, url = latest, discovered
        raw = fetch(url, 30_000_000)
    now = datetime.now(timezone.utc)
    digest = sha256(raw).hexdigest()
    if digest == previous.get("source_sha256") and url == previous["download"]:
        if not path:
            atomic_json(index, {**previous, "checked_at": now.isoformat(timespec="seconds")})
        print(f"Transport Canada {year} inventory unchanged")
        return
    reader = csv.DictReader(io.StringIO(raw.decode("utf-8-sig")))
    required = {"TC Number", "Province", "Location", "Road  Authority", "Railway Company", "Protection", "Trains Daily", "Vehicles Daily", "Latitude", "Longitude", "Subdivision"}
    if not required.issubset(reader.fieldnames or []):
        raise ValueError("The crossing file is missing required columns")
    groups = defaultdict(list)
    positions = defaultdict(dict)
    seen = set()
    for row in reader:
        province = row["Province"].strip()
        number = row["TC Number"].strip()
        if not province or not number:
            continue
        if number in seen or province not in REGIONS:
            raise ValueError("Duplicate crossing number or unknown province")
        seen.add(number)
        location_point = point(province, row)
        if location_point:
            positions[province][number] = location_point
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
    if sum(map(len, positions.values())) < len(seen) * 0.8:
        raise ValueError("Unexpected loss of usable locations. Check the coordinate columns.")
    entries = []
    for province, records in sorted(groups.items()):
        records.sort(key=lambda r: (r["a"], r["t"]))
        filename = province.lower() + ".json"
        atomic_json(dest / filename, records)
        points_file = province.lower() + "-points.json"
        atomic_json(dest / points_file, positions[province])
        entries.append({"code": province, "name": REGIONS[province][0], "file": filename,
                        "points": points_file, "mapped": len(positions[province]), "count": len(records)})
    metadata = {"groups": entries, "count": len(seen), "retrieved": now.date().isoformat(),
                "edition": f"Transport Canada {year} inventory", "source": SOURCE, "download": url,
                "source_sha256": digest}
    if not path:
        metadata["checked_at"] = now.isoformat(timespec="seconds")
    atomic_json(index, metadata)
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
