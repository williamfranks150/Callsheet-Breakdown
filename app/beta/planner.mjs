export function rowsFromItems(items,width){
 const rows=[];
 for(const i of items){
  if(!i.str?.trim()||!i.transform)continue;
  const [a,b,c,d,x,y]=i.transform;
  if(Math.abs(b)>Math.abs(a)*.12||Math.abs(c)>Math.abs(d)*.12)continue;
  let r=rows.find(r=>Math.abs(r.y-y)<2.5);
  if(!r){r={y,items:[]};rows.push(r);}
  r.items.push({x,text:i.str.trim()});
 }
 return rows.sort((a,b)=>b.y-a.y).map(r=>({...r,items:r.items.sort((a,b)=>a.x-b.x),width}));
}

export function parseTime(s){
 const m=String(s??'').trim().match(/^(\d{1,2}):?(\d{2})(?:\s*(AM|PM))?$/i);
 if(!m)return null;let h=Number(m[1]),n=Number(m[2]);if(n>59)return null;
 if(m[3]){if(h<1||h>12)return null;h=h%12+(m[3].toUpperCase()==='PM'?12:0);}else if(h>23)return null;
 return String(h).padStart(2,'0')+':'+String(n).padStart(2,'0');
}

export function parsePages(pages,name){
 const line=r=>r.items.map(i=>i.text).join(' ').replace(/\s+/g,' ').trim();
 const top=pages[0]||[], all=pages.flat(),head=top.map(line).join('\n');
 const general=[...new Set([...head.matchAll(/\bCREW\s+CALL\s*:?\s*(\d{1,2}:\d{2}(?:\s*[AP]M)?|\d{3,4})\b/gi)].map(m=>parseTime(m[1])).filter(Boolean))];
 const dates=[...new Set([...head.matchAll(/\b(?:Mon(?:day)?|Tue(?:sday)?|Wed(?:nesday)?|Thu(?:rsday)?|Fri(?:day)?|Sat(?:urday)?|Sun(?:day)?)\s*,?\s*(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+(\d{1,2})\s*,?\s*(20\d{2})\b/gi)].map(m=>{
  const mon=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'].indexOf(m[1].slice(0,3).toLowerCase())+1;
  const date=new Date(Date.UTC(+m[3],mon-1,+m[2]));return date.getUTCMonth()===mon-1&&date.getUTCDate()===+m[2]?date.toISOString().slice(0,10):null;
 }).filter(Boolean))];
 const n=String(name??'').trim().replace(/\s+/g,' ').replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const personal=[];
 if(n){
  const re=new RegExp('\\b'+n+'\\b\\s+(NOT\\s+IN|CALL|O\\/C|\\d{1,2}:\\d{2}(?:\\s*[AP]M)?|\\d{3,4})(?=\\s|$)','i');
  for(const r of all){const match=line(r).match(re);if(match)personal.push(match[1].toUpperCase().replace(/\s+/g,' '));}
 }
 const distinct=[...new Set(personal.map(v=>parseTime(v)||v))];
 let candidate=null,reason='No unique personal call. Enter your confirmed call time.';
 if(distinct.length===1){
  if(parseTime(distinct[0])){candidate=parseTime(distinct[0]);reason='Individual crew-grid call — confirm before relying on it.';}
  else if(distinct[0]==='CALL'&&general.length===1){candidate=general[0];reason='Crew grid says CALL — confirm the general call.';}
  else reason='Crew grid status: '+distinct[0]+'. No numeric personal call.';
 }else if(distinct.length>1)reason='Conflicting crew-grid entries. Choose your unit and enter the confirmed call.';
 else if(general.length===1)reason='General crew call '+general[0]+' found; your personal call is not verified.';
 const labels=/^(?:LOC(?:ATION)?|CREW PARK(?:ING)?|BASE\s*CAMP|TECHLAND|TECH TRUCKS|CREW LUNCH|WEATHER|NEAREST HOSPITAL)\s*:/i;
 const right=top.map(r=>({y:r.y,text:r.items.filter(i=>i.x>=r.width*.68).map(i=>i.text).join(' ').trim()})).filter(r=>r.text);
 function loc(regex){
  const matches=right.map((r,i)=>({r,i,m:r.text.match(regex)})).filter(v=>v.m);
  if(matches.length!==1)return '';
  const {r,i,m}=matches[0];let v=m[1].trim();let last=r.y;
  for(let j=i+1;j<right.length&&last-right[j].y<14;j++){
   if(labels.test(right[j].text))break;
   v+=' '+right[j].text;last=right[j].y;
   if(j===i+2)break;
  }
  return v.trim();
 }
 return {date:dates.length===1?dates[0]:'',general:general.length===1?general[0]:null,candidate,reason,park:loc(/^CREW PARK(?:ING)?\s*:\s*(.*)$/i),tech:loc(/^(?:TECHLAND|TECH TRUCKS)\s*:\s*(.*)$/i),set:loc(/^LOC(?:ATION)?\s*:\s*(.*)$/i)};
}

export function plan(v){
 const t=parseTime(v.call);if(!t)return null;
 const minute=(k,max)=>v[k]!==''&&v[k]!=null&&Number.isInteger(+v[k])&&+v[k]>=0&&+v[k]<=max?+v[k]:null;
 const prep=minute('prep',240),early=minute('early',240),drive=minute('drive',720),shuttle=minute('shuttle',240),transfer=v.report==='set'?minute('transfer',240):0,sleep=minute('sleep',840);
 const [h,m]=t.split(':').map(Number),call=h*60+m;
 const report=early===null?null:call-early;
 const tech=report===null||transfer===null?null:report-transfer;
 const park=tech===null||shuttle===null?null:tech-shuttle;
 const leave=park===null||drive===null?null:park-drive;
 const wake=leave===null||prep===null?null:leave-prep;
 const bed=wake===null||sleep===null?null:wake-sleep;
 return {call,report,tech,park,leave,wake,bed};
}

export function formatTime(n){
 if(n==null)return 'Pending';
 const day=Math.floor(n/1440),time=((n%1440)+1440)%1440,h=Math.floor(time/60);
 return (h%12||12)+':'+String(time%60).padStart(2,'0')+' '+(h<12?'AM':'PM')+(day===-1?' · Previous day':day< -1?' · '+(-day)+' days earlier':day>0?' · Next day':'');
}
