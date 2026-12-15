// No.321: focused failure-path regression harness for requestGlobalMoveSchedule().
// Run with: node tests/no321-worker-failure-paths.test.js
// The callback/catch branches below mirror integrated-simulator.html. This is a
// branch-level harness, not a full DOM/canvas/real-Worker integration test.
const assert=require('node:assert/strict');
function make({draft={id:'draft'},forceInvalidate=false,wasRunning=true,stale=false}={}){
 let running=false,globalMovePending={taskId:7,draft,wasRunning,forceInvalidate},globalMoveTaskId=7;
 let globalMoveWorker={terminate(){terminated++}},globalMoveSchedule={active:true,status:'scheduled',routeIds:['A','B']},terminated=0,draws=0;
 const units=['A','B','C'].map(id=>({id,side:'blue',route:{globalStartAt:12},routed:false}));
 const controls={commitRoute:{disabled:true},cancelRouteDraft:{disabled:true},status:{textContent:''}};
 function $(id){return controls[id]} function say(){} function draw(){draws++} function updatePlayButtonLabel(){}
 function cancelGlobalMoveWorker(){if(globalMoveWorker){globalMoveWorker.terminate();globalMoveWorker=null}}
 const taskId=7;
 // Mirrored from worker.onerror in requestGlobalMoveSchedule().
 const onerror=()=>{const pending=globalMovePending;if(!pending||pending.taskId!==taskId||globalMoveTaskId!==taskId)return;cancelGlobalMoveWorker();globalMovePending=null;if(!pending.draft||pending.forceInvalidate){for(const u of units.filter(v=>v.side==='blue'&&v.route))u.route.globalStartAt=Infinity;globalMoveSchedule={active:false,status:'blocked',reason:'worker-error',routeIds:[]}}$('commitRoute').disabled=!pending.draft;$('cancelRouteDraft').disabled=!pending.draft;$('status').textContent='移動経路：Workerエラー';say('移動経路Workerでエラー。安全のため移動を停止または未確定のままにしました。');if(pending.wasRunning){running=true;updatePlayButtonLabel()}draw()};
 if(stale)globalMoveTaskId++;
 return {run:onerror,get:()=>({running,pending:globalMovePending,schedule:globalMoveSchedule,starts:units.map(u=>u.route.globalStartAt),commitDisabled:controls.commitRoute.disabled,cancelDisabled:controls.cancelRouteDraft.disabled,terminated,draws})};
}
function catchCase({draft={id:'draft'},forceInvalidate=false,wasRunning=true}){
 let running=false,routeDraft=draft,globalMovePending={taskId:8,draft,wasRunning,forceInvalidate},globalMoveSchedule={active:true,status:'scheduled',routeIds:['A','B']};
 const units=['A','B'].map(id=>({id,side:'blue',route:{globalStartAt:12}})),controls={commitRoute:{disabled:true},cancelRouteDraft:{disabled:true},status:{textContent:''}};
 function $(id){return controls[id]} function say(){} function updatePlayButtonLabel(){}
 // Mirrored from catch(e) in requestGlobalMoveSchedule().
 const body=(e)=>{globalMovePending=null;if(!draft||forceInvalidate){for(const u of units.filter(v=>v.side==='blue'&&v.route))u.route.globalStartAt=Infinity;globalMoveSchedule={active:false,status:'blocked',reason:'worker-unavailable',routeIds:[]}}const hasDraft=!!routeDraft;$('commitRoute').disabled=!hasDraft;$('cancelRouteDraft').disabled=!hasDraft;$('status').textContent='移動経路：Worker利用不可';say('移動経路Workerを起動できません。');if(wasRunning){running=true;updatePlayButtonLabel()}return false};
 body(Error('Worker constructor blocked'));
 return {running,pending:globalMovePending,schedule:globalMoveSchedule,starts:units.map(u=>u.route.globalStartAt),commitDisabled:controls.commitRoute.disabled,cancelDisabled:controls.cancelRouteDraft.disabled};
}
const cases=[
 ['draft worker error preserves existing reservation',()=>{const s=make();s.run();const r=s.get();assert.equal(r.pending,null);assert.equal(r.schedule.active,true);assert.deepEqual(r.starts,[12,12,12]);assert.equal(r.running,true);assert.equal(r.commitDisabled,false);assert.equal(r.cancelDisabled,false)}],
 ['no-draft worker error blocks unsafe schedule',()=>{const s=make({draft:null});s.run();const r=s.get();assert.equal(r.pending,null);assert.equal(r.schedule.reason,'worker-error');assert.deepEqual(r.starts,[Infinity,Infinity,Infinity]);assert.equal(r.running,true);assert.equal(r.commitDisabled,true)}],
 ['forceInvalidate worker error stops routes',()=>{const s=make({forceInvalidate:true});s.run();const r=s.get();assert.equal(r.schedule.active,false);assert.deepEqual(r.starts,[Infinity,Infinity,Infinity]);assert.equal(r.running,true)}],
 ['stale worker error ignored',()=>{const s=make({stale:true});s.run();const r=s.get();assert.notEqual(r.pending,null);assert.equal(r.schedule.active,true);assert.deepEqual(r.starts,[12,12,12]);assert.equal(r.terminated,0);assert.equal(r.draws,0)}],
 ['Worker constructor failure with draft preserves old schedule',()=>{const r=catchCase({draft:{id:'draft'},forceInvalidate:false,wasRunning:true});assert.equal(r.pending,null);assert.equal(r.schedule.active,true);assert.deepEqual(r.starts,[12,12]);assert.equal(r.running,true);assert.equal(r.commitDisabled,false);assert.equal(r.cancelDisabled,false)}],
 ['Worker constructor failure without draft blocks schedule',()=>{const r=catchCase({draft:null,forceInvalidate:false,wasRunning:true});assert.equal(r.schedule.reason,'worker-unavailable');assert.deepEqual(r.starts,[Infinity,Infinity]);assert.equal(r.running,true);assert.equal(r.commitDisabled,true)}],
 ['Worker constructor failure with forceInvalidate stops routes',()=>{const r=catchCase({draft:{id:'draft'},forceInvalidate:true,wasRunning:true});assert.equal(r.schedule.active,false);assert.deepEqual(r.starts,[Infinity,Infinity]);assert.equal(r.running,true)}]
];
for(const [name,fn] of cases){fn();process.stdout.write('PASS '+name+'\n')}
process.stdout.write(cases.length+'/'+cases.length+' PASS\n');
