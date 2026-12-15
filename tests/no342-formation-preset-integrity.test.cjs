'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '../integrated-simulator.html'), 'utf8');
const script = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]).find(s => s.trim());
function extract(name) {
  const start = script.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `${name} exists`);
  const open = script.indexOf('{', start);
  let depth = 0, quote = null, escaped = false;
  for (let i = open; i < script.length; i++) {
    const c = script[i];
    if (quote) { if (escaped) escaped = false; else if (c === '\\') escaped = true; else if (c === quote) quote = null; continue; }
    if (c === '"' || c === "'" || c === '`') { quote = c; continue; }
    if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return script.slice(start, i + 1);
  }
  assert.fail(`could not extract ${name}`);
}
const production = ['saveFormationPreset', 'loadFormationPreset'].map(extract).join('\n');
const makeApi = new Function('units','selected','formationPresets','localStorage','fields','rotate','previewFormationLines','say','refreshFormationPresetSelect','cloneFormationLines', `
  ${production}
  const $ = id => fields[id] || (fields[id] = { value: '' });
  return { save: saveFormationPreset, load: loadFormationPreset };
`);
const rotate = (p,a) => ({x:p.x*Math.cos(a)-p.y*Math.sin(a),y:p.x*Math.sin(a)+p.y*Math.cos(a)});
const clone = x => JSON.parse(JSON.stringify(x));
{
 const u={id:'A',side:'blue',x:300,y:250,angle:Math.PI/4,routed:false,formationLines:[{pts:[{x:280,y:240},{x:320,y:260},{x:330,y:270}]},{pts:[{x:290,y:260},{x:310,y:280}]}]};
 const storage={setItem(k,v){this.value=v}},fields={formationPresetName:{value:''},formationPresetSelect:{value:'0'}},presets=[];let preview=null;
 const api=makeApi([u],'A',presets,storage,fields,rotate,x=>preview=x,()=>{},()=>{},clone);api.save();const saved=JSON.parse(storage.value);api.load();
 const err=Math.max(...u.formationLines.flatMap((l,i)=>l.pts.map((p,j)=>Math.hypot(p.x-preview[i].pts[j].x,p.y-preview[i].pts[j].y))));
 assert.equal(saved[0].name,'陣形01');assert.ok(err<1e-8);
}
{
 const u={id:'A',side:'blue',x:600,y:400,angle:Math.PI/2,routed:false,formationLines:[]},fields={formationPresetSelect:{value:'0'}},presets=[{name:'Test',lines:[{pts:[{x:-20,y:-10},{x:20,y:10},{x:30,y:20}]}]}];let preview=null;
 const api=makeApi([u],'A',presets,{},fields,rotate,x=>preview=x,()=>{},()=>{},clone);api.load();
 const expected=presets[0].lines[0].pts.map(p=>{const q=rotate(p,u.angle);return{x:u.x+q.x,y:u.y+q.y}});
 assert.ok(Math.max(...expected.map((p,i)=>Math.hypot(p.x-preview[0].pts[i].x,p.y-preview[0].pts[i].y)))<1e-8);
}
{
 const u={id:'A',side:'blue',x:0,y:0,angle:0,routed:false,formationLines:[]},fields={formationPresetSelect:{value:'0'}},presets=[{name:'bad',lines:[{pts:[{x:0,y:0},{x:NaN,y:1}]}]}];let preview=null,msg='';
 makeApi([u],'A',presets,{},fields,rotate,x=>preview=x,x=>msg=x,()=>{},clone).load();
 assert.equal(preview,null);assert.match(msg,/不正/);
}
{
 const fields={formationPresetSelect:{value:'0'}},presets=[{name:'P',lines:[{pts:[{x:0,y:0},{x:1,y:1}]}]}];let preview=null;
 makeApi([],'A',presets,{},fields,rotate,x=>preview=x,()=>{},()=>{},clone).load();
 assert.equal(preview,null);
}
{
 const u={id:'A',side:'blue',x:10,y:10,angle:0,routed:false,formationLines:[{pts:[{x:1,y:1},{x:20,y:20}]}]},presets=[];let msg='';
 const fields={formationPresetName:{value:'bad'},formationPresetSelect:{value:''}},storage={setItem(){throw new Error('quota')}};
 makeApi([u],'A',presets,storage,fields,rotate,()=>{},x=>msg=x,()=>{},clone).save();
 assert.equal(presets.length,0);assert.match(msg,/失敗/);
}
process.stdout.write('5/5 PASS\\n');
