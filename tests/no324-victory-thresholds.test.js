// No.324: deterministic unit/army rout and timeout-score regression checks.
// Run with: node tests/no324-victory-thresholds.test.js
// Mirrors the victory functions from integrated-simulator.html; no DOM/AI/Worker.
const assert=require('node:assert/strict');
function make(id,side='blue',deadSections=[]){
 const formationSlots=[];
 for(let section=0;section<5;section++)for(let row=0;row<3;row++)formationSlots.push({id:`${id}:${section}:${row}`,section,row,alive:!deadSections.includes(section),hp:deadSections.includes(section)?0:100/3});
 return{id,side,hp:Array.from({length:5},(_,i)=>deadSections.includes(i)?0:100),formationSlots,initialSoldierCount:15,routed:false,routReason:null,breakthroughRisk:0};
}
let units=[],blueCollapseTimer=0,redCollapseTimer=0;
function soldierSlots(u){return u.formationSlots.filter(s=>u.hp[s.section]>0&&s.alive!==false&&(s.hp===undefined||s.hp>0))}
function armyCollapseStats(side){const own=units.filter(u=>u.side===side),total=own.reduce((n,u)=>n+(Number(u.initialSoldierCount)||u.formationSlots?.length||0),0),survivors=Math.min(total,own.reduce((n,u)=>n+(u.routed?0:soldierSlots(u).length),0)),collapsedUnits=own.filter(u=>u.hp.filter(v=>v<=0).length>=3).length,routedUnits=own.filter(u=>u.routed).length;return{total,survivors,ratio:total?survivors/total:0,collapsedUnits,routedUnits}}
function updateUnitRoutStates(){for(const u of units)if(!u.routed&&u.hp.filter(v=>v<=0).length>=4){u.routed=true;u.routReason='前線崩壊'}}
function updateArmyCollapse(dt){const blue=armyCollapseStats('blue'),red=armyCollapseStats('red');blueCollapseTimer=blue.ratio<=.35&&blue.collapsedUnits>=2?blueCollapseTimer+dt:0;redCollapseTimer=red.ratio<=.35&&red.collapsedUnits>=2?redCollapseTimer+dt:0}
function armyRouted(side){const stats=armyCollapseStats(side),timer=side==='blue'?blueCollapseTimer:redCollapseTimer;return stats.routedUnits>=2||timer>=12}
function armyRoutReason(side){const stats=armyCollapseStats(side),timer=side==='blue'?blueCollapseTimer:redCollapseTimer;return stats.routedUnits>=2?'2/3部隊が敗走':timer>=12?'残存兵力35%以下と2部隊以上の前線崩壊が12秒継続':''}
function battleScore(side){const own=units.filter(u=>u.side===side);if(!own.length)return 0;const stats=armyCollapseStats(side),maxHp=own.length*500,hp=own.reduce((n,u)=>n+(u.routed?0:u.hp.reduce((a,b)=>a+b,0)),0),gaps=own.reduce((n,u)=>n+u.hp.filter(v=>v<=0).length,0),risk=own.reduce((n,u)=>n+(u.breakthroughRisk||0),0)/(own.length*100);return stats.ratio*60+(hp/maxHp)*30+(1-gaps/(own.length*5))*10-risk*10}
function timeoutWinner(){const diff=battleScore('blue')-battleScore('red');return diff>5?'blue':diff< -5?'red':'draw'}
const cases=[];function check(name,fn){fn();cases.push(name)}
check('3/5区画喪失は部隊敗走にしない',()=>{const u=make('A','blue',[0,1,2]);units=[u];updateUnitRoutStates();assert.equal(u.routed,false)});
check('4/5区画喪失で前線崩壊敗走',()=>{const u=make('A','blue',[0,1,2,3]);units=[u];updateUnitRoutStates();assert.equal(u.routed,true);assert.equal(u.routReason,'前線崩壊')});
check('2部隊敗走で軍全体敗北',()=>{units=[make('A'),make('B'),make('C')];units[0].routed=true;units[1].routed=true;blueCollapseTimer=0;assert.equal(armyRouted('blue'),true);assert.equal(armyRoutReason('blue'),'2/3部隊が敗走')});
check('2部隊以上の崩壊かつ残存35%以下でタイマー開始',()=>{units=[make('A','blue',[0,1,2]),make('B','blue',[0,1,2]),make('C','blue',[0,1,2,3,4])];updateUnitRoutStates();blueCollapseTimer=0;updateArmyCollapse(1);assert.ok(armyCollapseStats('blue').collapsedUnits>=2);assert.ok(armyCollapseStats('blue').ratio<=.35);assert.equal(blueCollapseTimer,1);assert.equal(armyCollapseStats('blue').routedUnits,1)});
check('12秒継続で軍全体敗北',()=>{updateArmyCollapse(11);assert.equal(blueCollapseTimer,12);assert.equal(armyRouted('blue'),true);assert.equal(armyRoutReason('blue'),'残存兵力35%以下と2部隊以上の前線崩壊が12秒継続')});
check('崩壊条件が解消するとタイマーをリセット',()=>{units=[make('A'),make('B'),make('C')];blueCollapseTimer=5;updateArmyCollapse(1);assert.equal(blueCollapseTimer,0);assert.equal(armyRouted('blue'),false)});
check('時間切れスコア差±5以内は引き分け',()=>{units=[make('A','blue'),make('B','red')];assert.equal(battleScore('blue'),battleScore('red'));assert.equal(timeoutWinner(),'draw')});
check('時間切れスコア差が5超なら優勢側が勝利',()=>{units=[make('A','blue'),make('X','red',[0,1,2,3])];assert.ok(battleScore('blue')-battleScore('red')>5);assert.equal(timeoutWinner(),'blue')});
process.stdout.write(cases.map(x=>'PASS '+x+'\\n').join(''));process.stdout.write(cases.length+'/'+cases.length+' PASS\\n');
