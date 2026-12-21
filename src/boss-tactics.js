const distance=(a,b)=>Math.hypot((a.x||0)-(b.x||0),(a.y||0)-(b.y||0));
function warningClearance(ability,point){
 const dx=(point.x||0)-ability.targetX,dy=(point.y||0)-ability.targetY;
 const radius=Math.max(1,Number(ability.radius)||1),length=Math.hypot(dx,dy);
 if(ability.shape!=="cone")return length-radius;
 const angle=Math.atan2(dy,dx),delta=Math.atan2(Math.sin(angle-ability.angle),Math.cos(angle-ability.angle));
 const angularClearance=(Math.abs(delta)-(ability.halfAngle||.6))*Math.max(1,length);
 return Math.max(length-radius,angularClearance);
}
export function isHunterInsideBossWarning(hunter,ability){return !!hunter&&!!ability&&warningClearance(ability,hunter)<0;}
/** Pick a short, reachable dodge vector. Re-evaluated every simulation tick until clear. */
export function getBossEvadePoint(hunter,ability,maxDistance=42){
 if(!isHunterInsideBossWarning(hunter,ability))return null;
 const origin={x:ability.targetX,y:ability.targetY};let best=null,bestScore=-Infinity;
 const currentClearance=warningClearance(ability,hunter);
 for(let i=0;i<48;i++){
  const angle=i*Math.PI*2/48,point={x:(hunter.x||0)+Math.cos(angle)*maxDistance,y:(hunter.y||0)+Math.sin(angle)*maxDistance};
  const clearance=warningClearance(ability,point),escaped=clearance>=10,progress=clearance-currentClearance;
  const awayFromBoss=distance(point,{x:ability.originX??origin.x,y:ability.originY??origin.y});
  const score=(escaped?10000:0)+progress*5+awayFromBoss*.015-distance(hunter,point)*.001;
  if(score>bestScore){bestScore=score;best=point;}
 }
 return best;
}
export function getActiveBossThreat(hunter,monsters=[],tick=0){
 return monsters.filter(m=>m?.boss&&m.alive!==false&&m.hp>0&&m.bossAbility&&tick<=(m.bossAbility.resolveAtTick||tick))
  .filter(m=>isHunterInsideBossWarning(hunter,m.bossAbility))
  .sort((a,b)=>(a.bossAbility.resolveAtTick||0)-(b.bossAbility.resolveAtTick||0))[0]||null;
}
export function getHunterBossEvadeOrder(hunter,monsters=[],tick=0,maxDistance=42){
 const boss=getActiveBossThreat(hunter,monsters,tick);if(!boss)return null;
 const point=getBossEvadePoint(hunter,boss.bossAbility,maxDistance);
 return point?{bossId:boss.id,abilityId:boss.bossAbility.id,point,resolveAtTick:boss.bossAbility.resolveAtTick}:null;
}
