const distance=(a,b)=>Math.hypot((a.x||0)-(b.x||0),(a.y||0)-(b.y||0));
export function advanceMonsterPackTactics(monsters=[],tick=0){
 const groups=new Map();
 for(const monster of monsters||[]){if(!monster?.packId)continue;if(!groups.has(monster.packId))groups.set(monster.packId,[]);groups.get(monster.packId).push(monster);}
 const events=[];
 for(const [packId,members] of groups){
  const leader=members.find(m=>m.packRole==="alpha"),living=members.filter(m=>m.alive!==false&&m.hp>0);
  if(!living.length)continue;
  if(leader&&leader.alive!==false&&leader.hp>0){
   for(const member of living){member.packAttackMultiplier=member===leader?1.05:(distance(member,leader)<=155?1.14:1);member.packMorale="confident";delete member.packLeaderLostAtTick;delete member.packRageUntilTick;delete member.packRetreatUntilTick;}
   continue;
  }
  let announced=false;
  for(const member of living){
   if(!Number.isFinite(member.packLeaderLostAtTick)){member.packLeaderLostAtTick=tick;member.packRageUntilTick=tick+18;member.packRetreatUntilTick=tick+46;if(!announced){events.push({type:"leader-fallen",packId,monsterId:member.id});announced=true;}}
   if(tick<member.packRageUntilTick){member.packAttackMultiplier=1.28;member.packMorale="enraged";}
   else if(tick<member.packRetreatUntilTick){member.packAttackMultiplier=.72;member.packMorale="broken";}
   else{member.packAttackMultiplier=1;member.packMorale="scattered";}
  }
 }
 return events;
}
export function getPackCombatMultiplier(monster){return Number.isFinite(monster?.packAttackMultiplier)?monster.packAttackMultiplier:1;}
