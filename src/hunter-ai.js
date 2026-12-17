export const PERSONALITY_RETREAT = {勇敢:.18,謹慎:.55,急性子:.28,樂觀:.32,膽小:.68,勤勉:.38};
export function getHunterRetreatThreshold(hunter){
  const value=hunter.personalityData?.retreat??PERSONALITY_RETREAT[hunter.personality]??.38;
  const reincarnationBonus=Math.min(.08,(hunter.reincarnations||0)*.012);
  return Math.max(.15,Math.min(.78,value-reincarnationBonus));
}
export function getHunterBagWeight(hunter){
  return Object.values(hunter?.bag||{}).reduce((sum,n)=>sum+Math.max(0,Number(n)||0),0);
}
export function selectMonsterTarget(hunter,monsters=[],allies=[]){
  const candidates=monsters.filter(m=>m.alive&&m.hp>0);
  if(!candidates.length)return null;
  const cautious=getHunterRetreatThreshold(hunter)>=.5;
  const classPreference={berserker:["wolf","berserk"],ranger:["frost","dragon"],paladin:["armored","curse"],wizard:["armored","poison"],darkknight:["drain","berserk"]}[hunter.classId]||[];
  return candidates.map(m=>{
    const distance=Math.hypot((m.x||0)-(hunter.x||0),(m.y||0)-(hunter.y||0));
    const healthRatio=m.hp/Math.max(1,m.maxHp||m.hp);
    const eliteBonus=m.elite?(hunter.hp/hunter.maxHp>.72&&!cautious?-22:18):0;
    const summonPriority=m.summoned?-20:0;
    const bossPenalty=m.boss&&hunter.hp/hunter.maxHp<.7?24:0;
    const classBonus=classPreference.includes(m.trait)?-13:0;
    const woundedBonus=healthRatio<.3?-7:0;
    const focusBonus=hunter.target===m.id?-9:0;
    const partyFocus=(allies||[]).filter(a=>a.id!==hunter.id&&a.hp>0&&a.target===m.id).length;
    const coordinationBonus=Math.min(18,partyFocus*6);
    return {monster:m,score:distance*.045+healthRatio*9+eliteBonus+bossPenalty+classBonus+woundedBonus+focusBonus-coordinationBonus+summonPriority};
  }).sort((a,b)=>a.score-b.score)[0].monster;
}
export function shouldReturnToTrade(hunter,state){
  if(!state?.buildings?.exchange?.level)return false;
  const weight=getHunterBagWeight(hunter);
  return weight>=Math.max(4,Math.floor((hunter.bagCapacity||18)*.72));
}
export function getHunterCombatReadiness(hunter,monster){
  const ratio=hunter.hp/Math.max(1,hunter.maxHp);
  if(ratio<getHunterRetreatThreshold(hunter))return "retreat";
  if(monster?.boss&&ratio<.7)return "avoid-boss";
  if((hunter.energy||0)<12)return "fatigued";
  return "ready";
}

/** Class combat spacing in world units: melee roles close in, ranged roles kite. */
export function getHunterAttackRange(hunter){
  return ({berserker:34,paladin:38,darkknight:44,ranger:92,wizard:82})[hunter?.classId]||40;
}
export function getHunterEngagementPoint(hunter,monster,allies=[]){
  const range=getHunterAttackRange(hunter),dx=(hunter.x||0)-(monster.x||0),dy=(hunter.y||0)-(monster.y||0);
  const length=Math.hypot(dx,dy)||1,ux=dx/length,uy=dy/length;
  const side=hunter.classId==="ranger"||hunter.classId==="wizard"?1:-1;
  const peers=(allies||[]).filter(a=>a.id!==hunter.id&&a.hp>0&&a.target===monster.id);
  const slot=peers.length;
  const lateral=(hunter.classId==="paladin"?-1:side)*(slot%2===0?1:-1)*(hunter.classId==="paladin"?10:18);
  const depth=hunter.classId==="paladin"?range*.82:range*.72;
  return {x:monster.x+ux*depth-uy*lateral,y:monster.y+uy*depth+ux*lateral};
}
