export const MONSTER_SKILLS = {
 berserk:{id:"feral_charge",name:"狂暴衝鋒",cooldown:34,range:210,radius:0,multiplier:1.55,status:"bleedTicks",duration:3,color:"#fb6542"},
 wolf:{id:"predator_pounce",name:"獵殺撲擊",cooldown:38,range:190,radius:0,multiplier:1.3,status:"slowTicks",duration:2,color:"#fbbf24"},
 slime:{id:"corrosive_splash",name:"腐蝕噴濺",cooldown:46,range:165,radius:72,multiplier:.82,status:"poisonTicks",duration:3,color:"#a3e635"},
 armored:{id:"earthshatter",name:"大地震擊",cooldown:52,range:145,radius:88,multiplier:1.12,status:"slowTicks",duration:2,color:"#d6b779"},
 poison:{id:"venom_cloud",name:"劇毒瘴雲",cooldown:44,range:190,radius:82,multiplier:.78,status:"poisonTicks",duration:5,color:"#84cc16"},
 frost:{id:"glacial_nova",name:"冰霜新星",cooldown:48,range:180,radius:78,multiplier:.72,status:"slowTicks",duration:5,color:"#7dd3fc"},
 curse:{id:"soul_collapse",name:"靈魂崩解",cooldown:50,range:205,radius:90,multiplier:.84,status:"curseTicks",duration:5,color:"#c084fc"},
 drain:{id:"sanguine_grip",name:"鮮血汲取",cooldown:42,range:170,radius:0,multiplier:1.42,status:"bleedTicks",duration:3,color:"#e879a8",lifesteal:.24},
 dragon:{id:"inferno_breath",name:"龍焰吐息",cooldown:40,range:245,radius:118,multiplier:1.18,status:"bleedTicks",duration:4,color:"#fb923c"},
 default:{id:"heavy_strike",name:"重擊",cooldown:44,range:135,radius:0,multiplier:1.2,status:null,duration:0,color:"#f87171"}
};
const distance=(a,b)=>Math.hypot((a.x||0)-(b.x||0),(a.y||0)-(b.y||0));
export function advanceMonsterSkill(monster,hunters=[],tick=0){
 if(!monster||monster.alive===false||monster.hp<=0)return null;
 const profile=MONSTER_SKILLS[monster.trait]||MONSTER_SKILLS.default;
 if(!Number.isFinite(monster.nextSkillAtTick))monster.nextSkillAtTick=tick+Math.max(8,Math.floor(profile.cooldown*.45));
 if(tick<monster.nextSkillAtTick)return null;
 const living=hunters.filter(h=>h&&h.hp>0&&distance(monster,h)<=profile.range);
 if(!living.length)return null;
 const anchor=living.sort((a,b)=>distance(monster,a)-distance(monster,b))[0];
 const targets=profile.radius>0?living.filter(h=>distance(anchor,h)<=profile.radius):[anchor];
 if(!targets.length)return null;
 const ratio=monster.hp/Math.max(1,monster.maxHp||monster.hp);
 const phase=monster.boss?(ratio<=.3?1.55:ratio<=.65?1.28:1):1;
 const results=targets.map(h=>({hunterId:h.id,damage:Math.max(1,Math.round((monster.attack||5)*profile.multiplier*phase*(monster.packAttackMultiplier||1)-(h.defense||0)*.12)),status:profile.status,duration:profile.duration}));
 const totalDamage=results.reduce((sum,x)=>sum+x.damage,0);
 const heal=profile.lifesteal?Math.max(1,Math.round(totalDamage*profile.lifesteal)):0;
 if(heal)monster.hp=Math.min(monster.maxHp||monster.hp,monster.hp+heal);
 monster.nextSkillAtTick=tick+Math.max(12,Math.floor(profile.cooldown*(monster.boss?.78:1)));
 monster.lastSkillTick=tick;monster.lastSkillId=profile.id;
 return {id:profile.id,name:profile.name,kind:profile.radius>0?"area":"single",color:profile.color,monsterId:monster.id,monsterType:monster.type,anchorHunterId:anchor.id,targetIds:results.map(x=>x.hunterId),results,totalDamage,heal,radius:profile.radius,tick};
}
