import { mountPassing } from './passing.mjs';
import { matches, recordText, accessOf, metrics, dailyTraffic, trafficScale, orderByTraffic } from './model.mjs';
import { createMap } from './map.mjs';

const id = key => document.getElementById(key);
const params = new URLSearchParams(location.search);
let index, group, records = [], matched = [], mapped = [], visible = 30, request = 0;
let map, open = false, timer;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function button(label, action) {
  const node = element('button', label);
  node.addEventListener('click', action);
  return node;
}
function link(label, href) {
  const node = element('a', label);
  node.href = href;
  return node;
}
let maximum;
const volume = n => n === null ? 'Unreported' : n.toLocaleString('en-CA', {maximumFractionDigits: 12});

function gauges(record) {
  const strip = element('div', '', 'traffic');
  for (const [key, label] of Object.entries(metrics)) {
    const n = record.traffic[key];
    const box = element('div', '', key);
    const value = element('strong', volume(n), n === null ? 'absent' : '');
    box.append(element('span', label), value);
    if (n !== null) {
      const bar = element('div', '', 'gauge');
      bar.setAttribute('aria-hidden','true');
      const fill = element('div');
      fill.style.width = (maximum[key] ? 100*n/maximum[key] : 0) + '%';
      bar.append(fill);
      box.append(bar);
    }
    strip.append(box);
  }
  return strip;
}
function card(record, selected = false) {
  const card = element('article', '', 'record');
  const heading = element('div', '', 'station');
  heading.append(element('h3', record.t), element('span', accessOf(record) + ' access', 'access'));
  card.append(heading, element('p', record.s), gauges(record));
  const details = element('dl');
  for (const [key, value] of record.d) details.append(element('dt', key), element('dd', value));
  if (record.point) details.append(element('dt', 'Reported location'), element('dd', record.point.join(', ')));
  const more = element('details');
  more.open = selected || matched.length === 1;
  more.append(element('summary', 'Railway, protection and record details'), details);
  card.append(more);
  if (!record.point) card.append(element('p', 'No usable location in this edition.'));
  else if (!selected) card.append(button('Show on map', () => showMap(record)));
  const number = Object.fromEntries(record.d)['Crossing number'];
  card.append(link('Crossing link', '?' + new URLSearchParams({area: group.code, q: number, tc: number})));
  try {
    const url = new URL(record.l);
    if (url.protocol === 'https:') card.append(link('Original source', url.href));
  } catch { /* Omit invalid source links. */ }
  return card;
}
function clearSelection() {
  map?.mark(null);
  id('selection').replaceChildren();
  id('selection').hidden = true;
}
function choose(items) {
  const panel = id('selection');
  panel.replaceChildren();
  panel.hidden = false;
  const detail = element('div');
  if (items.length > 1) {
    const select = element('select');
    select.id = 'nearby';
    for (const [i, record] of items.entries()) select.add(new Option(record.t + ' · ' + record.s, i));
    const label = element('label', 'Choose a crossing at this location');
    label.htmlFor = select.id;
    select.onchange = () => detail.replaceChildren(card(items[select.value], true));
    panel.append(label, select);
  }
  detail.append(card(items[0], true));
  panel.append(detail, button('Back to map', () => {
    clearSelection();
    id('map').focus({preventScroll: true});
    id('map').scrollIntoView({block: 'center'});
  }));
  panel.focus({preventScroll: true});
  // Keep the street map in view alongside the start of the selected record.
  id('map').scrollIntoView({block: 'start'});
}
function mapState() {
  const showing = open && mapped.length > 0;
  id('map-panel').hidden = !showing;
  id('toggle').disabled = !mapped.length;
  id('toggle').textContent = showing ? 'Hide map' : 'Load street map';
  id('toggle').setAttribute('aria-expanded', String(showing));
  clearSelection();
  if (showing && map) map.reset(mapped);
}
async function showMap(record) {
  const current = request;
  try {
    await import('./vendor/leaflet.js');
    if (current !== request || !mapped.length || (record && !mapped.includes(record))) return;
    open = true;
    id('map-panel').hidden = false;
    map ??= createMap(choose);
    mapState();
    if (record) map.focus(record);
    else id('map-panel').scrollIntoView({block: 'nearest'});
  } catch {
    open = false;
    mapState();
    id('coverage').textContent = 'Map unavailable. The crossing records remain below.';
  }
}
id('toggle').onclick = () => {
  if (open) { open = false; mapState(); }
  else showMap();
};
id('fit').onclick = () => { clearSelection(); map?.fit(); };

const count = n => n.toLocaleString('en-CA');
function list() {
  id('results').replaceChildren(...orderByTraffic(matched, id('sort').value).slice(0, visible).map(r => card(r)));
  id('more').hidden = matched.length <= visible;
  const noun = matched.length === 1 ? 'record' : 'records';
  id('status').textContent = count(matched.length) + ' matching ' + noun + ' in ' + group.name
    + '. Showing ' + count(Math.min(visible, matched.length)) + ' below.';
}
// Opt in to the larger download only after an explicit request. An aborted or
// incomplete search must never look like there are no records elsewhere.
let scan;
function clearScan() {
  scan?.abort();
  scan = null;
  id('other-groups').replaceChildren();
  id('search-others').hidden = true;
  id('search-others').disabled = false;
}
id('search-others').onclick = async () => {
  const buttonNode = id('search-others');
  if (!group || buttonNode.disabled) return;
  const query = id('query').value, access = id('access').value;
  const others = index.groups.filter(g => g.code !== group.code);
  buttonNode.disabled = true;
  scan = new AbortController();
  const {signal} = scan;
  const panel = id('other-groups');
  panel.textContent = 'Checking the other regions in this inventory…';
  const hits = [], missed = [];
  for (const region of others) {
    if (signal.aborted) return;
    try {
      const rows = await readGroup(region, signal);
      const number = rows.filter(row => (!access || accessOf(row) === access) && matches(row, query)).length;
      if (number) hits.push([region,number]);
    } catch {
      if (signal.aborted) return;
      missed.push(region.name);
    }
  }
  if (signal.aborted) return;
  panel.replaceChildren();
  if (hits.length) {
    panel.append(element('p','Keep this search and open the matching region.'));
    for (const [region,number] of hits) {
      panel.append(button(region.name+' · '+count(number), () => {
        exact = null;
        loadGroup(region.code);
        id('group').focus();
      }));
    }
  } else if (missed.length < others.length) {
    panel.append(element('p','No matches in the other regions checked. Try a shorter search or change reported access.'));
  }
  if (missed.length) {
    panel.append(element('p','Could not check '+new Intl.ListFormat('en-CA').format(missed)+'. Try again.'));
    buttonNode.disabled = false;
  } else buttonNode.hidden = true;
};
async function readGroup(region, signal) {
  const response = await fetch(new URL('./data/' + region.file, import.meta.url), {signal});
  if (!response.ok) throw new Error('Unavailable');
  const rows = await response.json();
  if (!Array.isArray(rows) || rows.length !== region.count) throw new Error('Incomplete inventory');
  return rows;
}
let exact = params.get('tc');
function render() {
  clearScan();
  if (!group) return;
  const query = id('query').value;
  const access = id('access').value;
  matched = records.filter(r => (exact ? Object.fromEntries(r.d)['Crossing number'] === exact : matches(r, query))
    && (!access || accessOf(r) === access));
  if (!exact && query.trim() && index.groups.length > 1) id('search-others').hidden = false;
  mapped = matched.filter(r => r.point);
  maximum = trafficScale(matched);
  const scale = id('scale');
  scale.replaceChildren();
  if (matched.length) {
    const values = Object.keys(metrics).filter(k => maximum[k] !== null)
      .map(k => volume(maximum[k]) + ' ' + k);
    scale.append(element('strong', index.edition + '. '));
    scale.append(values.length
      ? 'Bars compare daily estimates with the highest in these matches (' + values.join(', ') + '). Each measure has its own scale. Missing values sort last by traffic. '
      : 'No traffic estimates for these matches. ');
    scale.append(link('Source CSV', index.download));
  } else {
    scale.textContent = 'Try a shorter search or clear the search to see all crossings in this region.';
  }
  visible = 30;
  list();
  id('coverage').textContent = count(mapped.length) + ' of ' + count(matched.length) + ' matches have usable locations.'
    + (matched.length > mapped.length ? ' The rest appear only in the list.' : '');
  mapState();
}
async function loadGroup(code) {
  clearScan();
  const next = index.groups.find(g => g.code === code);
  const current = ++request;
  group = null;
  records = matched = mapped = [];
  id('group').value = code;
  id('status').textContent = 'Loading ' + next.name + '…';
  id('coverage').textContent = '';
  id('scale').replaceChildren();
  id('results').replaceChildren();
  id('more').hidden = true;
  mapState();
  try {
    const data = await readGroup(next);
    if (current !== request) return;
    records = data.map(r => ({ ...r, _search: recordText(r), traffic: dailyTraffic(r) }));
    group = next;
    render();
  } catch {
    if (current !== request) return;
    group = null;
    id('status').textContent = 'Could not load ' + next.name + '. ';
    id('status').append(button('Try again', () => loadGroup(code)));
  }
}
id('group').onchange = () => {
  exact = null;
  // A previous place or crossing number rarely makes sense in a new province.
  id('query').value = '';
  loadGroup(id('group').value);
};
id('query').oninput = () => {
  clearScan();
  exact = null;
  clearTimeout(timer);
  timer = setTimeout(render, 180);
};
id('access').onchange = render;
id('sort').onchange = () => {
  if (!group) return;
  visible = 30;
  list();
};
id('reset').onclick = () => {
  clearTimeout(timer);
  exact = null;
  id('query').value = '';
  id('access').value = '';
  id('sort').value = '';
  render();
  id('query').focus();
};
id('more').onclick = () => { visible += 30; list(); };

try {
  const [config, catalogue] = await Promise.all(['config.json', 'data/index.json'].map(async file => {
    const response = await fetch(new URL(file, import.meta.url));
    if (!response.ok) throw new Error('Unavailable');
    return response.json();
  }));
  index = catalogue;
  id('vintage').textContent = index.edition + ' ↓';
  id('source-note').textContent = config.source_note;
  id('credit').textContent = config.credit;
  const total = index.groups.reduce((n, g) => n + g.mapped, 0);
  id('edition').textContent = count(total) + ' of ' + count(index.count) + ' records have both coordinates within broad regional bounds. '
    + index.edition + '. Retrieved ' + index.retrieved + '.'
    + (index.checked_at ? ' Source checked ' + index.checked_at.slice(0, 10) + ' (UTC).' : '');
  id('source').href = index.source;
  id('download').href = index.download;
  document.querySelector('label[for="group"]').textContent = config.label;
  document.querySelector('label[for="query"]').textContent = config.search;
  for (const g of index.groups) id('group').add(new Option(g.name + ' (' + g.code + ')', g.code));
  id('group').disabled = false;
  for (const [title, url] of config.related) id('related').append(link(title, url));
  for (const [name, code, query] of config.shortcuts) {
    id('examples').append(button(name, () => {
      exact = null;
      id('query').value = query;
      id('access').value = '';
      if (group?.code === code) render();
      else loadGroup(code);
    }));
  }
  id('query').value = exact || (params.get('q') ?? (params.has('area') ? '' : config.default_query));
  const initial = index.groups.find(g => g.code === (params.get('area') || config.default_group)) || index.groups[0];
  await loadGroup(initial.code);
  mountPassing(index,config,group,records,readGroup);
} catch {
  id('status').textContent = 'The data catalogue could not be loaded. Reload the page to try again.';
}
