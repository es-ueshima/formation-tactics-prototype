// No.325: support-cut AI target handoff and return regression harness.
// Run with: node tests/no325-support-cut-target.test.js
// Mirrors supportUnitFor/supportUnitForAnySection and the supportCutAI branch in update().
const assert=require('node:assert/strict');
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function supportUnitFor(target,sectionIndex,units){if(!target||target.hp[sectionIndex]<=0)return null;const center=target.sectionCenters?.[sectionIndex]||target,facing=target.sectionAngles[sectionIndex];return units.filter(u=>u.side===target.side&&u!==target&&!u.routed).map(unit=>{const dx=unit.x-center.x,dy=unit.y-center.y,distance=Math.hypot(dx,dy),direction=Math.atan2(dy,dx);return{unit,distance,behind:Math.cos(direction-facing)}}).filter(v=>v.distance<105&&v.behind<-.25).sort((a,b)=>a.distance-b.distance)[0]?.unit||null}
function supportUnitForAnySection(target,units){const found=new Map();for(let i=0;i<5;i++){const unit=supportUnitFor(target,i,units);if(unit)found.set(unit.id,unit)}return[...found.values()].sort((a,b)=>dist(a,target)-dist(b,target))[0]||null}
function supportCutPolicy(units){const a=units.find(u=>u.id==='A'&&u.side==='blue'&&!u.routed),x=units.find(u=>u.id==='X'&&u.side==='red'&&!u.routed),supporter=a?supportUnitForAnySection(a,units):null;if(x&&supporter&&dist(x,supporter)<=dist(x,a)+140&&x.strategicTargetId!==supporter.id){x.strategicTargetId=supporter.id;x.strategicTargetSection=2;return{supporter:supporter.id,target:x.strategicTargetId,changed:true}}else if(x&&!supporter&&x.baseTargetId==='A'&&x.strategicTargetId!=='A'){x.strategicTargetId='A';return{supporter:null,target:x.strategicTargetId,changed:true}}return{supporter:supporter?.id||null,target:x?.strategicTargetId,changed:false}}
const make=(id,side,x,y,angle=0)=>({id,side,x,y,angle,hp:[100,100,100,100,100],sectionAngles:Array(5).fill(angle),routed:false,strategicTargetId:'A',baseTargetId:'A',strategicTargetSection:2});
const cases=[
 ['support connection makes X target B',()=>{const A=make('A','blue',100,100),B=make('B','blue',50,100),X=make('X','red',0,0);const r=supportCutPolicy([A,B,X]);assert.equal(r.supporter,'B');assert.equal(r.target,'B')}],
 ['no support connection keeps base target A',()=>{const A=make('A','blue',100,100),B=make('B','blue',50,300),X=make('X','red',0,0);const r=supportCutPolicy([A,B,X]);assert.equal(r.supporter,null);assert.equal(r.target,'A')}],
 ['support cut returns X to A',()=>{const A=make('A','blue',100,100),B=make('B','blue',50,100),X=make('X','red',0,0);assert.equal(supportCutPolicy([A,B,X]).target,'B');B.y=300;assert.equal(supportCutPolicy([A,B,X]).target,'A')}],
 ['routed support unit is excluded and target resets',()=>{const A=make('A','blue',100,100),B=make('B','blue',50,100),X=make('X','red',0,0);B.routed=true;const r=supportCutPolicy([A,B,X]);assert.equal(r.supporter,null);assert.equal(r.target,'A')}]
];
for(const [name,fn] of cases){fn();process.stdout.write('PASS '+name+'\\n')}
process.stdout.write(cases.length+'/'+cases.length+' PASS\\n');
