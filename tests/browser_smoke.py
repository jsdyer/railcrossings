"""Check the built explorer at a project subpath and phone width."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def main():
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT / 'dist', Path(temporary) / 'example-tool')
        server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=temporary))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
                page = browser.new_page(viewport={'width': 390, 'height': 844})
                errors = []
                tiles = []
                def intercept(route):
                    if 'tile.openstreetmap.org/' in route.request.url:
                        tiles.append(route.request.url)
                    route.abort()
                page.route('https://**/*', intercept)
                page.on('pageerror', lambda error: errors.append(str(error)))
                root=f'http://127.0.0.1:{server.server_port}/example-tool/'
                page.set_viewport_size({'width':1060, 'height':900})
                page.goto(root+'?area=BC&line=600458.17592.17590&count=trains#passing')
                page.wait_for_selector('#passing-answer:not(:empty)')
                assert page.locator('#passing-list strong').all_text_contents()==['4','39.86','39.86']
                assert '18,004' in page.inner_text('#passing-answer')
                page.click('#passing-vehicles')
                assert page.locator('#passing-list strong').all_text_contents()==['18,004','3,208','3,612']
                assert page.get_attribute('#passing-share','href')=='?area=BC&line=600458.17592.17590&count=vehicles#passing'
                page.set_viewport_size({'width':320, 'height':760})
                page.select_option('#passing-route','17590.17587')
                page.click('#passing summary')
                assert page.locator('#passing-list strong').all_text_contents()==['3,612','25']
                assert page.inner_text('#passing-details').count('39.86')==2
                assert page.get_attribute('#passing-source','href').startswith('https://')
                assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
                page.select_option('#passing-region','YT')
                page.wait_for_function("document.querySelector('#passing-warning').textContent.includes('No matching sets')")
                page.select_option('#passing-region','NS')
                page.wait_for_selector('#passing-content')
                assert page.input_value('#passing-route')=='33953.4366'
                assert page.input_value('#group')=='BC'
                page.select_option('#passing-region','BC')
                page.locator('#passing-list a').first.click()
                page.wait_for_selector('.record')
                assert 'tc=600458' in page.url and page.locator('#passing').is_hidden()
                assert not tiles
                page.set_viewport_size({'width':390, 'height':844})
                page.goto(root)
                page.wait_for_selector('#passing-answer:not(:empty)')
                page.wait_for_selector('.record', timeout=30000)
                assert 'matching record' in page.locator('#status').inner_text()
                assert page.locator('#query').bounding_box()['y'] < 844
                assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
                page.select_option('#sort','vehicles')
                assert '48,300' in page.locator('#results .vehicles strong').first.inner_text()
                assert '100%' in page.locator('#results .vehicles .gauge div').first.get_attribute('style')
                page.select_option('#sort','trains')
                assert '39.86' in page.locator('#results .trains strong').first.inner_text()
                page.click('#reset')
                assert page.input_value('#sort') == '' and page.input_value('#query') == ''
                assert not tiles
                page.set_viewport_size({'width':320, 'height':760})
                page.fill('#query','Halifax')
                page.wait_for_function("document.querySelector('#status').textContent.startsWith('0 matching')")
                page.select_option('#access','Public')
                page.route('**/data/ab.json',lambda route: route.fulfill(json=[]))
                page.click('#search-others')
                page.wait_for_selector('#other-groups button')
                assert 'Could not check Alberta' in page.inner_text('#other-groups')
                assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
                page.unroute('**/data/ab.json')
                page.click('#search-others')
                page.wait_for_selector('#search-others',state='hidden')
                assert 'Could not check' not in page.inner_text('#other-groups')
                page.get_by_role('button',name='Nova Scotia ·').click()
                page.wait_for_selector('.record')
                assert page.input_value('#group')=='NS' and page.input_value('#query')=='Halifax'
                assert page.input_value('#access')=='Public'
                assert not page.inner_text('#other-groups')
                page.get_by_role('button',name='Langley',exact=True).click()
                page.wait_for_selector('.record')
                page.click('#toggle')
                page.wait_for_selector('.cluster')
                page.wait_for_selector('#tile-error')
                assert tiles
                assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
                before = page.locator('.pin').count()
                page.locator('.cluster').first.click()
                page.click('#fit')
                assert page.locator('.pin').count() == before
                page.get_by_role('button', name='96 Avenue').click()
                page.locator('.pin.single').first.click()
                assert '17590' in page.locator('#selection').inner_text()
                page.get_by_role('button', name='Back to map').click()
                page.get_by_role('button', name='Show on map').first.click()
                page.wait_for_selector('#selection')
                assert '49.17303' in page.locator('#selection').inner_text()
                page.get_by_role('button', name='Halifax', exact=True).click()
                page.wait_for_function("document.querySelector('#status').textContent.includes('Nova Scotia')")
                assert page.locator('#selection').is_hidden()
                page.select_option('#access','Public')
                assert 'Public' in page.locator('.record').first.inner_text()
                page.select_option('#access','')
                page.select_option('#group','BC')
                page.wait_for_function("document.querySelector('#status').textContent.includes('British Columbia') && !document.querySelector('#more').hidden")
                page.click('#more')
                assert page.locator('#results .record').count() == 60
                page.fill('#query','51004')
                page.get_by_text('No usable location in this edition.').first.wait_for()
                page.wait_for_selector('#toggle:disabled')
                assert page.locator('#map-panel').is_hidden()
                page.locator('#query').fill('<img src=x onerror=alert(1)>')
                page.wait_for_timeout(350)
                assert page.locator('#results img').count() == 0
                assert '0 matching records' in page.locator('#status').inner_text()
                page.set_viewport_size({'width':1280, 'height':900})
                page.goto(f'http://127.0.0.1:{server.server_port}/example-tool/?area=BC&q=17590&tc=17590')
                page.wait_for_selector('.record')
                assert page.locator('.record').count() == 1
                page.get_by_role('button',name='Show on map').click()
                page.wait_for_selector('#selection')
                assert '96 Th Ave' in page.locator('#selection').inner_text()
                assert not errors, errors
                browser.close()
        finally:
            server.shutdown()
    print('Browser checks passed: map grouping, list, filters, missing locations, links and mobile layout')

if __name__ == '__main__':
    main()
