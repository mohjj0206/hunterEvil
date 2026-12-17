const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const SUMMON_TRAITS={dragon:["wolf","berserk","drain"],poison:["slime","wolf","poison"],frost:["wolf","armored","frost"],curse:["wraith","curse","drain"],armored:["slime","armored","berserk"],default:["wolf","slime","berserk"]};
const TRAIT_NAMES={wolf:"魔狼侍從",slime:"腐化幼體",berserk:"狂暴魔僕",drain:"吸血魔僕",poison:"毒沼魔僕",frost:"霜牙魔僕",curse:"詛咒幽影",armored:"石甲魔僕",wraith:"深淵幽影"};
function makeSummon(boss,phase,index,tick){
 const traits=SUMMON_TRAITS[boss.trait]||SUMMON_TRAITS.default;
 const trait=traits[(phase+index-2)%traits.length];
 const angle=(index/Math.max(1,phase===2?2:3))*Math.PI*2+(phase===3?.55:0);
 const radius=42+(index%2)*12;
 const hp=Math.max(24,Math.min(220,Math.round((boss.maxHp||100)*(phase===3?.12:.095))));
 const x=clamp((boss.x||500)+Math.cos(angle)*radius,18,982);
 const y=clamp((boss.y||270)+Math.sin(angle)*radius,18,542);
 return {
  id:`${boss.id}-summon-p${phase}-${index}`,type:TRAIT_NAMES[trait]||"首領召喚物",trait,
  summoned:true,bossId:boss.id,summonPhase:phase,summonExpiresAtTick:tick+(phase===3?110:92),
  hp,maxHp:hp,attack:Math.max(4,Math.round((boss.attack||10)*(phase===3?.56:.44))),
  armor:Math.max(0,Math.round((boss.armor||0)*.35)),elite:false,boss:false,
  x,y,homeX:x,homeY:y,alive:true,respawn:0,phase:1,
  nextAttackAtTick:tick+8+index*3,nextSkillAtTick:tick+32+index*4,
  attackCooldown:0,aggroTargetId:boss.aggroTargetId||null,threatByHunter:{}
 };
}
/**
 * Bosses summon reinforcements once on entering phases 2 and 3.
 * Adds have a bounded lifetime and are removed cleanly after death/expiry.
 */
export function advanceBossSummons(monsters=[],tick=0){
 const spawned=[],events=[];
 for(const boss of monsters){
  if(!boss?.boss)continue;
  if(!Number.isFinite(boss.summonPhase))boss.summonPhase=1;
  const phase=boss.hp>0&&boss.maxHp>0?(boss.hp/boss.maxHp<=.3?3:boss.hp/boss.maxHp<=.65?2:1):0;
  if(phase>boss.summonPhase){
   for(let next=boss.summonPhase+1;next<=phase;next++){
    const living=monsters.filter(m=>m.summoned&&m.bossId===boss.id&&m.alive!==false&&m.hp>0).length+spawned.filter(m=>m.bossId===boss.id).length;
    const amount=Math.min(next===2?2:3,Math.max(0,5-living));
    const wave=[];
    for(let i=0;i<amount;i++){const add=makeSummon(boss,next,i,tick);spawned.push(add);wave.push(add.id);}
    if(amount)events.push({eventType:"summon",eventId:`${boss.id}:${tick}:summon:p${next}`,bossId:boss.id,bossType:boss.type,phase:next,count:amount,summonedIds:wave,x:boss.x||0,y:boss.y||0,color:next===3?"#ff9d3d":"#c084fc",tick});
   }
   boss.summonPhase=phase;
  }
 }
 for(const monster of monsters){
  if(!monster?.summoned)continue;
  const parent=monsters.find(m=>m.id===monster.bossId);
  if((!parent||parent.hp<=0||parent.alive===false)&&monster.alive!==false&&monster.hp>0){
   monster.hp=0;monster.alive=false;monster.summonDeadAtTick=tick+6;
  }
  if(monster.alive!==false&&monster.hp>0&&tick>=monster.summonExpiresAtTick){
   monster.hp=0;monster.alive=false;monster.summonDeadAtTick=tick+8;
   events.push({eventType:"summon-expired",eventId:`${monster.id}:${tick}:expired`,monsterId:monster.id,tick});
  }
 }
 const kept=monsters.filter(m=>!m.summoned||m.alive!==false&&m.hp>0||tick<(m.summonDeadAtTick||tick));
 monsters.splice(0,monsters.length,...kept);
 return {spawned,events};
}
