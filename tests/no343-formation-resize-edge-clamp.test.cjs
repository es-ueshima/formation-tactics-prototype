'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../integrated-simulator.html'),'utf8');
const script=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1]).find(s=>s.trim());
function extract(name){const start=script.indexOf(`function ${name}(`);assert.ok(start>=0,name);const open=script.indexOf('{',start);let d=0,q=null,e=false;for(let i=open;i<script.length;i++){const c=script[i];if(q){if(e)e=false;else if(c==='\\')e=true;else if(c===q)q=null;continue;}if(c==='"'||c==="'"||c==='`'){q=c;continue;}if(c==='{')d++;else if(c==='}'&&--d===0)return script.slice(start,i+1);}assert.fail(name);}
const production=['formationBounds','formationCorners','scaleFormationLines','formationPointerMove'].map(extract).join('\n');
const run=new Function('units','selected','formationDrag','point','dist','w','h','previewFormationLines',`${production}
 const wheel=scaleFormationLines(formationDrag.originalLines,formationDrag.factor||2);
 formationPointerMove({x:formationDrag.pointer.x,y:formationDrag.pointer.y});
 return {wheel,resize:formationDrag.lines};
`);
const bounds=lines=>{const ps=lines.flatMap(l=>l.pts);return{x:Math.min(...ps.map(p=>p.x)),y:Math.min(...ps.map(p=>p.y)),w:Math.max(...ps.map(p=>p.x))-Math.min(...ps.map(p=>p.x)),h:Math.max(...ps.map(p=>p.y))-Math.min(...ps.map(p=>p.y))};};
const near=(a,b)=>Math.abs(a-b)<1e-7;
const base=[{pts:[{x:10,y:10},{x:100,y:10},{x:100,y:100},{x:10,y:100},{x:10,y:10}]}];
{
 const d={kind:'resize',corner:3,originalLines:base,box:{x:10,y:10,w:90,h:90},pointer:{x:300,y:300}};
 const o=run([{id:'A',side:'blue',routed:false}],'A',d,()=>d.pointer,(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),800,600,()=>{});
 const b=bounds(o.wheel);assert.ok(near(b.x,0)&&near(b.y,0)&&near(b.w,b.h)&&near(b.x+b.w/2,55)&&near(b.y+b.h/2,55));
}
{
 const center=[{pts:[{x:300,y:200},{x:400,y:200},{x:400,y:300},{x:300,y:300}]}];
 const d={kind:'resize',corner:3,originalLines:center,box:{x:300,y:200,w:100,h:100},pointer:{x:450,y:350},factor:1.5};
 const o=run([{id:'A',side:'blue',routed:false}],'A',d,()=>d.pointer,(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),800,600,()=>{});
 const b=bounds(o.wheel);assert.ok(near(b.w,150)&&near(b.h,150)&&near(b.x+b.w/2,350)&&near(b.y+b.h/2,250));
}
{
 const d={kind:'resize',corner:3,originalLines:base,box:{x:10,y:10,w:90,h:90},pointer:{x:300,y:300}};
 const o=run([{id:'A',side:'blue',routed:false}],'A',d,()=>d.pointer,(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),800,600,()=>{});
 const b=bounds(o.resize);assert.ok(near(b.x,0)&&near(b.y,0)&&near(b.w,b.h)&&near(b.x+b.w/2,55)&&near(b.y+b.h/2,55));
}
{
 const rect=[{pts:[{x:100,y:100},{x:200,y:100},{x:200,y:160},{x:100,y:160}]}];
 const d={kind:'resize',corner:5,originalLines:rect,box:{x:100,y:100,w:100,h:60},pointer:{x:500,y:130}};
 const o=run([{id:'A',side:'blue',routed:false}],'A',d,()=>d.pointer,(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),800,600,()=>{});
 const b=bounds(o.resize);assert.ok(near(b.h,60)&&near(b.y,100)&&near(b.w,300));
}
process.stdout.write('4/4 PASS\\n');
