import { groupsInView } from './model.mjs';

export function createMap(choose) {
  const L = window.L;
  const map = L.map('map', { scrollWheelZoom: false, maxZoom: 19, minZoom: 2, zoomSnap: 1 });
  const warning = document.getElementById('tile-error');
  const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19, noWrap: true, referrerPolicy: 'strict-origin-when-cross-origin'
  });
  tiles.on('loading', () => { warning.hidden = true; });
  tiles.on('tileerror', () => { warning.hidden = false; });
  tiles.addTo(map);
  L.control.scale({ imperial: false }).addTo(map);
  const pins = L.layerGroup().addTo(map);
  let records = [], selected;
  function mark(record) {
    selected = record;
    pins.eachLayer(pin => pin.getElement()?.classList.toggle('chosen', pin.items.includes(record)));
  }
  function draw() {
    pins.clearLayers();
    for (const group of groupsInView(records, p => map.project(p), map.getBounds())) {
      const bounds = L.latLngBounds(group.map(r => r.point));
      const many = group.length > 1;
      const title = many ? group.length + ' crossings' : group[0].t + ' · ' + group[0].s;
      const marker = L.marker(bounds.getCenter(), {
        title, keyboard: true, riseOnHover: true,
        icon: L.divIcon({ className: many ? 'pin cluster' : 'pin single',
          html: many ? String(group.length) : '', iconSize: [38, 38] })
      }).addTo(pins);
      marker.items = group;
      marker.getElement().classList.toggle('chosen', group.includes(selected));
      marker.getElement().setAttribute('aria-label', title);
      marker.on('click', () => {
        if (many && map.getZoom() < 19 && !bounds.getNorthEast().equals(bounds.getSouthWest())) {
          map.fitBounds(bounds, { padding: [35, 35], maxZoom: 19, animate: false });
        } else { mark(group[0]); choose(group); }
      });
    }
  }
  map.once('load', () => map.on('moveend resize', draw));
  function fit() {
    if (!records.length) return;
    map.invalidateSize();
    map.fitBounds(records.map(r => r.point), { padding: [35, 35], maxZoom: 16, animate: false });
    draw();
  }
  return {
    fit, mark,
    reset(next) { records = next; fit(); },
    focus(record) {
      map.invalidateSize();
      map.setView(record.point, 17, { animate: false });
      draw();
      mark(record);
      choose([record]);
    }
  };
}
