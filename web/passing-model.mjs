import {dailyTraffic} from './model.mjs';

function parseRow(row) {
  const d=Object.fromEntries(row.d);
  const id=d['Crossing number'];
  const {trains,vehicles}=dailyTraffic(row);
  if (!id || d.Access!=='Public' || !Array.isArray(row.point) || row.point.length!==2 || !row.point.every(Number.isFinite)
      || trains===null || vehicles===null) return null;
  return {id,road:row.t,authority:row.a,point:row.point,trains,vehicles,railway:d.Railway};
}

export function choicesFor(records,code,examples=[]) {
  const byID=new Map(), groups=new Map(), choices=new Map();
  for (const record of records) {
    const row=parseRow(record);
    if (!row) continue;
    byID.set(row.id,row);
    if (!row.road || ['-','Unknown','Unnamed crossing'].includes(row.road) || !row.authority || ['-','Unknown'].includes(row.authority)) continue;
    const key=JSON.stringify([row.authority,row.road]);
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(row);
  }
  function add(rows,label,example=false){
    if (rows.length<2 || rows.length>3 || rows.some(r=>!r) || new Set(rows.map(r=>r.id)).size!==rows.length) return;
    const ns=Math.max(...rows.map(r=>r.point[0]))-Math.min(...rows.map(r=>r.point[0]));
    const ew=Math.max(...rows.map(r=>r.point[1]))-Math.min(...rows.map(r=>r.point[1]));
    if (!ns && !ew) return;
    const east=ew>=ns;
    rows.sort((a,b)=>(east ? a.point[1]-b.point[1] : b.point[0]-a.point[0]) || a.id.localeCompare(b.id));
    const id=rows.map(r=>r.id).join('.');
    if (!choices.has(id)) choices.set(id,{id,label,rows,example,direction:east?'West to east':'North to south'});
  }
  for (const e of examples) {
    if (e.area!==code) continue;
    // Require the reviewed road and authority labels to protect saved examples after a revision.
    const rows=e.points.map(([id,road])=>{
      const row=byID.get(id);
      if (row && row.authority===e.authority && row.road===road) return row;
    });
    add(rows,e.label,true);
  }
  for (const rows of groups.values()) add(rows,rows[0].authority+' · '+rows[0].road);
  return choices;
}

export function compare(rows,key) {
  if (!['trains','vehicles'].includes(key)) throw new RangeError('Choose a daily traffic measure.');
  const other=key==='trains'?'vehicles':'trains';
  const values=rows.map(r=>r[key]), high=Math.max(...values),low=Math.min(...values);
  const leaders=rows.filter(r=>r[key]===high);
  const winners=rows.filter(r=>r[other]===Math.max(...rows.map(r=>r[other])));
  return {other,leaders,winners,high,low,widths:values.map(v=>high?100*v/high:0)};
}

export function passingLink(area,id,key) {
  return '?'+new URLSearchParams({area,line:id,count:key})+'#passing';
}
