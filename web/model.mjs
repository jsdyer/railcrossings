export function normalise(value) {
  return String(value ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('en-CA');
}
export function searchTokens(value) {
  return normalise(value).trim().split(/\s+/).filter(Boolean);
}
export function recordText(record) {
  return normalise([record.t, record.s, record.a, record.k, ...(record.d || []).flat()].join(' '));
}
export function matches(record, query) {
  const text = record._search || recordText(record);
  return searchTokens(query).every(token => text.includes(token));
}

// Bucket projected coordinates in world pixels so groups stay stable while panning.
// Keep every record in its group, including identical published positions.
export function groupsInView(records, project, bounds, cell = 48) {
  const buckets = new Map();
  for (const record of records) {
    if (!record.point || !bounds.contains(record.point)) continue;
    const {x, y} = project(record.point);
    const key = Math.floor(x / cell) + ',' + Math.floor(y / cell);
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(record);
  }
  return [...buckets.values()];
}

export function accessOf(record) {
  return Object.fromEntries(record.d).Access || 'Unreported';
}

export const metrics = {trains: 'Reported trains per day', vehicles: 'Reported vehicles per day'};

export function dailyTraffic(record) {
  const details = Object.fromEntries(record.d);
  const values = {};
  for (const [key, field] of Object.entries(metrics)) {
    const raw = String(details[field] ?? '').trim();
    const n = Number(raw);
    values[key] = raw && Number.isFinite(n) && n >= 0 ? n : null;
  }
  return values;
}

// Derive each scale from the full filtered list, including rows without coordinates.
export function trafficScale(rows) {
  const maximum = {trains: null, vehicles: null};
  for (const {traffic} of rows) {
    for (const key of Object.keys(metrics)) {
      if (traffic[key] !== null && (maximum[key] === null || traffic[key] > maximum[key])) {
        maximum[key] = traffic[key];
      }
    }
  }
  return maximum;
}

export function orderByTraffic(rows, key) {
  if (!Object.hasOwn(metrics, key)) return rows;
  return rows.slice().sort((a,b) => (b.traffic[key] ?? -1) - (a.traffic[key] ?? -1));
}
