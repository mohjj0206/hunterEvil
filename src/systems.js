export function ensureHunterProgression(state){state.inventory ||= {};for(const h of state.hunters||[]){h.equipment ||= {weapon:null,armor:null,accessory:null};h.skillPoints ||= 0;h.skills ||= [];h.traits ||= [];h.traitPoints ||= 0;h.command ||= "auto";h.gearLevel ??= h.gear||0;h.bag ||= {};h.bagCapacity ||= 18;h.combatHits ||= 0;}}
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
  const refinery=state.buildings.refinery?.level||0;
  const processing=state.buildings.processing?.level||0;
  const alchemist=state.buildings.alchemist?.level||0;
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
