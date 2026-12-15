// No.326: support-cut AI target handoff + movement direction harness.
// Run with: node tests/no326-support-cut-movement.test.js
// Mirrors the support target conditions and enemy movement step from update().
const assert=require('node:assert/strict');
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function turnAngle(a,b,max){const d=Math.atan2(Math.sin(b-a),Math.cos(b-a));return a+Math.max(-max,Math.min(max,d))}
function support(target,units){return units.filter(u=>u.side===target.side&&u!==target&&!u.routed).map(u=>({u,d:dist(target,u),behind:Math.cos(Math.atan2(u.y-target.y,u.x-target.x)-target.angle)})).filter(v=>v.d<105&&v.behind<-.25).sort((a,b)=>a.d-b.d)[0]?.u||null}
function policy(A,X,units){const B=support(A,units);if(B&&dist(X,B)<=dist(X,A)+140&&X.strategicTargetId!==B.id)X.strategicTargetId=B.id;else if(!B&&X.baseTargetId==='A'&&X.strategicTargetId!=='A')X.strategicTargetId='A';return B}
function moveToward(X,target,dt=.1){const d=dist(X,target),desired=Math.atan2(target.y-X.y,target.x-X.x);X.angle=turnAngle(X.angle,desired,.72*dt);const step=Math.min(Math.max(0,d-24),36*dt);X.x+=Math.cos(X.angle)*step;X.y+=Math.sin(X.angle)*step;return step}
const cases=[
 ['support B is selected as X strategic target',()=>{const A={id:'A',side:'blue',x:200,y:100,angle:0,routed:false},B={id:'B',side:'blue',x:150,y:100,angle:0,routed:false},X={id:'X',side:'red',x:0,y:0,angle:0,routed:false,baseTargetId:'A',strategicTargetId:'A'};assert.equal(policy(A,X,[A,B,X]),B);assert.equal(X.strategicTargetId,'B')}],
 ['X movement step approaches support B',()=>{const X={x:0,y:0,angle:0},B={x:150,y:100};const before=dist(X,B);moveToward(X,B,.1);assert.ok(dist(X,B)<before)}],
 ['after support cut X retargets and approaches A',()=>{const A={id:'A',side:'blue',x:200,y:100,angle:0,routed:false},B={id:'B',side:'blue',x:150,y:400,angle:0,routed:false},X={id:'X',side:'red',x:0,y:0,angle:0,routed:false,baseTargetId:'A',strategicTargetId:'B'};policy(A,X,[A,B,X]);assert.equal(X.strategicTargetId,'A');const before=dist(X,A);moveToward(X,A,.1);assert.ok(dist(X,A)<before)}],
 ['routed support unit cannot retain X target',()=>{const A={id:'A',side:'blue',x:200,y:100,angle:0,routed:false},B={id:'B',side:'blue',x:150,y:100,angle:0,routed:true},X={id:'X',side:'red',x:0,y:0,angle:0,routed:false,baseTargetId:'A',strategicTargetId:'B'};policy(A,X,[A,B,X]);assert.equal(X.strategicTargetId,'A')}]
];
for(const [name,fn] of cases){fn();process.stdout.write('PASS '+name+'\\n')}
process.stdout.write(cases.length+'/'+cases.length+' PASS\\n');
