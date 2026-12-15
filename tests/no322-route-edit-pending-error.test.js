// No.322: routeEdit can finish while a speed-change Worker request is pending.
// Run with: node tests/no322-route-edit-pending-error.test.js
// Branch-level harness mirrors the pointerup, worker.onerror and Worker-constructor
// catch behavior from integrated-simulator.html; not a full DOM/Worker E2E.
const assert=require('node:assert/strict');
function setup(){
 let routeDraft=null,globalMovePending={taskId:3,draft:null,wasRunning:false,forceInvalidate:false};
 let globalMoveSchedule={active:true,status:'scheduled',routeIds:['A']},running=false;
 const controls={commitRoute:{disabled:true},cancelRouteDraft:{disabled:true},status:{textContent:''}};
 const units=[{id:'A',side:'blue',route:{globalStartAt:10},routed:false}];
 function $(id){return controls[id]} function say(){} function draw(){} function updatePlayButtonLabel(){} function cancelGlobalMoveWorker(){}
 const taskId=3,globalMoveTaskId=3,globalMoveWorker={terminate(){}};
 return {
  controls,units,
  finishEdit(){routeDraft={unit:{id:'A'},route:{points:[{x:20,y:20}]}};controls.commitRoute.disabled=false;controls.cancelRouteDraft.disabled=false},
  error(){const pending=globalMovePending;if(!pending||pending.taskId!==taskId||globalMoveTaskId!==taskId)return;cancelGlobalMoveWorker();globalMovePending=null;if(!pending.draft||pending.forceInvalidate){for(const u of units.filter(v=>v.side==='blue'&&v.route))u.route.globalStartAt=Infinity;globalMoveSchedule={active:false,status:'blocked',reason:'worker-error',routeIds:[]}}const hasDraft=!!routeDraft;$('commitRoute').disabled=!hasDraft;$('cancelRouteDraft').disabled=!hasDraft;$('status').textContent='移動経路：Workerエラー';say('移動経路Workerでエラー。安全のため移動を停止または未確定のままにしました。');if(pending.wasRunning){running=true;updatePlayButtonLabel()}draw();return{routeDraft,globalMoveSchedule,running,starts:units.map(u=>u.route.globalStartAt),commitDisabled:controls.commitRoute.disabled,cancelDisabled:controls.cancelRouteDraft.disabled,canCommit:!!routeDraft&&!globalMovePending}},
  constructorFailure(){const draft=null,forceInvalidate=false,wasRunning=false;const body=(e)=>{globalMovePending=null;if(!draft||forceInvalidate){for(const u of units.filter(v=>v.side==='blue'&&v.route))u.route.globalStartAt=Infinity;globalMoveSchedule={active:false,status:'blocked',reason:'worker-unavailable',routeIds:[]}}const hasDraft=!!routeDraft;$('commitRoute').disabled=!hasDraft;$('cancelRouteDraft').disabled=!hasDraft;$('status').textContent='移動経路：Worker利用不可';say('移動経路Workerを起動できません。');if(wasRunning){running=true;updatePlayButtonLabel()}return false};body(Error('Worker constructor blocked'));return{routeDraft,globalMoveSchedule,starts:units.map(u=>u.route.globalStartAt),commitDisabled:controls.commitRoute.disabled,cancelDisabled:controls.cancelRouteDraft.disabled,canCommit:!!routeDraft&&!globalMovePending}}
 };
}
const cases=[
 ['pointerup during no-draft pending + worker.onerror retains draft controls',()=>{const s=setup();s.finishEdit();const r=s.error();assert.equal(r.commitDisabled,false);assert.equal(r.cancelDisabled,false);assert.equal(r.canCommit,true);assert.equal(r.globalMoveSchedule.status,'blocked');assert.deepEqual(r.starts,[Infinity])}],
 ['pointerup during no-draft pending + constructor failure retains draft controls',()=>{const s=setup();s.finishEdit();const r=s.constructorFailure();assert.equal(r.commitDisabled,false);assert.equal(r.cancelDisabled,false);assert.equal(r.canCommit,true);assert.equal(r.globalMoveSchedule.reason,'worker-unavailable')}],
 ['no draft keeps both controls disabled after worker error',()=>{const s=setup();const r=s.error();assert.equal(r.commitDisabled,true);assert.equal(r.cancelDisabled,true);assert.equal(r.canCommit,false)}],
 ['draft remains commit-eligible after pending request clears',()=>{const s=setup();s.finishEdit();const r=s.error();assert.equal(r.canCommit,true);assert.equal(r.routeDraft.unit.id,'A')}]
];
for(const [name,fn] of cases){fn();process.stdout.write('PASS '+name+'\\n')}
process.stdout.write(cases.length+'/'+cases.length+' PASS\\n');
