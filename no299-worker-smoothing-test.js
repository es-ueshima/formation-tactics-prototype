const fs = require("node:fs");
const vm = require("node:vm");

const workerSource = fs.readFileSync("integrated-global-movement-worker.js", "utf8");
const scenario = JSON.parse(fs.readFileSync("docs/verification/scenarios/no299-current-main-player-order-baseline.json", "utf8"));
const profile = {
  infantry: { move: 0.9, turn: 0.9 },
  shield: { move: 0.792, turn: 0.765 },
  spear: { move: 0.81, turn: 0.792 },
};
const base = [{x:148,y:330},{x:350,y:380},{x:480,y:390},{x:600,y:320}];

function rotate(p, a) {
  return { x:p.x*Math.cos(a)-p.y*Math.sin(a), y:p.x*Math.sin(a)+p.y*Math.cos(a) };
}
function samplePolyline(points, count) {
  const lengths = points.slice(1).map((p,i)=>Math.hypot(p.x-points[i].x,p.y-points[i].y));
  const total = lengths.reduce((a,b)=>a+b,0), out=[];
  for(let k=0;k<count;k++) {
    let remaining=total*k/(count-1);
    for(let i=0;i<lengths.length;i++) {
      if(remaining<=lengths[i]||i===lengths.length-1) {
        const t=Math.max(0,Math.min(1,remaining/lengths[i]));
        out.push({x:points[i].x+(points[i+1].x-points[i].x)*t,y:points[i].y+(points[i+1].y-points[i].y)*t});
        break;
      }
      remaining-=lengths[i];
    }
  }
  return out;
}
function pointSegmentDistance(p,a,b) {
  const dx=b.x-a.x,dy=b.y-a.y;
  const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));
  return Math.hypot(p.x-a.x-dx*t,p.y-a.y-dy*t);
}
function rdp(points,epsilon) {
  if(points.length<=2)return points.slice();
  const distances=points.slice(1,-1).map(p=>pointSegmentDistance(p,points[0],points.at(-1)));
  const max=Math.max(...distances),index=distances.indexOf(max);
  if(max<=epsilon)return [points[0],points.at(-1)];
  const split=index+1;
  return [...rdp(points.slice(0,split+1),epsilon).slice(0,-1),...rdp(points.slice(split),epsilon)];
}
function smoothCornerPreserving(points,threshold=40) {
  return [points[0],...points.slice(1,-1).map((p,i)=>{
    const index=i+1;
    if(index>=2&&index<points.length-2) {
      const a=points[index-2],b=points[index],c=points[index+2];
      const v1={x:b.x-a.x,y:b.y-a.y},v2={x:c.x-b.x,y:c.y-b.y};
      const angle=Math.abs(Math.atan2(v1.x*v2.y-v1.y*v2.x,v1.x*v2.x+v1.y*v2.y))*180/Math.PI;
      if(angle>=threshold)return p;
    }
    return {x:(points[index-1].x+2*p.x+points[index+1].x)/4,y:(points[index-1].y+2*p.y+points[index+1].y)/4};
  }),points.at(-1)];
}
function runWorker(points) {
  const units=scenario.units.filter(u=>u.side==="blue").map(u=>{
    const route={...u.route,points:u.id==="C"?points:u.id==="B"?u.route.points.map((p,i)=>i===u.route.points.length-1?{...p,y:p.y+10}:p):u.route.points};
    const last=route.points.at(-1),prev=route.points.length>1?route.points.at(-2):route.pivot;
    route.finalAngle=Math.atan2(last.y-prev.y,last.x-prev.x)-Math.atan2(route.anchor.y,route.anchor.x);
    const localSlots=u.formationSlots.filter(s=>u.hp[s.section]>0&&s.alive!==false).map(s=>{
      const p=rotate({x:s.x-u.x,y:s.y-u.y},-u.angle);
      return {id:s.id,x:p.x,y:p.y};
    });
    return {id:u.id,x:u.x,y:u.y,angle:u.angle,localSlots,route,moveSpeed:72,turnSpeed:1.25,moveMod:profile[u.troopType].move,turnMod:profile[u.troopType].turn};
  });
  const worker={result:null,postMessage(result){this.result=result}};
  vm.runInNewContext(workerSource,{self:worker});
  worker.onmessage({data:{taskId:1,units,order:[0,1,2],clearance:6,maxDelay:20,delayStep:0.5}});
  return worker.result;
}
function summarize(noiseName,ampX,ampY,methods,samples) {
  const result={};
  for(const name of Object.keys(methods))result[name]={ok:0,fail:0,points:[],minGaps:[]};
  for(let seed=0;seed<samples;seed++) {
    const noisy=samplePolyline(base,41).map((p,i)=>({
      x:p.x+ampX*Math.sin(i*(0.73+seed*0.013)+seed*0.21),
      y:p.y+ampY*Math.sin(i*(1.07+seed*0.009)+seed*0.37),
    }));
    for(const [name,transform] of Object.entries(methods)) {
      const points=transform(noisy),plan=runWorker(points),row=result[name];
      row.points.push(points.length);
      if(plan.ok){row.ok++;row.minGaps.push(plan.minGap)}else row.fail++;
    }
  }
  for(const row of Object.values(result)) {
    row.averagePointCount=+(row.points.reduce((a,b)=>a+b,0)/row.points.length).toFixed(1);
    row.minGapRange=row.minGaps.length?[+Math.min(...row.minGaps).toFixed(3),+Math.max(...row.minGaps).toFixed(3)]:null;
    delete row.points;delete row.minGaps;
  }
  return {[noiseName]:result};
}
const methods={
  raw:p=>p,
  rdp25:p=>rdp(p,2.5),
  rdp4:p=>rdp(p,4),
  smoothRdp25:p=>rdp(smoothCornerPreserving(p,40),2.5),
};
const output={
  worker:"integrated-global-movement-worker.js",
  workerClearance:6,
  bRouteEndpointOffsetY:10,
  samplesPerNoise:10,
  results:{
    ...summarize("mild",0.6,1.2,methods,10),
    ...summarize("strong",1.8,3.2,methods,10),
  },
};
console.log(JSON.stringify(output,null,2));
