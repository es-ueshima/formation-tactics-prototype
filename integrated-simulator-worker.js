self.onmessage=function(event){
 const {task,requestId,revision,snapshot}=event.data||{};
 if(task!=='validate-snapshot'){self.postMessage({requestId,revision,ok:false,reason:'unknown-task'});return}
 try{
  if(!snapshot||snapshot.schemaVersion!==1||!Array.isArray(snapshot.units)||snapshot.units.length!==6)throw new Error('invalid-snapshot');
  let slotCount=0,sectionCount=0,lineCount=0,pointCount=0;
  const ids=new Set();
  for(const u of snapshot.units){
   if(!u.id||!Array.isArray(u.hp)||u.hp.length!==5||u.hp.some(v=>!Number.isFinite(v)||v<0)||!Array.isArray(u.sectionAngles)||u.sectionAngles.length!==5||!Array.isArray(u.formationSlots))throw new Error('invalid-unit:'+u.id);
   if(!Array.isArray(u.sections)||u.sections.length!==5)throw new Error('invalid-sections:'+u.id);
   sectionCount+=u.sections.length;
   if(!Array.isArray(u.formationLines)||!u.formationLines.length)throw new Error('invalid-lines:'+u.id);
   for(const line of u.formationLines){if(!Array.isArray(line.pts)||line.pts.length<2)throw new Error('invalid-line-points:'+u.id);lineCount++;for(const p of line.pts){if(!Number.isFinite(p.x)||!Number.isFinite(p.y))throw new Error('invalid-line-coordinate:'+u.id);pointCount++}}
   const sums=[0,0,0,0,0],slotHpFlags=u.formationSlots.map(s=>s.hp!==undefined||s.maxHp!==undefined),hasAny=slotHpFlags.some(Boolean),hasAll=slotHpFlags.every(Boolean);
   if(hasAny&&u.formationSlots.some(s=>s.hp===undefined||s.maxHp===undefined||s.alive===undefined))throw new Error('partial-slot-hp:'+u.id);
   for(const s of u.formationSlots){
    if(!s.id||ids.has(s.id)||!Number.isFinite(s.x)||!Number.isFinite(s.y)||!Number.isInteger(s.section)||s.section<0||s.section>4||!Number.isInteger(s.row))throw new Error('invalid-slot:'+s.id);
    ids.add(s.id);slotCount++;
    if(hasAll){
     if(!Number.isFinite(s.hp)||!Number.isFinite(s.maxHp)||s.maxHp<=0||s.hp<0||s.hp>s.maxHp+1e-7||s.alive!==(s.hp>0))throw new Error('invalid-slot-hp:'+s.id);
     sums[s.section]+=s.hp;
    }
   }
   if(hasAll)for(let i=0;i<5;i++)if(Math.abs(sums[i]-u.hp[i])>1e-6)throw new Error('section-slot-hp-mismatch:'+u.id+':'+i);
  }
  if(sectionCount!==30)throw new Error('section-count');
  self.postMessage({requestId,revision,ok:true,slotCount,sectionCount,lineCount,pointCount,unitCount:snapshot.units.length,seed:snapshot.seed});
 }catch(error){self.postMessage({requestId,revision,ok:false,reason:String(error&&error.message||error)})}
};