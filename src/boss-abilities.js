const ABILITIES={
 dragon:{id:"dragon_breath",name:"古龍・焚天龍息",shape:"cone",radius:190,halfAngle:.62,multiplier:1.55,status:"bleedTicks",duration:4,color:"#fb783c",windup:10,cadence:42},
 frost:{id:"frost_nova",name:"霜王・極寒新星",shape:"circle",radius:112,multiplier:1.22,status:"slowTicks",duration:6,color:"#7dd3fc",windup:12,cadence:48},
 poison:{id:"plague_bloom",name:"瘴母・腐蝕毒域",shape:"circle",radius:122,multiplier:1.08,status:"poisonTicks",duration:7,color:"#a3e635",windup:11,cadence:45},
 curse:{id:"soul_ruin",name:"巫妖・靈魂崩解",shape:"circle",radius:102,multiplier:1.18,status:"curseTicks",duration:7,color:"#c084fc",windup:13,cadence:50},
 default:{id:"abyss_slam",name:"深淵・崩界震擊",shape:"circle",radius:116,multiplier:1.3,status:"slowTicks",duration:3,color:"#f472b6",windup:9,cadence:44}
};
const distance=(a,b)=>Math.hypot((a.x||0)-(b.x||0),(a.y||0)-(b.y||0));
function insideWarning(ability,hunter){
 const dx=(hunter.x||0)-ability.targetX,dy=(hunter.y||0)-ability.targetY;
 if(ability.shape!=="cone")return Math.hypot(dx,dy)<=ability.radius;
 const length=Math.hypot(dx,dy);if(length>ability.radius)return false;
 const angle=Math.atan2(dy,dx),delta=Math.atan2(Math.sin(angle-ability.angle),Math.cos(angle-ability.angle));
 return Math.abs(delta)<=ability.halfAngle;
}
/** Boss signature attacks have a readable wind-up and resolve against live positions. */
export function advanceBossAbilities(monsters=[],hunters=[],tick=0){
 const events=[];
 for(const boss of monsters){
  if(!boss?.boss||boss.alive===false||boss.hp<=0)continue;
  const living=hunters.filter(h=>h&&h.hp>0);if(!living.length)continue;
  const ratio=boss.hp/Math.max(1,boss.maxHp||boss.hp),phase=ratio<=.3?3:ratio<=.65?2:1;
  if(!boss.bossAbility){
   if(!Number.isFinite(boss.nextBossAbilityAtTick))boss.nextBossAbilityAtTick=tick+18;
   if(tick<boss.nextBossAbilityAtTick)continue;
   const profile=ABILITIES[boss.trait]||ABILITIES.default;
   const target=living.slice().sort((a,b)=>distance(boss,a)-distance(boss,b))[0];
   const windup=Math.max(5,profile.windup-(phase-1)*2);
   const ability={...profile,bossId:boss.id,bossType:boss.type,phase,targetX:target.x||0,targetY:target.y||0,originX:boss.x||0,originY:boss.y||0,angle:Math.atan2((target.y||0)-(boss.y||0),(target.x||0)-(boss.x||0)),castAtTick:tick,resolveAtTick:tick+windup};
   boss.bossAbility=ability;
   events.push({eventType:"boss-telegraph",eventId:`${boss.id}:${tick}:${profile.id}:warning`,...ability,tick});
   continue;
  }
  const ability=boss.bossAbility;if(tick<ability.resolveAtTick)continue;
  const results=[];
  for(const hunter of living){
   if(!insideWarning(ability,hunter))continue;
   const guard=hunter.classId==="paladin"?.72:hunter.classId==="darkknight"?.86:1;
   const shield=(hunter.shieldTicks||0)>0?.48:1;if(hunter.shieldTicks>0)hunter.shieldTicks--;
   const phaseMultiplier=ability.phase===3?1.42:ability.phase===2?1.2:1;
   const damage=Math.max(1,Math.round((boss.attack||10)*ability.multiplier*phaseMultiplier*guard*shield-(hunter.defense||0)*.12));
   hunter.hp=Math.max(1,hunter.hp-damage);
   if(ability.status)hunter[ability.status]=Math.max(hunter[ability.status]||0,ability.duration+(ability.phase===3?2:0));
   hunter.mood=Math.max(0,(hunter.mood??50)-2.2);
   results.push({hunterId:hunter.id,damage,status:ability.status});
  }
  events.push({eventType:"boss-impact",eventId:`${boss.id}:${tick}:${ability.id}:impact`,bossId:boss.id,bossType:boss.type,id:ability.id,name:ability.name,shape:ability.shape,radius:ability.radius,color:ability.color,targetX:ability.targetX,targetY:ability.targetY,originX:ability.originX,originY:ability.originY,results,totalDamage:results.reduce((sum,r)=>sum+r.damage,0),tick});
  boss.lastBossAbilityId=ability.id;boss.bossAbility=null;
  boss.nextBossAbilityAtTick=tick+Math.max(18,Math.floor((ABILITIES[boss.trait]||ABILITIES.default).cadence-(phase-1)*7));
 }
 return events;
}
