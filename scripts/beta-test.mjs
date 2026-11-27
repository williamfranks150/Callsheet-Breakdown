import assert from 'node:assert/strict';
import {rowsFromItems,parsePages,plan,formatTime,parseTime} from '../app/beta/planner.mjs';
const row=(y,items)=>({y,width:612,items:items.map(([x,text])=>({x,text}))});
const header=[row(940,[[445,'CREW PARK: Example parking,']]),row(929,[[450,'North entrance']]),row(917,[[257,'Thursday, Nov 19, 2026']]),row(874,[[240,'CREW CALL: 0730']]),row(840,[[499,'TECHLAND: Example trucks']]),row(830,[[450,'West gate']])];
const personal=[row(650,[[10,'B Cam 1st AC'],[109,'Alex Example'],[188,'0715'],[220,'MAKEUP'],[420,'Driver'],[510,'Per MR']])];
const r=parsePages([header,[],personal],'Alex Example');
assert.equal(r.candidate,'07:15');assert.equal(r.general,'07:30');assert.equal(r.date,'2026-11-19');assert.equal(r.park,'Example parking, North entrance');assert.equal(r.tech,'Example trucks West gate');
const v={call:r.candidate,prep:60,early:20,drive:30,shuttle:15,transfer:0,report:'tech',sleep:480};
assert.equal(plan(v).wake,310);assert.equal(plan(v).leave,370);assert.equal(plan(v).bed,-170);
assert.equal(plan({...v,drive:''}).wake,null);assert.equal(plan({...v,shuttle:''}).leave,null);
assert.equal(plan({...v,report:'set',transfer:10}).leave,360);assert.equal(plan({...v,report:'set',transfer:''}).leave,null);
assert.equal(plan({...v,call:'00:30'}).wake,-95);assert.equal(parsePages([header,personal],'Unknown Person').candidate,null);
assert.equal(parsePages([header,personal,[row(500,[[109,'Alex Example'],[188,'0830']])]],'Alex Example').candidate,null);
assert.equal(parsePages([header,[row(600,[[100,'Alex Example'],[170,'NOT IN']])]],'Alex Example').candidate,null);
assert.equal(parseTime('2460'),null);assert.equal(formatTime(-170),'9:10 PM · Previous day');
const rows=rowsFromItems([{str:'Alex Example',transform:[7,0,0,7,100,600]},{str:'0715',transform:[7,0,0,7,188,600]},{str:'WATERMARK',transform:[7,7,-7,7,0,600]}],612);
assert.equal(rows[0].items.length,2);assert.equal(parsePages([header,rows],'Alex Example').candidate,'07:15');
console.log('Planner and layout regression checks passed.');
// Exercise PDF.js with a real, fictional PDF generated from scratch.
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
const contents='BT /F1 11 Tf 1 0 0 1 230 740 Tm (CREW CALL: 0730) Tj 1 0 0 1 100 600 Tm (Alex Example) Tj 1 0 0 1 188 600 Tm (0715) Tj ET';
const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+contents.length+' >>\nstream\n'+contents+'\nendstream'];
let raw='%PDF-1.4\n',offsets=[0];
for(let i=0;i<objects.length;i++){offsets.push(raw.length);raw+=(i+1)+' 0 obj\n'+objects[i]+'\nendobj\n';}
const xref=raw.length;raw+='xref\n0 6\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
const task=pdfjs.getDocument({data:new Uint8Array(Buffer.from(raw)),isEvalSupported:false,standardFontDataUrl:process.cwd()+'/node_modules/pdfjs-dist/standard_fonts/'});
try{const doc=await task.promise;const pg=await doc.getPage(1);const tc=await pg.getTextContent();const parsed=parsePages([rowsFromItems(tc.items,612)],'Alex Example');assert.equal(parsed.general,'07:30');assert.equal(parsed.candidate,'07:15');console.log('Fictional actual PDF passed PDF.js extraction.');}finally{await task.destroy();}
