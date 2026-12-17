export function ensureHunterProgression(state){state.inventory ||= {};for(const h of state.hunters||[]){h.equipment ||= {weapon:null,armor:null,accessory:null};h.equipmentAffixes ||= {weapon:null,armor:null,accessory:null};h.skillPoints ||= 0;h.treeSkills ||= [];h.skills ||= [];h.traits ||= [];h.traitPoints ||= 0;h.command ||= "auto";h.gearLevel ??= h.gear||0;h.bag ||= {};h.bagCapacity ||= 18;h.combatHits ||= 0;}}
const SKILLS={rage:{name:"狂怒",classId:"berserker",attack:.18},precision:{name:"精準射擊",classId:"ranger",attack:.16},bulwark:{name:"神聖壁壘",classId:"paladin",defense:.2},arcane:{name:"奧術專精",classId:"wizard",attack:.2},drain:{name:"暗影汲取",classId:"darkknight",attack:.14,energy:.05}};
export function getSkillModifiers(h){const m={attack:0,defense:0,loot:0,energy:0,hp:0};for(const id of h.skills||[]){const s=SKILLS[id];if(s){for(const key of Object.keys(m))m[key]+=s[key]||0;}}for(const skill of SKILL_TREES[h.classId]||[]){if((h.treeSkills||[]).includes(skill.id)){for(const key of Object.keys(m))m[key]+=skill[key]||0;}}return m;}
export const SKILL_TREES = {
 berserker:[
  {id:"blood_oath",name:"血之誓約",level:5,attack:.08,desc:"攻擊 +8%"},
  {id:"war_cry",name:"戰吼",level:15,requires:"blood_oath",attack:.08,defense:.05,desc:"攻擊 +8%、防禦 +5%"},
  {id:"executioner",name:"處決者",level:30,requires:"war_cry",attack:.18,loot:.08,desc:"攻擊 +18%、稀有掉落 +8%"}
 ],
 ranger:[
  {id:"eagle_eye",name:"鷹眼",level:5,attack:.07,loot:.05,desc:"攻擊 +7%、掉落 +5%"},
  {id:"rapid_shot",name:"連射",level:15,requires:"eagle_eye",attack:.12,energy:.08,desc:"攻擊 +12%、精力效率 +8%"},
  {id:"deadly_aim",name:"致命瞄準",level:30,requires:"rapid_shot",attack:.2,loot:.1,desc:"攻擊 +20%、掉落 +10%"}
 ],
 paladin:[
  {id:"holy_guard",name:"聖光守護",level:5,defense:.1,hp:.05,desc:"防禦 +10%、生命 +5%"},
  {id:"sanctuary",name:"庇護領域",level:15,requires:"holy_guard",defense:.12,energy:.08,desc:"防禦 +12%、精力效率 +8%"},
  {id:"divine_wall",name:"神聖壁壘",level:30,requires:"sanctuary",defense:.22,hp:.12,desc:"防禦 +22%、生命 +12%"}
 ],
 wizard:[
  {id:"mana_well",name:"魔力泉源",level:5,attack:.08,energy:.12,desc:"攻擊 +8%、精力效率 +12%"},
  {id:"elemental_mastery",name:"元素精通",level:15,requires:"mana_well",attack:.14,loot:.04,desc:"攻擊 +14%、掉落 +4%"},
  {id:"arcane_overload",name:"奧術超載",level:30,requires:"elemental_mastery",attack:.24,energy:.1,desc:"攻擊 +24%、精力效率 +10%"}
 ],
 darkknight:[
  {id:"soul_harvest",name:"靈魂收割",level:5,attack:.07,loot:.06,desc:"攻擊 +7%、掉落 +6%"},
  {id:"blood_drain",name:"鮮血汲取",level:15,requires:"soul_harvest",attack:.1,hp:.08,desc:"攻擊 +10%、生命 +8%"},
  {id:"abyss_king",name:"深淵君王",level:30,requires:"blood_drain",attack:.18,defense:.12,desc:"攻擊 +18%、防禦 +12%"}
 ]
};
export function learnHunterTreeSkill(state,hunterId,skillId){
 const hunter=state.hunters.find(h=>h.id===hunterId);
 if(!hunter)return {ok:false,reason:"找不到獵人。"};
 const skill=(SKILL_TREES[hunter.classId]||[]).find(x=>x.id===skillId);
 if(!skill)return {ok:false,reason:"此職業沒有這項技能。"};
 hunter.treeSkills ||= [];
 if(hunter.treeSkills.includes(skillId))return {ok:false,reason:"已學會此技能。"};
 if(hunter.level<skill.level)return {ok:false,reason:`需要達到 Lv.${skill.level}。`};
 if(skill.requires&&!hunter.treeSkills.includes(skill.requires))return {ok:false,reason:"必須先學會前置技能。"};
 if((hunter.skillPoints||0)<1)return {ok:false,reason:"技能點數不足。"};
 hunter.skillPoints--;hunter.treeSkills.push(skillId);
 return {ok:true,message:`${hunter.name} 學會技能「${skill.name}」。`};
}

export const GEAR_SETS = {
 demonHunter:{name:"狩魔者套裝",pieces:["demonBlade","demonMail","demonPendant"],bonuses:[{pieces:2,attack:.08,desc:"2 件：攻擊 +8%"},{pieces:3,attack:.05,loot:.15,desc:"3 件：額外攻擊 +5%、掉落 +15%"}]},
 ancientGuardian:{name:"遠古守衛套裝",pieces:["relicBlade","relicPlate","relicRing"],bonuses:[{pieces:2,defense:3,desc:"2 件：防禦 +3"},{pieces:3,defense:2,hp:.12,desc:"3 件：額外防禦 +2、生命 +12%"}]},
 abyssConqueror:{name:"深淵征服者套裝",pieces:["abyssEdge","abyssArmor","abyssCore"],bonuses:[{pieces:2,attack:.12,desc:"2 件：攻擊 +12%"},{pieces:3,attack:.08,defense:3,loot:.08,desc:"3 件：額外攻擊 +8%、防禦 +3、掉落 +8%"}]}
};
export const GEAR_RECIPES={
 ironSword:{name:"精鋼長劍",slot:"weapon",cost:{gold:180,iron:3},attack:8,forgeLevel:1,minLevel:1},
 hunterBow:{name:"獵魔長弓",slot:"weapon",cost:{gold:220,wood:4,leather:2},attack:10,forgeLevel:1,minLevel:1},
 guardianArmor:{name:"守護者鎧甲",slot:"armor",cost:{gold:200,iron:3},defense:8,forgeLevel:1,minLevel:1},
 lifeCharm:{name:"生命護符",slot:"accessory",cost:{gold:240,essence:3},hp:20,forgeLevel:1,minLevel:1},
 demonBlade:{name:"獵魔者斬刃",slot:"weapon",setId:"demonHunter",cost:{gold:620,refinedIron:8,monsterCores:4},attack:20,forgeLevel:2,minLevel:18},
 demonMail:{name:"獵魔者鎧甲",slot:"armor",setId:"demonHunter",cost:{gold:580,refinedIron:7,leather:10},defense:16,forgeLevel:2,minLevel:18},
 demonPendant:{name:"獵魔者徽記",slot:"accessory",setId:"demonHunter",cost:{gold:540,essence:8,monsterCores:3},hp:45,forgeLevel:2,minLevel:18},
 relicBlade:{name:"遠古遺跡巨劍",slot:"weapon",setId:"ancientGuardian",cost:{gold:1250,refinedIron:14,ancientRelic:2},attack:32,forgeLevel:3,minLevel:32},
 relicPlate:{name:"遠古守衛板甲",slot:"armor",setId:"ancientGuardian",cost:{gold:1180,refinedIron:12,processedGoods:8,ancientRelic:2},defense:28,forgeLevel:3,minLevel:32},
 relicRing:{name:"古王之戒",slot:"accessory",setId:"ancientGuardian",cost:{gold:1100,essence:12,ancientRelic:2},hp:80,forgeLevel:3,minLevel:32},
 abyssEdge:{name:"深淵終結者",slot:"weapon",setId:"abyssConqueror",cost:{gold:2600,refinedIron:20,demonSigil:3,rareEssence:5},attack:48,forgeLevel:4,minLevel:48},
 abyssArmor:{name:"深淵君王戰甲",slot:"armor",setId:"abyssConqueror",cost:{gold:2400,refinedIron:18,demonSigil:3,rareEssence:4},defense:42,forgeLevel:4,minLevel:48},
 abyssCore:{name:"深淵之心",slot:"accessory",setId:"abyssConqueror",cost:{gold:2200,essence:20,demonSigil:2,rareEssence:5},hp:130,forgeLevel:4,minLevel:48}
};
export function craftGear(state,id){const r=GEAR_RECIPES[id];if(!r)return {ok:false,reason:"未知配方。"};if((state.buildings?.forge?.level||0)<(r.forgeLevel||1))return {ok:false,reason:`需要強化精煉所 Lv.${r.forgeLevel||1}。`};for(const [k,v] of Object.entries(r.cost))if((state[k]||0)<v)return {ok:false,reason:"製作材料不足。"};for(const [k,v] of Object.entries(r.cost))state[k]-=v;state.inventory ||= {};state.inventory[id]=(state.inventory[id]||0)+1;return {ok:true,message:`已製作 ${r.name}。`};}
export function equipGear(state,hunterId,id){const h=state.hunters.find(x=>x.id===hunterId),r=GEAR_RECIPES[id];if(!h||!r||(state.inventory[id]||0)<1)return {ok:false,reason:"獵人或裝備不存在。"};if((h.level||1)<(r.minLevel||1))return {ok:false,reason:`需要獵人 Lv.${r.minLevel||1} 才能裝備。`};const old=h.equipment[r.slot];if(old===id)return {ok:false,reason:"已經穿戴這件裝備。"};if(old){const previous=GEAR_RECIPES[old];if(previous){h.attack-=previous.attack||0;h.defense-=previous.defense||0;h.maxHp-=previous.hp||0;h.hp=Math.min(h.hp,h.maxHp);}state.inventory[old]=(state.inventory[old]||0)+1;}state.inventory[id]--;h.equipment[r.slot]=id;h.attack+=r.attack||0;h.defense+=r.defense||0;h.maxHp+=r.hp||0;h.hp=Math.min(h.maxHp,h.hp+(r.hp||0));return {ok:true,message:`${h.name} 已裝備 ${r.name}。`};}

export const EQUIPMENT_QUALITIES = [
 {id:"common",name:"普通",multiplier:1,weight:48},
 {id:"uncommon",name:"優良",multiplier:1.08,weight:27},
 {id:"rare",name:"稀有",multiplier:1.18,weight:16},
 {id:"epic",name:"史詩",multiplier:1.34,weight:7},
 {id:"legendary",name:"傳說",multiplier:1.55,weight:2}
];
export const EQUIPMENT_AFFIXES = [
 {id:"might",name:"強攻",attack:.06},{id:"slayer",name:"屠魔",attack:.1},
 {id:"ward",name:"守護",defense:2},{id:"fortitude",name:"堅毅",hp:.06},
 {id:"fortune",name:"尋寶",loot:.1},{id:"vitality",name:"活力",energy:.12},
 {id:"balanced",name:"均衡",attack:.04,defense:1},{id:"ancient",name:"遠古",attack:.08,loot:.05},
 {id:"guardian",name:"壁壘",defense:3,hp:.04},{id:"swift",name:"迅捷",attack:.05,energy:.08}
];
export function getHunterGearSetProgress(hunter){const equipped=Object.values(hunter?.equipment||{}).filter(Boolean);return Object.entries(GEAR_SETS).map(([id,set])=>{const count=set.pieces.filter(piece=>equipped.includes(piece)).length;return {id,name:set.name,count,total:set.pieces.length,active:set.bonuses.filter(b=>count>=b.pieces)};});}
export function getEquipmentModifiers(hunter){
 const result={attack:0,defense:0,hp:0,loot:0,energy:0};
 for(const data of Object.values(hunter?.equipmentAffixes||{})){
  if(!data)continue;
  const quality=EQUIPMENT_QUALITIES.find(q=>q.id===data.quality)?.multiplier||1;
  for(const key of Object.keys(result))result[key]+=(data[key]||0)*(key==="attack"||key==="loot"||key==="energy"||key==="hp"?quality:1);
 }
 for(const progress of getHunterGearSetProgress(hunter))for(const bonus of progress.active)for(const key of Object.keys(result))result[key]+=bonus[key]||0;
 return result;
}
export function getHunterStatModifiers(hunter){
 const skill=getSkillModifiers(hunter),gear=getEquipmentModifiers(hunter);
 return {
  attack:(skill.attack||0)+(gear.attack||0),
  defense:(skill.defense||0)+(gear.defense||0),
  hp:(skill.hp||0)+(gear.hp||0),
  loot:(skill.loot||0)+(gear.loot||0),
  energy:(skill.energy||0)+(gear.energy||0)
 };
}
export function getEffectiveMaxHp(hunter){
 const mods=getHunterStatModifiers(hunter);
 return Math.max(1,Math.round((hunter?.maxHp||1)*(1+mods.hp)));
}
export function reforgeHunterEquipment(state,hunterId,slot){
 const hunter=state.hunters.find(h=>h.id===hunterId);
 if(!hunter||!["weapon","armor","accessory"].includes(slot)||!hunter.equipment?.[slot])return {ok:false,reason:"請先裝備對應欄位的裝備。"};
 if(!state.buildings.forge?.level)return {ok:false,reason:"請先建造強化精煉所。"};
 const cost={gold:320+Math.max(0,hunter.reincarnations||0)*80,monsterCores:2,rareEssence:1};
 for(const [key,value] of Object.entries(cost))if((state[key]||0)<value)return {ok:false,reason:"重鑄需要 320 金幣、2 個魔物核心與 1 個稀有精華。"};
 for(const [key,value] of Object.entries(cost))state[key]-=value;
 const zoneBonus=Math.min(12,(state.totalKills||0)/1000);
 const weights=EQUIPMENT_QUALITIES.map(item=>item.id==="legendary"?item.weight+zoneBonus:item.weight);
 const totalWeight=weights.reduce((sum,n)=>sum+n,0);
 const roll=Math.random()*totalWeight;
 let cursor=0,quality=EQUIPMENT_QUALITIES[0];
 for(let i=0;i<EQUIPMENT_QUALITIES.length;i++){cursor+=weights[i];if(roll<=cursor){quality=EQUIPMENT_QUALITIES[i];break;}}
 const affix=EQUIPMENT_AFFIXES[Math.floor(Math.random()*EQUIPMENT_AFFIXES.length)];
 const data={quality:quality.id,affix:affix.id,name:affix.name,...affix};
 hunter.equipmentAffixes ||= {weapon:null,armor:null,accessory:null};
 hunter.equipmentAffixes[slot]=data;
 return {ok:true,data,message:`${hunter.name} 的${slot==="weapon"?"武器":slot==="armor"?"防具":"飾品"}重鑄為「${quality.name}・${affix.name}」！`};
}
export function learnClassSkill(state,hunterId,skillId){const h=state.hunters.find(x=>x.id===hunterId),s=SKILLS[skillId];if(!h||!s||h.classId!==s.classId)return {ok:false,reason:"職業不符合技能條件。"};if((h.skillPoints||0)<1)return {ok:false,reason:"技能點數不足。"};if(h.skills.includes(skillId))return {ok:false,reason:"已學會此技能。"};h.skillPoints--;h.skills.push(skillId);return {ok:true,message:`學會技能：${s.name}`};}
export function setHunterCommand(state,id,command){const h=state.hunters.find(x=>x.id===id);if(!h)return {ok:false,reason:"找不到獵人。"};if(command==="dismiss"){if(state.hunters.length<=1)return {ok:false,reason:"至少保留一名獵人。"};state.hunters=state.hunters.filter(x=>x.id!==id);return {ok:true};}if(!["auto","hunt","rest","sell","store","donate"].includes(command))return {ok:false,reason:"未知指令。"};if(command==="store"&&!state.buildings?.warehouse?.level)return {ok:false,reason:"請先建造村莊倉庫，才能存放獵人背包素材。"};if(command==="sell"||command==="donate"||command==="store"){h.command=command;h.target=null;return {ok:true,message:command==="sell"?"已要求獵人回村出售戰利品。":command==="store"?"已要求獵人回村存放素材。":"已要求獵人捐獻部分收入。"};}h.command=command;return {ok:true};}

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
  if(rule.heal)hunter.hp=Math.min(getEffectiveMaxHp(hunter),hunter.hp+rule.heal);
  if(rule.hunger)hunter.hunger=Math.min(100,hunter.hunger+rule.hunger);
  if(rule.energy)hunter.energy=Math.min(100,hunter.energy+rule.energy);
  if(rule.mood)hunter.mood=Math.min(100,hunter.mood+rule.mood);
  if(rule.hp)hunter.hp=Math.min(getEffectiveMaxHp(hunter),hunter.hp+rule.hp);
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


export const SHOP_CATALOG = {
  ironSword:{shop:"weaponShop",price:150,restock:{iron:1},name:"精鋼長劍"},
  hunterBow:{shop:"weaponShop",price:175,restock:{wood:2,leather:1},name:"獵魔長弓"},
  guardianArmor:{shop:"armorShop",price:165,restock:{iron:2},name:"守護者鎧甲"},
  lifeCharm:{shop:"accessoryShop",price:190,restock:{essence:1},name:"生命護符"},
  potion:{shop:"potionShop",price:35,restock:{herbs:1,essence:1},name:"治療藥水"}
};
const SHOP_LIMIT=level=>Math.max(0,level*2);
export function ensureEconomyState(state){
  state.shopStock ||= {ironSword:0,hunterBow:0,guardianArmor:0,lifeCharm:0,potion:0};
  for(const id of Object.keys(SHOP_CATALOG))state.shopStock[id] ??= 0;
  state.productionLedger ||= {refinedIron:0,processedGoods:0,potions:0,itemsMade:0};
  state.supplyLedger ||= {foodBought:0,potionsBought:0,goldSpent:0};
  return state;
}
export function processVillageProduction(state){
  ensureEconomyState(state);
  const made={refinedIron:0,processedGoods:0,potions:0};
  const research=getVillageResearchModifiers(state);
  const refinery=(state.buildings.refinery?.level||0)+research.productionBatches;
  const processing=(state.buildings.processing?.level||0)+research.productionBatches;
  const alchemist=(state.buildings.alchemist?.level||0)+research.productionBatches+(state.research?.alchemy?1:0);
  for(let i=0;i<refinery&&state.iron>=2;i++){state.iron-=2;state.refinedIron++;made.refinedIron++;}
  for(let i=0;i<processing&&state.wood>=2&&state.stone>=1;i++){state.wood-=2;state.stone--;state.processedGoods++;made.processedGoods++;}
  for(let i=0;i<alchemist&&state.herbs>=1&&state.essence>=1;i++){state.herbs--;state.essence--;state.potions++;made.potions++;}
  for(const [key,value] of Object.entries(made))state.productionLedger[key]=(state.productionLedger[key]||0)+value;
  return made;
}
export function restockShopStock(state){
  ensureEconomyState(state);
  const made={};
  for(const [id,item] of Object.entries(SHOP_CATALOG)){
    const level=state.buildings[item.shop]?.level||0,limit=SHOP_LIMIT(level);
    while(level>0&&state.shopStock[id]<limit&&Object.entries(item.restock).every(([key,value])=>(state[key]||0)>=value)){
      for(const [key,value] of Object.entries(item.restock))state[key]-=value;
      state.shopStock[id]++;made[id]=(made[id]||0)+1;
      state.productionLedger.itemsMade++;
    }
  }
  // Potions made by the alchemist are transferred into the potion shop's shelf.
  const potionLimit=SHOP_LIMIT(state.buildings.potionShop?.level||0);
  const potionTransfer=Math.min(state.potions,Math.max(0,potionLimit-state.shopStock.potion));
  if(potionTransfer>0){state.potions-=potionTransfer;state.shopStock.potion+=potionTransfer;made.potion=(made.potion||0)+potionTransfer;}
  return made;
}
export function processHunterShopping(state,hunter){
  ensureEconomyState(state);
  if(!hunter||hunter.hp<=0||hunter.command==="rest")return {bought:[]};
  const bought=[];
  // Hunters carry a healing potion and use it before retreating to the infirmary.
  if(hunter.hp<hunter.maxHp*.62&&state.shopStock.potion>0&&state.gold>=SHOP_CATALOG.potion.price){
    state.gold-=SHOP_CATALOG.potion.price;state.shopStock.potion--;
    hunter.hp=Math.min(hunter.maxHp,hunter.hp+48);bought.push("potion");
  }
  const desired={weapon:hunter.classId==="ranger"?"hunterBow":"ironSword",armor:"guardianArmor",accessory:"lifeCharm"};
  for(const [slot,id] of Object.entries(desired)){
    if(hunter.equipment?.[slot]||!state.buildings[SHOP_CATALOG[id].shop]?.level)continue;
    const item=SHOP_CATALOG[id];
    if(state.shopStock[id]<1||state.gold<item.price)continue;
    state.gold-=item.price;state.shopStock[id]--;
    state.inventory[id]=(state.inventory[id]||0)+1;
    const result=equipGear(state,hunter.id,id);
    if(result.ok)bought.push(id);
    else {state.gold+=item.price;state.shopStock[id]++;}
  }
  if(bought.length)state.logs?.unshift(`${hunter.name} 自行採購：${bought.map(id=>SHOP_CATALOG[id].name).join("、")}。`);
  if(state.logs)state.logs=state.logs.slice(0,7);
  return {bought};
}


export const HUNTER_SELL_PRICES={wood:2,stone:3,iron:6,leather:5,essence:12,herbs:4,refinedIron:15,processedGoods:10,monsterCores:22,rareEssence:48,ancientRelic:85,demonSigil:120};
export function getHunterBagWeight(hunter){return Object.values(hunter?.bag||{}).reduce((sum,n)=>sum+Math.max(0,Number(n)||0),0);}
export function collectHunterLoot(hunter,item,amount=1){
  hunter.bag ||= {};hunter.bagCapacity ||= 18;
  const current=getHunterBagWeight(hunter),space=Math.max(0,hunter.bagCapacity-current);
  const accepted=Math.min(Math.max(0,Math.floor(amount)),space);
  if(accepted>0)hunter.bag[item]=(hunter.bag[item]||0)+accepted;
  return {accepted,rejected:Math.max(0,Math.floor(amount)-accepted),weight:getHunterBagWeight(hunter)};
}
export const STORAGE_RESOURCE_KEYS=["wood","stone","iron","leather","essence","herbs","refinedIron","processedGoods","monsterCores","rareEssence","ancientRelic","demonSigil"];
export function getVillageStorageCapacity(state){return Math.max(0,(state.buildings?.warehouse?.level||0)*120);}
export function getVillageStorageUsed(state){return STORAGE_RESOURCE_KEYS.reduce((sum,key)=>sum+Math.max(0,Number(state[key])||0),0);}
export function processHunterDeposit(state,hunter){
  const capacity=getVillageStorageCapacity(state);
  if(capacity<=0)return {ok:false,reason:"請先建造村莊倉庫。",stored:0};
  let space=Math.max(0,capacity-getVillageStorageUsed(state)),stored=0,items=0;
  const remaining={};
  for(const [item,raw] of Object.entries(hunter.bag||{})){
    const amount=Math.max(0,Math.floor(Number(raw)||0));
    if(!STORAGE_RESOURCE_KEYS.includes(item)){if(amount)remaining[item]=amount;continue;}
    const accepted=Math.min(amount,space);
    if(accepted){state[item]=(state[item]||0)+accepted;space-=accepted;stored+=accepted;items++;}
    if(amount>accepted)remaining[item]=amount-accepted;
  }
  hunter.bag=remaining;
  if(Object.values(remaining).every(n=>n<=0))hunter.command="auto";
  hunter.target=null;hunter.action="store";
  if(stored>0){const msg=hunter.name+" 將 "+stored+" 件狩獵素材存入村莊倉庫。";state.logs?.unshift(msg);if(state.logs)state.logs=state.logs.slice(0,7);return {ok:true,stored,items,remaining:getHunterBagWeight(hunter),message:msg};}
  return {ok:false,stored:0,reason:space<=0?"倉庫容量已滿，請升級倉庫。":"背包沒有可存放的素材。"};
}

export function processHunterTrade(state,hunter){
  if(!state.buildings?.exchange?.level)return {ok:false,reason:"請先建造交易所。",gold:0,items:0};
  const bag=hunter.bag||{};let gold=0,items=0;
  for(const [item,amount] of Object.entries(bag)){
    const price=HUNTER_SELL_PRICES[item]||1;
    gold+=price*Math.max(0,Math.floor(amount));items+=Math.max(0,Math.floor(amount));
  }
  if(items===0)return {ok:false,reason:"背包沒有可出售的狩獵材料。",gold:0,items:0};
  const hunterShare=Math.floor(gold*.1),villageShare=gold-hunterShare;
  state.gold+=villageShare;hunter.goldEarned=(hunter.goldEarned||0)+hunterShare;
  hunter.bag={};hunter.command="auto";hunter.target=null;hunter.action="trade";
  return {ok:true,gold,items,hunterShare,villageShare,message:`${hunter.name} 在交易所出售 ${items} 件素材，村莊獲得 ${villageShare} 金幣。`};
}

// Permanent library research: each node changes an active simulation formula.
export const VILLAGE_RESEARCH = {
 fieldManual:{name:"獵人訓練手冊",desc:"修煉場經驗 +35%",cost:{gold:260,essence:2},requires:[]},
 supplyChain:{name:"村莊物流",desc:"各生產設施每輪額外加工 1 批",cost:{gold:380,processedGoods:2},requires:["fieldManual"]},
 monsterLore:{name:"魔物圖鑑",desc:"狩獵素材掉落率 +12%",cost:{gold:480,essence:4,monsterCores:1},requires:["fieldManual"]},
 advancedTraining:{name:"精英訓練法",desc:"修煉場經驗再 +45%",cost:{gold:620,processedGoods:3,essence:3},requires:["supplyChain"]},
 alchemy:{name:"高階煉金術",desc:"煉金工房每輪額外製作藥水",cost:{gold:760,essence:6,rareEssence:1},requires:["monsterLore"]},
 expeditionTactics:{name:"遠征戰術",desc:"遠征隊對首領傷害 +20%",cost:{gold:900,monsterCores:3,rareEssence:2},requires:["advancedTraining","alchemy"]}
};
export function ensureVillageResearch(state){state.research ||= {};for(const id of Object.keys(VILLAGE_RESEARCH))state.research[id]=!!state.research[id];return state.research;}
export function researchVillage(state,id){
 ensureVillageResearch(state);const node=VILLAGE_RESEARCH[id];
 if(!node)return {ok:false,reason:"找不到這項村莊研究。"};
 if(!state.buildings?.library?.level)return {ok:false,reason:"請先建造知識圖書館。"};
 if(state.research[id])return {ok:false,reason:"這項研究已完成。"};
 if(node.requires.some(req=>!state.research[req]))return {ok:false,reason:"尚未完成前置研究。"};
 const missing=Object.entries(node.cost).filter(([key,value])=>(state[key]||0)<value);
 if(missing.length)return {ok:false,reason:"研究資源不足，需要："+missing.map(([key,value])=>key+" "+value).join("、")};
 for(const [key,value] of Object.entries(node.cost))state[key]-=value;
 state.research[id]=true;state.logs?.unshift("知識圖書館完成研究：「"+node.name+"」。");if(state.logs)state.logs=state.logs.slice(0,7);
 return {ok:true,message:"研究完成："+node.name+"。效果已套用至村莊模擬。"};
}
export function getVillageResearchModifiers(state){const r=ensureVillageResearch(state);return {productionBatches:r.supplyChain?1:0,loot:r.monsterLore?0.12:0,trainingExp:(r.fieldManual?0.35:0)+(r.advancedTraining?0.45:0),expeditionDamage:r.expeditionTactics?0.20:0};}
export function processTrainingGround(state){
 const level=state.buildings?.training?.level||0;if(!level)return {trained:0,exp:0};
 const bonus=getVillageResearchModifiers(state).trainingExp,expEach=Math.max(1,Math.round(4*level*(1+bonus)));let trained=0;
 for(const hunter of state.hunters||[]){if(hunter.hp<=0||hunter.command==="rest")continue;gainTrainingExperience(hunter,expEach);trained++;}
 return {trained,exp:trained*expEach};
}
function gainTrainingExperience(hunter,amount){hunter.exp=(hunter.exp||0)+amount;while(hunter.exp>=hunter.level*45){hunter.exp-=hunter.level*45;hunter.level++;hunter.skillPoints=(hunter.skillPoints||0)+1;hunter.maxHp+=5;hunter.hp=Math.min(hunter.maxHp,hunter.hp+12);hunter.attack+=2;hunter.defense+=1;}}
