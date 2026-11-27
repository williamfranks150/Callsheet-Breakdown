import {rowsFromItems,parsePages,plan,formatTime} from './planner.mjs';
const $=id=>document.getElementById(id);
const fields=['name','date','call','report','park','tech','set','drive','shuttle','transfer','prep','early','sleep'];
const manual=new Set();let note='',candidate=null,busy=false;
const get=()=>Object.fromEntries(fields.map(k=>[k,$(k).value]));
const prefs=['name','prep','early','sleep','report'];
try{const saved=JSON.parse(localStorage.getItem('itinerarium-beta-prefs')||'{}');for(const k of prefs)if(typeof saved[k]==='string')$(k).value=saved[k];$('theme').value=saved.theme==='paper'?'paper':'aurora';}catch{}
function store(){try{localStorage.setItem('itinerarium-beta-prefs',JSON.stringify({...Object.fromEntries(prefs.map(k=>[k,$(k).value])),theme:$('theme').value}));}catch{}}
function render(){
 const v=get(),p=plan(v);
 document.documentElement.dataset.theme=$('theme').value;
 $('dateLabel').textContent=v.date?new Date(v.date+'T12:00:00').toLocaleDateString('en-CA',{weekday:'long',month:'long',day:'numeric',year:'numeric'}):'Set your next call.';
 for(const [id,k] of [['bed','bed'],['wake','wake'],['leave','leave'],['callOut','call']])$(id).textContent=formatTime(p?.[k]);
 $('destination').textContent=v.park||'Enter crew parking';
 $('transferLabel').hidden=v.report!=='set';
 const missing=!v.call?'Enter your personal call.':!v.date?'Confirm the shoot date.':p?.leave==null?'Enter missing travel and arrival allowances.':p?.bed==null?'Enter preparation and sleep target.':'Plan uses your entered travel allowances; traffic not checked.';
 $('notice').textContent=[note,missing].filter(Boolean).join(' ');
 const timeline=$('timeline');timeline.replaceChildren();
 for(const [label,k] of [['Crew parking','park'],['Tech trucks','tech'],['Report target','report'],['Personal call','call']]){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=formatTime(p?.[k]);timeline.append(dt,dd);}
}
function edit(){ $('editor').hidden=false;$('editor').scrollIntoView({block:'start',behavior:'smooth'}); }
for(const k of fields)$(k).addEventListener('input',()=>{manual.add(k);if(k==='call')candidate=null;if(prefs.includes(k))store();render();});
$('theme').addEventListener('change',()=>{store();render();});
$('editBtn').addEventListener('click',edit);
$('done').addEventListener('click',()=>{$('editor').hidden=true;note=candidate&&$('call').value===candidate?'Imported call reviewed by user.':'';candidate=null;render();window.scrollTo(0,0);});
$('clear').addEventListener('click',()=>{for(const k of ['date','call','park','tech','set','drive','shuttle','transfer'])$(k).value='';manual.clear();candidate=null;note='';render();});
$('importBtn').addEventListener('click',()=>{if(!$('name').value.trim()){note='Enter your name as listed on the call sheet, then tap Import again.';edit();$('name').focus();render();return;}if(!busy)$('pdf').click();});
$('pdf').addEventListener('change',async()=>{
 const file=$('pdf').files[0];$('pdf').value='';if(!file||busy)return;
 if(file.size>30*1024*1024){note='PDF exceeds the 30 MB beta limit. Enter details manually.';render();edit();return;}
 busy=true;$('importBtn').disabled=true;note='Reading PDF on this device…';render();let task;
 try{
  const pdfjs=await import('./vendor/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.mjs',import.meta.url).href;
  task=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,disableFontFace:true,cMapUrl:new URL('./vendor/cmaps/',import.meta.url).href,cMapPacked:true,standardFontDataUrl:new URL('./vendor/standard_fonts/',import.meta.url).href});
  const doc=await task.promise;if(doc.numPages>40)throw Error('PDF exceeds beta page limit');
  const pages=[];
  for(let i=1;i<=doc.numPages;i++){const pg=await doc.getPage(i);const data=await pg.getTextContent();pages.push(rowsFromItems(data.items,pg.getViewport({scale:1}).width));}
  if(!pages.some(r=>r.length>3)){note='No readable text found. Scanned PDF OCR is not implemented in this beta; enter the call manually.';edit();render();return;}
  const result=parsePages(pages,$('name').value);
  if($('date').value&&result.date&&$('date').value!==result.date){note='Different shoot date detected. Clear the current day before importing a new date.';edit();render();return;}
  const imports={date:result.date,park:result.park,tech:result.tech,set:result.set,call:result.candidate};
  for(const [k,val] of Object.entries(imports))if(val&&!manual.has(k)&&!$(k).value)$(k).value=val;
  candidate=result.candidate;note=result.reason+(result.candidate&&$('call').value!==result.candidate?' Existing call preserved; check the discrepancy.':'')+' Review imported fields, then tap Done.';
  edit();render();
 }catch(e){note='PDF could not be read in this beta. Enter the call manually; no document was uploaded.';edit();render();}
 finally{if(task)try{await task.destroy();}catch{}busy=false;$('importBtn').disabled=false;}
});
render();