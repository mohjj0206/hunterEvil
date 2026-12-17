export function ensureHunterProgression(state){state.inventory ||= {};for(const h of state.hunters||[]){h.equipment ||= {weapon:null,armor:null,accessory:null};h.skillPoints ||= 0;h.skills ||= [];h.traits ||= [];h.traitPoints ||= 0;h.command ||= "auto";h.gearLevel ??= h.gear||0;}}
const SKILLS={rage:{name:"狂怒",classId:"berserker",attack:.18},precision:{name:"精準射擊",classId:"ranger",attack:.16},bulwark:{name:"神聖壁壘",classId:"paladin",defense:.2},arcane:{name:"奧術專精",classId:"wizard",attack:.2},drain:{name:"暗影汲取",classId:"darkknight",attack:.14,energy:.05}};
export function getSkillModifiers(h){const m={attack:0,defense:0,loot:0,energy:0};for(const id of h.skills||[]){const s=SKILLS[id];if(s){m.attack+=s.attack||0;m.defense+=s.defense||0;m.loot+=s.loot||0;m.energy+=s.energy||0;}}return m;}
export const GEAR_RECIPES={ironSword:{name:"精鋼長劍",slot:"weapon",cost:{gold:180,iron:3},attack:8},hunterBow:{name:"獵魔長弓",slot:"weapon",cost:{gold:220,wood:4,leather:2},attack:10},guardianArmor:{name:"守護者鎧甲",slot:"armor",cost:{gold:200,iron:3},defense:8},lifeCharm:{name:"生命護符",slot:"accessory",cost:{gold:240,essence:3},hp:20}};
export function craftGear(state,id){const r=GEAR_RECIPES[id];if(!r)return {ok:false,reason:"未知配方。"};if(!state.buildings.forge?.level)return {ok:false,reason:"請先建造強化精煉所。"};for(const [k,v] of Object.entries(r.cost))if((state[k]||0)<v)return {ok:false,reason:"製作材料不足。"};for(const [k,v] of Object.entries(r.cost))state[k]-=v;state.inventory[id]=(state.inventory[id]||0)+1;return {ok:true,message:`已製作 ${r.name}。`};}
export function equipGear(state,hunterId,id){const h=state.hunters.find(x=>x.id===hunterId),r=GEAR_RECIPES[id];if(!h||!r||(state.inventory[id]||0)<1)return {ok:false,reason:"獵人或裝備不存在。"};const old=h.equipment[r.slot];if(old===id)return {ok:false,reason:"已經穿戴這件裝備。"};if(old){const previous=GEAR_RECIPES[old];if(previous){h.attack-=previous.attack||0;h.defense-=previous.defense||0;h.maxHp-=previous.hp||0;h.hp=Math.min(h.hp,h.maxHp);}state.inventory[old]=(state.inventory[old]||0)+1;}state.inventory[id]--;h.equipment[r.slot]=id;h.attack+=r.attack||0;h.defense+=r.defense||0;h.maxHp+=r.hp||0;h.hp=Math.min(h.maxHp,h.hp+(r.hp||0));return {ok:true,message:`${h.name} 已裝備 ${r.name}。`};}
export function learnClassSkill(state,hunterId,skillId){const h=state.hunters.find(x=>x.id===hunterId),s=SKILLS[skillId];if(!h||!s||h.classId!==s.classId)return {ok:false,reason:"職業不符合技能條件。"};if((h.skillPoints||0)<1)return {ok:false,reason:"技能點數不足。"};if(h.skills.includes(skillId))return {ok:false,reason:"已學會此技能。"};h.skillPoints--;h.skills.push(skillId);return {ok:true,message:`學會技能：${s.name}`};}
export function setHunterCommand(state,id,command){const h=state.hunters.find(x=>x.id===id);if(!h)return {ok:false,reason:"找不到獵人。"};if(command==="dismiss"){if(state.hunters.length<=1)return {ok:false,reason:"至少保留一名獵人。"};state.hunters=state.hunters.filter(x=>x.id!==id);return {ok:true};}if(!["auto","hunt","rest","sell","donate"].includes(command))return {ok:false,reason:"未知指令。"};if(command==="sell"||command==="donate"){h.command=command;return {ok:true,message:command==="sell"?"已要求獵人回村出售戰利品。":"已要求獵人捐獻部分收入。"};}h.command=command;return {ok:true};}

export const SERVICE_RULES = {
  "治療": { building:"infirmary", cost:{gold:8}, heal:38, cooldown:90 },
  "用餐": { building:"restaurant", cost:{gold:3,food:1}, hunger:48, mood:2, cooldown:100 },
  "休息": { building:"inn", cost:{}, energy:58, hp:5, cooldown:120 },
  "放鬆": { building:"tavern", cost:{gold:4}, mood:42, energy:3, cooldown:110 }
};
export function canHunterUseService(state,hunter,need){
  const rule=SERVICE_RULES[need];if(!rule||!state.buildings?.[rule.building]?.level)return false;
  return Object.entries(rule.cost).every(([key,value])=>(state[key]||0)>=value);
}
export function processHunterService(state,hunter,need){
  const rule=SERVICE_RULES[need];if(!rule||!canHunterUseService(state,hunter,need))return {ok:false,reason:"服務設施或補給不足。"};
  for(const [key,value] of Object.entries(rule.cost))state[key]-=value;
  if(rule.heal)hunter.hp=Math.min(hunter.maxHp,hunter.hp+rule.heal);
  if(rule.hunger)hunter.hunger=Math.min(100,hunter.hunger+rule.hunger);
  if(rule.energy)hunter.energy=Math.min(100,hunter.energy+rule.energy);
  if(rule.mood)hunter.mood=Math.min(100,hunter.mood+rule.mood);
  if(rule.hp)hunter.hp=Math.min(hunter.maxHp,hunter.hp+rule.hp);
  hunter.serviceCooldown=rule.cooldown;
  hunter.action="idle";hunter.target=null;
  return {ok:true,message:`${hunter.name} 完成${need}服務。`};
}
export function restockVillageSupplies(state){
  state.supplyLedger ||= {foodBought:0,potionsBought:0,goldSpent:0};
  if(state.buildings.restaurant?.level&&state.food<8&&state.gold>=5){
    const amount=Math.min(6,Math.floor(state.gold/5),8-state.food);
    if(amount>0){state.gold-=amount*5;state.food+=amount;state.supplyLedger.foodBought+=amount;state.supplyLedger.goldSpent+=amount*5;}
  }
  if(state.buildings.potionShop?.level&&state.potions<3&&state.gold>=12){
    const amount=Math.min(3,Math.floor(state.gold/12),3-state.potions);
    if(amount>0){state.gold-=amount*12;state.potions+=amount;state.supplyLedger.potionsBought+=amount;state.supplyLedger.goldSpent+=amount*12;}
  }
  return state.supplyLedger;
}
