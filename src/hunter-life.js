const clamp=(value,min=0,max=100)=>Math.max(min,Math.min(max,Number(value)||0));

/**
 * Advance the needs of a hunter for one simulation tick.
 * Active hunters spend more food and stamina; idle hunters recover slowly.
 * This is deliberately deterministic so online and offline simulation agree.
 */
export function advanceHunterNeeds(hunter,{active=false,combat=false,resting=false}={}){
  hunter.hunger=clamp((hunter.hunger??100)-(active?(combat?.14:.07):.012));
  if(resting){
    hunter.energy=clamp((hunter.energy??0)+.55);
    hunter.mood=clamp((hunter.mood??50)+.035);
  }else if(active){
    hunter.energy=clamp((hunter.energy??0)-.045);
  }else{
    hunter.energy=clamp((hunter.energy??0)+.075);
    if(hunter.hunger>35&&hunter.energy>35)hunter.mood=clamp((hunter.mood??50)+.012);
  }
  if(!resting&&hunter.hunger<20)hunter.mood=clamp((hunter.mood??50)-.045);
  if(!resting&&hunter.energy<18)hunter.mood=clamp((hunter.mood??50)-.055);
  if(hunter.hunger>65&&hunter.energy>65&&hunter.hp>0&&!active&&!resting){
    hunter.mood=clamp((hunter.mood??50)+.008);
  }
  return getHunterLifeStatus(hunter);
}

export function getHunterPerformanceMultiplier(hunter){
  const energy=clamp(hunter?.energy??100),hunger=clamp(hunter?.hunger??100),mood=clamp(hunter?.mood??100);
  const energyFactor=energy<12?.72:energy<25?.82:energy<40?.92:1;
  const hungerFactor=hunger<10?.72:hunger<22?.82:hunger<38?.92:1;
  const moodFactor=mood<12?.78:mood<25?.86:mood<40?.94:1;
  return Math.max(.58,Math.min(1.05,energyFactor*hungerFactor*moodFactor));
}

export function getHunterLifeStatus(hunter){
  if(!hunter||hunter.hp<=0)return "倒下";
  const factor=getHunterPerformanceMultiplier(hunter);
  if(hunter.energy<20)return "疲憊";
  if(hunter.hunger<20)return "飢餓";
  if(hunter.mood<20)return "士氣低落";
  if(factor<.95)return "狀態不佳";
  if(hunter.waitingForService)return "等待補給";
  if(hunter.action==="sleep")return "休息中";
  if(hunter.action==="eat")return "用餐中";
  if(hunter.action==="relax")return "放鬆中";
  return "狀態良好";
}
