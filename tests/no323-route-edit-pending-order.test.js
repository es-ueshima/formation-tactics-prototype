// No.323: routeEdit/pending reservation event-order regression harness.
// Run with: node tests/no323-route-edit-pending-order.test.js
// Mirrors the pointerup/pointercancel, commitRouteDraft guard, and cancelRouteDraft
// state transitions. It does not emulate the browser DOM or real Worker transport.
const assert=require('node:assert/strict');
function scenario(){
 let routeDraft=null,routeEdit={unit:'A',draftPoints:[{x:1,y:1}]};
 let globalMovePending={taskId:1,draft:null,wasRunning:false},globalMoveTaskId=1;
 let globalMoveSchedule={active:true,status:'scheduled'},running=false,requestCount=0,task=1;
 const units=[{id:'A',route:{globalStartAt:10},side:'blue',routed:false}];
 const buttons={commitRoute:{disabled:true},cancelRouteDraft:{disabled:true}};
 function request(draft){requestCount++;globalMovePending={taskId:++task,draft,wasRunning:running};running=false}
 function commit(){if(!routeDraft||globalMovePending)return false;request(routeDraft);return true}
 function cancel(){const resume=!!(globalMovePending&&globalMovePending.wasRunning);globalMoveTaskId++;globalMovePending=null;routeDraft=null;buttons.commitRoute.disabled=true;buttons.cancelRouteDraft.disabled=true;if(resume)running=true;if(units.some(u=>u.side==='blue'&&u.route&&!u.routed))request(null);return true}
 function pointerUp(){const m={anchor:{x:0,y:0},pivot:{x:10,y:10}};routeDraft={unit:{id:'A'},route:{...m,points:[{x:20,y:20}]}};routeEdit=null;buttons.commitRoute.disabled=false;buttons.cancelRouteDraft.disabled=false}
 function pointerCancel(){routeEdit=null}
 function completePending(){globalMovePending=null}
 return{commit,cancel,pointerUp,pointerCancel,completePending,get:()=>({routeDraft,routeEdit,globalMovePending,requestCount,buttons,globalMoveSchedule,units,globalMoveTaskId})};
}
const cases=[
 ['commit is gated while earlier no-draft Worker is pending',()=>{const s=scenario();s.pointerUp();const r=s.get();assert.ok(r.routeDraft);assert.equal(r.buttons.commitRoute.disabled,false);assert.equal(s.commit(),false);assert.equal(s.get().requestCount,0)}],
 ['draft can be committed after earlier reservation completes',()=>{const s=scenario();s.pointerUp();s.completePending();assert.equal(s.commit(),true);const r=s.get();assert.equal(r.requestCount,1);assert.ok(r.globalMovePending.draft)}],
 ['cancel clears draft and re-reserves existing route only',()=>{const s=scenario();s.pointerUp();assert.equal(s.cancel(),true);const r=s.get();assert.equal(r.routeDraft,null);assert.equal(r.globalMovePending.draft,null);assert.ok(r.globalMovePending.taskId>1)}],
 ['pointercancel before pointerup leaves no draft',()=>{const s=scenario();s.pointerCancel();const r=s.get();assert.equal(r.routeDraft,null);assert.equal(r.routeEdit,null)}]
];
for(const [name,fn] of cases){fn();process.stdout.write('PASS '+name+'\\n')}
process.stdout.write(cases.length+'/'+cases.length+' PASS\\n');
