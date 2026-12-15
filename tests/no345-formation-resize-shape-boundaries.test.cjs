'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../integrated-simulator.html'),'utf8');
const script=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1]).find(s=>s.trim());
function extract(name){const start=script.indexOf('function '+name+'(');assert.ok(start>=0,name);const open=script.indexOf('{',start);let depth=0,q=null,esc=false;for(let i=open;i<script.length;i++){const c=script[i];if(q){if(esc)esc=false;else if(c==='\\')esc=true;else if(c===q)q=null;continue;}if(c==='"'||c==="'"){q=c;continue;}if(c==='{')depth++;else if(c==='}'&&--depth===0)return script.slice(start,i+1);}assert.fail(name);}
const production=['formationCorners','formationPointerMove'].map(extract).join('\n');
const move=new Function('units','selected','formationDrag','point','dist','w','h','previewFormationLines',production+'\nformationPointerMove({});return formationDrag.lines;');
const scenarios=[
 {name:'small',box:{x:390,y:290,w:20,h:12},p:{x:900,y:700},handle:3},
 {name:'narrow-horizontal',box:{x:100,y:200,w:500,h:8},p:{x:780,y:580},handle:3},
 {name:'narrow-vertical',box:{x:300,y:30,w:8,h:500},p:{x:790,y:590},handle:3},
 {name:'near-top-left',box:{x:5,y:5,w:120,h:72},p:{x:-500,y:-500},handle:0},
 {name:'near-bottom-right',box:{x:675,y:500,w:120,h:72},p:{x:900,y:900},handle:3},
 {name:'almost-full',box:{x:2,y:2,w:796,h:596},p:{x:900,y:900},handle:3},
 {name:'side-top',box:{x:100,y:100,w:200,h:100},p:{x:200,y:-500},handle:4},
 {name:'side-right',box:{x:100,y:100,w:200,h:100},p:{x:900,y:150},handle:5}
];
for(const z of scenarios){
 const b=z.box,x=b.x,y=b.y,w=b.w,h=b.h,base=[{pts:[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}]}];
 const d={kind:'resize',corner:z.handle,originalLines:base,box:b,lines:base};
 const lines=move([{id:'u',side:'blue',routed:false}],'u',d,()=>z.p,(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),800,600,()=>{});
 const ps=lines.flatMap(l=>l.pts),xs=ps.map(p=>p.x),ys=ps.map(p=>p.y),nw=Math.max(...xs)-Math.min(...xs),nh=Math.max(...ys)-Math.min(...ys);
 assert.ok(ps.every(p=>p.x>=-1e-8&&p.x<=800+1e-8&&p.y>=-1e-8&&p.y<=600+1e-8),z.name+' bounds');
 if(z.handle<4)assert.ok(Math.abs(nw/nh-w/h)<1e-7,z.name+' aspect ratio');
 else if(z.handle===4||z.handle===6)assert.ok(Math.abs(nw-w)<1e-7,z.name+' width changed');
 else assert.ok(Math.abs(nh-h)<1e-7,z.name+' height changed');
}
process.stdout.write('8/8 PASS\n');
