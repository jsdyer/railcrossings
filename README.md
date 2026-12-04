# Rail Crossings

[Map Canadian railway crossings](https://coolcode.ca/railcrossings/) or browse the list by province, road, community, railway and reported access.

<!-- coolcode:guide -->
Try Langley or Halifax and choose Load street map. Select a numbered group to zoom in, then a dot to see the crossing’s reported daily train and vehicle traffic. The list also includes crossings without usable coordinates. Transport Canada’s 2023 inventory is a historical snapshot. Some crossings are private.
<!-- /coolcode:guide -->

## Data and attribution

[Transport Canada, Grade Crossings Inventory](https://tc.canada.ca/en/rail-transportation/grade-crossings/grade-crossings-inventory), [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada). The retrieval date identifies the download. Traffic figures are estimates from the 2023 edition. Conditions, access and volumes may have changed. Follow current signs and respect private property.

The map uses the published latitude and longitude joined by Transport Canada crossing number. Of 24,852 records, 23,721 pass basic location checks. Another 1,128 lack a complete coordinate pair and three fall outside broad regional rectangles. These remain searchable. The rectangles in scripts/refresh.py catch obvious errors. Positions are approximate and have no independent boundary or field verification. A number groups nearby results on the screen. Zooming separates points where possible. A selector lets you inspect records that share a location. The map covers all matching points even when the list is paginated.

## Privacy and dependencies

Search and filtering run in your browser. CoolCode serves the selected province’s file. A copied crossing link includes its province and public crossing number. The page uses CoolCode’s shared page counter. Opening the street map sends the visible tile area, IP address and ordinary request headers to OpenStreetMap. Panning, zooming and changing results with the map open may request more tiles. No device location permission is needed. If tiles fail, the list, crossing details and source links remain usable.

Street tiles © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The map uses locally bundled Leaflet 1.9.4 under its [BSD licence](web/vendor/LEAFLET-LICENSE). Keep the attribution and follow the [tile policy](https://operations.osmfoundation.org/policies/tiles/) when hosting a copy.

## Expand or customize

Edit the default province, search, shortcuts, related links or static examples in web/config.json. Use a group code from web/data/index.json and a query with real matches. To add another edition, retain the earlier files separately and update the source URL, labels, regional checks and tests against the new edition before publication.

## Refresh and publication

Run `python3 scripts/refresh.py` to retrieve the official CSV or supply a downloaded copy with `--file PATH`. The importer checks required columns, crossing numbers, group coverage and usable location volume before writing the per-province records and coordinate files. Inspect changes in web/data/. There is no scheduled collector.

Run `node --test tests/*.test.mjs`, `python3 -m unittest discover -s tests -v`, `python3 scripts/build.py` and `python3 tests/browser_smoke.py`. Install the test dependencies from tests/browser-requirements.txt and Playwright Chromium or set CHROMIUM_PATH. The offline build joins coordinates, regenerates example pages and writes the sitemap. Preview dist/ through a local HTTP server. Commit reviewed changes and push main for the Pages workflow to test and publish. Sync the catalogue entry and guide in the CoolCode hub when their wording changes.
