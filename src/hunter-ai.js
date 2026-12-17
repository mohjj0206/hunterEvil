export const PERSONALITY_RETREAT = {勇敢:.18,謹慎:.55,急性子:.28,樂觀:.32,膽小:.68,勤勉:.38};
export function getHunterRetreatThreshold(hunter){
  const value=hunter.personalityData?.retreat??PERSONALITY_RETREAT[hunter.personality]??.38;
  return Math.max(.15,Math.min(.72,value));
}
export function selectMonsterTarget(hunter,monsters=[]){
  const candidates=monsters.filter(m=>m.alive&&m.hp>0);
  if(!candidates.length)return null;
  const cautious=getHunterRetreatThreshold(hunter)>=.5;
  return candidates.map(m=>{
    const distance=Math.hypot((m.x||0)-(hunter.x||0),(m.y||0)-(hunter.y||0));
    const healthRatio=m.hp/Math.max(1,m.maxHp||m.hp);
    const eliteBonus=m.elite?(hunter.hp/hunter.maxHp>.72&&!cautious?-22:18):0;
    const focusBonus=hunter.target===m.id?-9:0;
    return {monster:m,score:distance*.045+healthRatio*9+eliteBonus+focusBonus};
  }).sort((a,b)=>a.score-b.score)[0].monster;
}
export function shouldReturnToTrade(hunter,state){
  if(!state?.buildings?.exchange?.level)return false;
  const weight=Object.values(hunter.bag||{}).reduce((sum,n)=>sum+(Number(n)||0),0);
  return weight>=Math.max(4,Math.floor((hunter.bagCapacity||18)*.72));
}
