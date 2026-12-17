export const MONSTER_SKILLS = {
  berserk:{id:"charge",name:"狂暴衝鋒",range:210,radius:42,multiplier:1.55,status:"bleedTicks",duration:3,cooldown:48,color:"#fb654f"},
  wolf:{id:"pounce",name:"撲殺",range:190,radius:34,multiplier:1.35,status:"bleedTicks",duration:2,cooldown:44,color:"#ffb46a"},
  slime:{id:"acid",name:"腐蝕噴濺",range:180,radius:58,multiplier:.82,status:"poisonTicks",duration:3,cooldown:52,color:"#9bd66b"},
  poison:{id:"toxic_burst",name:"毒霧爆發",range:220,radius:76,multiplier:.92,status:"poisonTicks",duration:4,cooldown:54,color:"#8de35b"},
  frost:{id:"frost_nova",name:"冰霜新星",range:220,radius:68,multiplier:.78,status:"slowTicks",duration:5,cooldown:56,color:"#7dd3fc"},
  curse:{id:"hex_pulse",name:"詛咒脈衝",range:230,radius:82,multiplier:.72,status:"curseTicks",duration:5,cooldown:58,color:"#c084fc"},
  drain:{id:"soul_siphon",name:"靈魂汲取",range:195,radius:54,multiplier:1.12,status:"curseTicks",duration:3,cooldown:50,color:"#e879f9"},
  armored:{id:"earthquake",name:"大地震擊",range:185,radius:62,multiplier:1.18,status:"slowTicks",duration:2,cooldown:62,color:"#f2cb77"},
  dragon:{id:"dragon_breath",name:"龍焰吐息",range:260,radius:118,multiplier:1.42,status:"burnTicks",duration:4,cooldown:66,color:"#ff9b54"},
  default:{id:"heavy_slam",name:"重擊",range:185,radius:48,multiplier:1.05,status:"bleedTicks",duration:2,cooldown:60,color:"#fb765c"}
};
export function getMonsterSkillProfile(monster){
  const base=MONSTER_SKILLS[monster?.trait]||MONSTER_SKILLS.default,boss=!!monster?.boss;
  return {...base,range:base.range+(boss?35:0),radius:base.radius*(boss?1.28:1),multiplier:base.multiplier*(boss?1.22:1),cooldown:Math.max(30,base.cooldown-(boss?14:0))};
}
export function advanceMonsterSkill(monster,hunters=[],tick=0){
  if(!monster||monster.alive===false||monster.hp<=0)return null;
  const profile=getMonsterSkillProfile(monster),living=hunters.filter(h=>h&&h.hp>0);
  if(monster.pendingSkill){
    if(tick<monster.pendingSkill.resolveAtTick)return null;
    const pending=monster.pendingSkill;monster.pendingSkill=null;const center=pending.target;
    const targets=living.filter(h=>Math.hypot(h.x-center.x,h.y-center.y)<=profile.radius),hitTargets=[];
    for(const hunter of targets){
      const guard=hunter.classId==="paladin"?.7:hunter.classId==="darkknight"?.86:1;
      const shield=(hunter.shieldTicks||0)>0?.45:1;
      if(hunter.shieldTicks>0)hunter.shieldTicks--;
      const damage=Math.max(1,Math.round(((monster.attack||5)*profile.multiplier-Math.max(0,(hunter.defense||0)*.12))*guard*shield));
      hunter.hp=Math.max(1,hunter.hp-damage);
      hunter[profile.status]=Math.max(hunter[profile.status]||0,profile.duration);
      hitTargets.push({id:hunter.id,damage});
    }
    const selfHeal=profile.id==="soul_siphon"?Math.max(1,Math.round(hitTargets.reduce((sum,x)=>sum+x.damage,0)*.12)):0;
    if(selfHeal)monster.hp=Math.min(monster.maxHp||monster.hp,monster.hp+selfHeal);
    return {id:pending.id,type:profile.id,name:profile.name,stage:"impact",x:center.x,y:center.y,radius:profile.radius,color:profile.color,targets:hitTargets,selfHeal};
  }
  if(!Number.isFinite(monster.nextSkillAtTick)){
    const seed=String(monster.id||"monster").split("").reduce((n,c)=>n+c.charCodeAt(0),0);
    monster.nextSkillAtTick=tick+Math.max(8,Math.floor(profile.cooldown*.42)+(seed%9));
  }
  if(tick<monster.nextSkillAtTick)return null;
  const target=living.map(h=>({h,d:Math.hypot(h.x-monster.x,h.y-monster.y)})).filter(x=>x.d<=profile.range).sort((a,b)=>a.d-b.d)[0]?.h;
  if(!target)return null;
  const id=[monster.id||"monster",tick,profile.id].join(":");
  monster.pendingSkill={id,target:{x:target.x,y:target.y},resolveAtTick:tick+2};
  monster.nextSkillAtTick=tick+profile.cooldown;
  return {id,type:profile.id,name:profile.name,stage:"telegraph",x:target.x,y:target.y,originX:monster.x,originY:monster.y,radius:profile.radius,color:profile.color,targets:[]};
}
