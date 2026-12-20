# Rail Crossings

[Map Canadian railway crossings](https://coolcode.ca/railcrossings/) or browse the list by province, road, community, railway and reported access.

<!-- coolcode:guide -->
Try Langley or Halifax and choose Load street map. If the wrong region is selected, choose Check other regions, then a match to keep the search and access filter. Any region that could not be checked is named separately. Select a numbered group to zoom in, then a dot to see the crossing’s reported daily train and vehicle traffic. The list also includes crossings without usable coordinates. Check the displayed inventory edition before interpreting the historical estimates. Some crossings are private.
<!-- /coolcode:guide -->

## Compare reported traffic

Start with Langley and choose **Most vehicles per day** or **Most trains per day**. The list sorts all matches, with unreported values last. **Inventory order** restores the source order. **Clear search** keeps your current region and resets the text, access filter and ordering.

Each bar shows one crossing’s reported daily estimate divided by the largest reported value for that measure across all matches in this region, including later pages and unmapped records. Trains and vehicles have separate scales. A reported zero has an empty bar. Unreported values have no bar. The scale changes as you filter. Follow **Crossing link** to open one record, or match its crossing number against the linked Transport Canada CSV. These historical estimates do not indicate current traffic or crossing safety.

## Data and attribution

[Transport Canada, Grade Crossings Inventory](https://tc.canada.ca/en/rail-transportation/grade-crossings/grade-crossings-inventory), [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada). The retrieval date identifies the imported download. The separate source check date can advance when the publisher still offers the same edition. Traffic figures are estimates from the displayed edition. Conditions, access and volumes may have changed. Follow current signs and respect private property.

The map uses the published latitude and longitude joined by Transport Canada crossing number. The 2023 edition contained 24,852 records, of which 23,721 passed basic location checks. Another 1,128 lacked a complete coordinate pair and three fell outside broad regional rectangles. These records remain searchable. The rectangles in scripts/refresh.py catch obvious errors. Positions are approximate and have no independent boundary or field verification. A number groups nearby results on the screen. Zooming separates points where possible. A selector lets you inspect records that share a location. The map covers all matching points even when the list is paginated.

## Privacy and dependencies

Search and filtering run in your browser. CoolCode serves the selected province’s file. Check other regions downloads the other regional files on demand (about 14 MB uncompressed in the current edition). An interrupted or incomplete regional file is excluded and flagged. A copied crossing link includes its province and public crossing number. The page uses CoolCode’s shared page counter. Opening the street map sends the visible tile area, IP address and ordinary request headers to OpenStreetMap. Panning, zooming and changing results with the map open may request more tiles. No device location permission is needed. If tiles fail, the list, crossing details and source links remain usable.

Street tiles © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The map uses locally bundled Leaflet 1.9.4 under its [BSD licence](web/vendor/LEAFLET-LICENSE). Keep the attribution and follow the [tile policy](https://operations.osmfoundation.org/policies/tiles/) when hosting a copy.

## Expand or customize

Edit the default province, search, shortcuts, related links or static examples in web/config.json. Use a group code from web/data/index.json and a query with real matches. If Transport Canada changes the CSV filename or schema, review the catalogue and update the recognized filename or column checks in scripts/refresh.py. Git history preserves the earlier editions.

## Refresh and publication

Run `python3 scripts/refresh.py` to check the Open Government catalogue and retrieve the latest supported English CSV. Supply `--file PATH` for an offline rebuild using the CSV matching the bundled source URL and edition. The importer checks required columns, crossing numbers, group coverage and usable location volume before writing the per-province records and coordinate files.

GitHub Actions checks the catalogue monthly on the 20th at 09:39 UTC. The same workflow accepts a manual run on `main`. An unchanged CSV advances `data/index.json`’s `checked_at` without changing its edition or retrieval date. Failed validation leaves the existing public edition in place. The schedule guard and CoolCode watchdog cover `refresh.yml`.

Run `node --test tests/*.test.mjs`, `python3 -m unittest discover -s tests -v`, `python3 scripts/build.py` and `python3 tests/browser_smoke.py`. Install the test dependencies from tests/browser-requirements.txt and Playwright Chromium or set CHROMIUM_PATH. The offline build joins coordinates, regenerates example pages and writes the sitemap. Preview dist/ through a local HTTP server. Commit reviewed changes and push main for the Pages workflow to test and publish. Sync the catalogue entry and guide in the CoolCode hub when their wording changes.

### Navigation on subpages

Keep the CoolCode tool home link and search on independently opened records
and guides. Pages without the shared layout use `/assets/tool-finder.js` alone,
which adds no visit counter. After editing a template, run
`python3 scripts/build.py` and publish through the existing main branch
workflow. Check a nested page on CoolCode after deployment.
