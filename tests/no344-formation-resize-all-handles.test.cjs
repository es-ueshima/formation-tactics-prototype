'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../integrated-simulator.html'),'utf8');
const script=[...html.matchAll(/<script\\b[^>]*>([\\s\\S]*?)<\\/script>/gi)].map(m=>m[1]).find(s=>s.trim());
function extract(name){const start=script.indexOf(`function ${name}(`);assert.ok(start>=0,name);const open=script.indexOf('{',start);let depth=0,q=null,esc=false;for(let i=open;i<script.length;i++){const c=script[i];if(q){if(esc)esc=false;else if(c==='\\\\')esc=true;else if(c===q)q=null;continue;}if(c==='"'||c==="'"||c==='`'){q=c;continue;}if(c==='{')depth++;else if(c==='}'&&--depth===0)return script.slice(start,i+1);}assert.fail(name);}
const production=['formationCorners','formationPointerMove'].map(extract).join('\\n');
const move=new Function('units','selected','formationDrag','point','dist','w','h','previewFormationLines',`${production}\\nformationPointerMove({});return formationDrag.lines;`);
const base=[{pts:[{x:100,y:100},{x:200,y:100},{x:200,y:160},{x:100,y:160}]}];
const cases=[
 {handle:0,p:{x:-500,y:-500},kind:'corner'},
 {handle:1,p:{x:900,y:-500},kind:'corner'},
 {handle:2,p:{x:-500,y:700},kind:'corner'},
 {handle:3,p:{x:900,y:700},kind:'corner'},
 {handle:4,p:{x:150,y:-500},kind:'side'},
 {handle:5,p:{x:900,y:130},kind:'side'},
 {handle:6,p:{x:150,y:700},kind:'side'},
 {handle:7,p:{x:-500,y:130},kind:'side'}
];
for(const c of cases){
 const d={kind:'resize',corner:c.handle,originalLines:base,box:{x:100,y:100,w:100,h:60},lines:base};
 const lines=move([{id:'A',side:'blue',routed:false}],'A',d,()=>c.p,(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),800,600,()=>{});
 const ps=lines.flatMap(l=>l.pts),xs=ps.map(p=>p.x),ys=ps.map(p=>p.y),b={x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)};
 assert.ok(ps.every(p=>p.x>=-1e-8&&p.x<=800+1e-8&&p.y>=-1e-8&&p.y<=600+1e-8),`handle ${c.handle}: bounds`);
 if(c.kind==='corner')assert.ok(Math.abs(b.w/100-b.h/60)<1e-7,`handle ${c.handle}: aspect ratio`);
 else if(c.handle===4||c.handle===6)assert.ok(Math.abs(b.w-100)<1e-7,`handle ${c.handle}: width changed`);
 else assert.ok(Math.abs(b.h-60)<1e-7,`handle ${c.handle}: height changed`);
}
process.stdout.write('8/8 PASS\\n');
