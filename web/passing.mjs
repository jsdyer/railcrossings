import {choicesFor,compare,passingLink} from './passing-model.mjs';

const $=id=>document.getElementById('passing-'+id);
const pretty=n=>n.toLocaleString('en-CA',{maximumFractionDigits:6});
const ids=rows=>rows.map(r=>'TC '+r.id).join(' and ');
const names={vehicles:'vehicles',trains:'trains'};
const singular={vehicles:'vehicle',trains:'train'};
function amount(n,key){
  return pretty(n)+' '+(n===1?singular[key]:names[key]);
}

function explain({leaders,winners,high,low,other},key) {
  const best=leaders[0];
  if(high===low) {
    const second=winners[0];
    const first='All tied at '+amount(high,key)+' a day.';
    return winners.length===1 ? first+' '+ids(winners)+' had the most '+other+' at '+pretty(second[other])+' a day.' : first;
  }
  const first=leaders.length>1 ? ids(leaders)+' tied at '+amount(high,key)+' a day.' :
    ids(leaders)+' led with '+amount(high,key)+' a day.';
  if(winners.length===1 && winners[0][key]===low) {
    return leaders.length===2 ?
      ids(winners)+' had the most '+other+' ('+pretty(winners[0][other])+') but only '+amount(low,key)+' a day. The other two tied at '+pretty(high)+'.' :
      first+' '+ids(winners)+' had the most '+other+' but the fewest '+key+'.';
  }
  if(leaders.length===1 && winners.length===2 && !winners.includes(best))return first+' Both other crossings had more '+other+'.';
  if(winners.length===1 && winners[0]===best && leaders.length===1)return first+' It also had the most '+other+'.';
  return first+' The highest '+(other==='vehicles'?'road':'train')+' count was '+pretty(winners[0][other])+' a day.';
}

function card(row,key,width,isLeader){
  const part=document.createElement('div');
  part.className='line-stop'+(isLeader?' first-stop':'');
  const number=document.createElement('a');
  number.textContent='TC '+row.id;
  number.href='?'+new URLSearchParams({area:$('region').value,q:row.id,tc:row.id});
  const value=document.createElement('strong');
  value.textContent=pretty(row[key]);
  const gauge=document.createElement('span'),fill=document.createElement('span');
  gauge.className='line-rail';
  gauge.setAttribute('aria-hidden','true');
  fill.style.width=width+'%';
  gauge.append(fill);
  const road=document.createElement('small');
  road.textContent=row.road;
  part.append(number,value,gauge,road);
  return part;
}

export function mountPassing(index, config, group, records, fetchRegion) {
  const panel=document.getElementById('passing');
  const params=new URLSearchParams(location.search);
  // Existing bookmarked searches and direct crossing links still open straight to the list.
  if (!group || params.has('tc') || params.has('q') || (params.has('area')&&!params.has('line'))) return;
  let key=params.get('count')==='vehicles'?'vehicles':'trains';
  let choices, region, revision=0;
  for (const g of index.groups) {
    const option=new Option(g.code,g.code);
    option.title=g.name;
    option.setAttribute('aria-label',g.name);
    $('region').add(option);
  }
  $('source').href=index.download;
  $('edition').textContent=index.edition;
  $('retrieved').textContent=index.retrieved;
  function render() {
    const choice=choices.get($('route').value);
    if (!choice) return;
    const comparison=compare(choice.rows,key);
    const {leaders,widths}=comparison;
    panel.dataset.measure=key;
    $('trains').setAttribute('aria-pressed',String(key==='trains'));
    $('vehicles').setAttribute('aria-pressed',String(key==='vehicles'));
    $('unit').textContent='Estimated '+key+' per day';
    $('direction').textContent=choice.direction;
    $('list').replaceChildren(...choice.rows.map((row,i)=>card(row,key,widths[i],leaders.includes(row))));
    $('answer').textContent=explain(comparison,key);
    $('share').href=passingLink(region.code,choice.id,key);
    $('details').replaceChildren(...choice.rows.map(row=>{
      const line=document.createElement('li');
      line.textContent='TC '+row.id+' · '+row.road+' · '+row.authority+' · '+(row.railway||'Railway unreported')+
        ' · '+row.point.join(', ')+' · '+amount(row.trains,'trains')+' and '+amount(row.vehicles,'vehicles')+' per day.';
      return line;
    }));
  }
  function populate(g,data,line=''){
    region=g;
    choices=choicesFor(data,g.code,config.comparisons);
    $('region').value=g.code;
    $('route').replaceChildren();
    for (const curated of [true,false]) {
      const section=document.createElement('optgroup');
      section.label=curated?'Featured comparisons':'Matching road and authority labels';
      for (const option of choices.values()) {
        if (option.example===curated) section.append(new Option(option.label,option.id));
      }
      if (section.children.length) $('route').append(section);
    }
    $('route').disabled=!choices.size;
    $('content').hidden=!choices.size;
    $('warning').textContent=!choices.size ? 'No matching sets in this region. Try another province.' :
      line && !choices.has(line) ? 'This set is unavailable in this edition. Showing another comparison.' : '';
    $('warning').hidden=!$('warning').textContent;
    if(choices.has(line)) $('route').value=line;
    render();
  }
  $('region').onchange=async()=>{
    const next=index.groups.find(g=>g.code===$('region').value);
    const token=++revision;
    $('warning').textContent='Loading '+next.name+'…';
    $('warning').hidden=false;
    $('content').hidden=true;
    $('route').disabled=true;
    try {
      const rows=next===group?records:await fetchRegion(next);
      if(token===revision)populate(next,rows);
    } catch {
      if(token===revision)$('warning').textContent='Could not load '+next.name+'. Try another region or reload.';
    }
  };
  $('route').onchange=()=>{$('warning').hidden=true;render()};
  for (const metric of Object.keys(names)) $(metric).onclick=()=>{key=metric;render()};
  populate(group,records,params.get('line'));
  panel.hidden=false;
  if(location.hash==='#passing')panel.scrollIntoView({block:'start'});
}
