import { createWorldGrid, findBuildingApproach, findFreeBuildingTile, placeBuilding } from "./world-grid.js";
import { ensureHunterProgression, getSkillModifiers, canHunterUseService, processHunterService, restockVillageSupplies, ensureEconomyState, processVillageProduction, restockShopStock, processHunterShopping, collectHunterLoot, processHunterTrade, processHunterDeposit, SHOP_CATALOG, getEquipmentModifiers, getHunterStatModifiers, getEffectiveMaxHp, ensureVillageResearch, getVillageResearchModifiers, processTrainingGround } from "./systems.js";
import { isHunterOnExpedition, updateExpeditionTick } from "./expedition.js";
import { selectMonsterTarget, getHunterRetreatThreshold, shouldReturnToTrade, getHunterAttackRange } from "./hunter-ai.js";
import { getPartyFormationPoint } from "./party-formation.js";
import { recordMonsterThreat, selectMonsterAggroTarget, tickPaladinSupport } from "./party-ai.js";
import { resolveHunterAttack, resolveMonsterAttack, tickCombatStatuses, rollLootRarity, getMonsterCombatProfile } from "./combat.js";
import { advanceHunterNeeds, getHunterPerformanceMultiplier } from "./hunter-life.js";
import { advanceMonsterBehavior } from "./monster-ai.js";
import { advanceMonsterSkill } from "./monster-skills.js";
import { advanceMonsterPackTactics, getPackCombatMultiplier } from "./monster-pack.js";
import { advanceBossSummons } from "./boss-mechanics.js";
import { advanceBossAbilities } from "./boss-abilities.js";
import { getHunterBossEvadeOrder } from "./boss-tactics.js";
export const DIFFICULTY_MODES = {
 normal:{name:"普通",unlockKills:0,hp:1,attack:1,reward:1,drops:1},
 hard:{name:"困難",unlockKills:100,hp:1.35,attack:1.15,reward:1.2,drops:1.08},
 expert:{name:"專家",unlockKills:350,hp:1.8,attack:1.35,reward:1.45,drops:1.18},
 master:{name:"大師",unlockKills:800,hp:2.5,attack:1.65,reward:1.8,drops:1.32},
 hell:{name:"地獄",unlockKills:1600,hp:3.4,attack:2,reward:2.3,drops:1.5}
};
export function setWorldDifficulty(state,id){
 const mode=DIFFICULTY_MODES[id];
 if(!mode)return {ok:false,reason:"找不到這個世界難度。"};
 if((state.totalKills||0)<mode.unlockKills)return {ok:false,reason:`需要累計擊敗 ${mode.unlockKills} 隻魔物才能解鎖「${mode.name}」難度。`};
 state.difficultyId=id;state.monsters=createZoneMonsters(state.zoneId,id);
 for(const h of state.hunters){h.target=null;if(h.hp>0)h.action="idle";}
 addLog(state,`世界難度已調整為「${mode.name}」，魔物強度與狩獵報酬同步變更。`);
 return {ok:true,message:`已切換至「${mode.name}」難度。`};
}
export const SIMULATION_SPEEDS = [1, 2, 3, 4, 5];
export function setSimulationSpeed(state, speed) {
  const value = Number(speed);
  state.simulationSpeed = SIMULATION_SPEEDS.includes(value) ? value : 1;
  return state.simulationSpeed;
}

export const CLASSES = {
  berserker: { name: "狂戰士", color: "#c65a48", attack: 13, defense: 5, hp: 125, role: "近戰輸出" },
  ranger: { name: "遊俠", color: "#78a85a", attack: 11, defense: 6, hp: 100, role: "遠程輸出" },
  paladin: { name: "聖騎士", color: "#d5b66b", attack: 8, defense: 12, hp: 150, role: "防禦支援" },
  wizard: { name: "魔法師", color: "#8b79c8", attack: 15, defense: 4, hp: 85, role: "魔法輸出" },
  darkknight: { name: "暗黑騎士", color: "#8b718f", attack: 12, defense: 10, hp: 135, role: "攻守兼備" }
};

export const PERSONALITIES = [
  { name: "勇敢", retreat: 0.18, attack: 1.12 },
  { name: "謹慎", retreat: 0.55, attack: 0.94 },
  { name: "急性子", retreat: 0.28, attack: 1.05 },
  { name: "樂觀", retreat: 0.32, attack: 1.02 },
  { name: "膽小", retreat: 0.68, attack: 0.9 },
  { name: "勤勉", retreat: 0.38, attack: 1 }
];

export const HUNTING_ZONES = {
  corruptedForest: { name: "腐化森林", difficulty: "普通", unlockKills: 0, monsterNames: ["荒野史萊姆","腐化魔狼"], hp: 42, attack: 7, armor: 0, reward: 1, drops: ["wood","leather"], traits: ["slime","wolf"] },
  ashWastes: { name: "灰燼荒原", difficulty: "困難", unlockKills: 30, monsterNames: ["灰燼魔狼","荒原巨蟲"], hp: 78, attack: 13, armor: 1, reward: 1.45, drops: ["leather","essence","monsterCores"], traits: ["wolf","poison"] },
  ancientRuins: { name: "古代遺跡", difficulty: "專家", unlockKills: 85, monsterNames: ["遺跡守衛","遠古石像"], hp: 132, attack: 19, armor: 5, reward: 2.1, drops: ["stone","essence","herbs","monsterCores"], traits: ["armored","curse"] },
  demonFrontier: { name: "魔界前線", difficulty: "地獄", unlockKills: 180, monsterNames: ["深淵魔物","魔界騎士"], hp: 220, attack: 29, armor: 7, reward: 3.2, drops: ["essence","iron","leather","rareEssence"], traits: ["drain","berserk"] },
  frozenTundra: { name: "永凍雪原", difficulty: "深淵", unlockKills: 320, monsterNames: ["霜牙巨狼","冰原巨像"], hp: 315, attack: 38, armor: 9, reward: 4.4, drops: ["leather","stone","rareEssence"], traits: ["frost","armored"] },
  cursedSwamp: { name: "詛咒沼澤", difficulty: "深淵", unlockKills: 500, monsterNames: ["腐毒沼怪","瘴氣巫妖"], hp: 440, attack: 48, armor: 11, reward: 5.8, drops: ["herbs","essence","monsterCores","rareEssence"], traits: ["poison","curse"] },
  abyssalRift: { name: "深淵裂隙", difficulty: "煉獄", unlockKills: 750, monsterNames: ["裂隙惡魔","深淵領主"], hp: 620, attack: 62, armor: 15, reward: 7.5, drops: ["iron","essence","rareEssence","demonSigil"], traits: ["drain","berserk"] },
  dragonGrave: { name: "古龍墓地", difficulty: "災厄", unlockKills: 1100, monsterNames: ["遠古龍裔","腐朽巨龍"], hp: 900, attack: 82, armor: 22, reward: 10, drops: ["rareEssence","ancientRelic","demonSigil","monsterCores"], traits: ["dragon","berserk"] }
};

export const BUILDINGS = {
  hall: { name: "主城會館", cost: { gold: 0 }, desc: "村莊核心，提升可建造設施與獵人容量。" },
  exchange: { name: "交易所", cost: { gold: 180, wood: 12 }, desc: "獵人收集的材料可在此轉換為金幣。" },
  bounty: { name: "委託所", cost: { gold: 220, wood: 15 }, desc: "指定獵人完成狩獵委託，領取額外報酬。" },
  restaurant: { name: "餐廳", cost: { gold: 160, wood: 14 }, desc: "供應食物，恢復獵人飢餓值。" },
  tavern: { name: "酒館", cost: { gold: 180, wood: 16 }, desc: "恢復獵人心情，也會吸引新獵人。" },
  inn: { name: "旅館", cost: { gold: 170, wood: 15 }, desc: "獵人休息並恢復精力。" },
  infirmary: { name: "治療所", cost: { gold: 200, wood: 18 }, desc: "治療受傷獵人，避免他們在野外倒下。" },
  training: { name: "修煉場", cost: { gold: 240, wood: 20, stone: 8 }, desc: "提升獵人經驗與戰鬥能力。" },
  academy: { name: "學院", cost: { gold: 300, wood: 20, stone: 15 }, desc: "傳授技能與特性；轉世後可配置特性。" },
  forge: { name: "強化精煉所", cost: { gold: 280, wood: 18, iron: 10 }, desc: "消耗材料強化獵人裝備。" },
  weaponShop: { name: "武器商店", cost: { gold: 230, wood: 18 }, desc: "陳列武器，獵人可自行購買。" },
  armorShop: { name: "防具商店", cost: { gold: 240, wood: 18, iron: 4 }, desc: "提供防具，提升獵人的生存能力。" },
  accessoryShop: { name: "飾品商店", cost: { gold: 250, wood: 18, iron: 5 }, desc: "提供飾品，補強獵人的戰鬥屬性。" },
  potionShop: { name: "藥水商店", cost: { gold: 210, wood: 16 }, desc: "供應治療藥水與冒險補給。" },
  refinery: { name: "精煉廠", cost: { gold: 260, wood: 20, iron: 8 }, desc: "加工狩獵取得的礦石與原料。" },
  processing: { name: "加工坊", cost: { gold: 240, wood: 22, stone: 8 }, desc: "將原始材料加工為建築與製作素材。" },
  alchemist: { name: "煉金工房", cost: { gold: 300, wood: 18, iron: 8 }, desc: "製作藥劑與特殊消耗品。" },
  bank: { name: "銀行", cost: { gold: 320, wood: 22, stone: 12 }, desc: "提供村莊資金管理與長期收益加成。" },
  courage: { name: "勇氣紀念碑", cost: { gold: 280, wood: 20, stone: 18 }, desc: "鼓舞獵人，提升戰鬥士氣。" },
  fountain: { name: "生命之泉", cost: { gold: 300, stone: 24 }, desc: "為村莊帶來生命祝福。" },
  library: { name: "知識圖書館", cost: { gold: 320, wood: 24, stone: 20 }, desc: "保存知識，提供研究與能力增益。" },
  warehouse: { name: "村莊倉庫", cost: { gold: 220, wood: 30, stone: 12 }, desc: "集中存放獵人帶回的素材；每級增加 120 格容量。" }
};

const initialBuildings = Object.fromEntries(Object.keys(BUILDINGS).map(id => [id, { level: id === "hall" || id === "restaurant" || id === "infirmary" || id === "inn" ? 1 : 0 }]));
const initialHunters = [
  makeHunter("艾德", "berserker", "勇敢", 1),
  makeHunter("莉亞", "ranger", "勤勉", 2),
  makeHunter("羅恩", "paladin", "謹慎", 1),
  makeHunter("米菈", "wizard", "樂觀", 1)
];

export function makeHunter(name, classId, personalityName, level = 1) {
  const cls = CLASSES[classId] || CLASSES.berserker;
  const personality = PERSONALITIES.find(p => p.name === personalityName) || PERSONALITIES[0];
  return {
    id: `h-${Math.random().toString(36).slice(2, 9)}`, name, classId, personality: personality.name,
    level, exp: 0, skillPoints: 0, skills: [], equipment: { weapon: null, armor: null, accessory: null }, command: "auto", hp: cls.hp + level * 4, maxHp: cls.hp + level * 4,
    hunger: 88, mood: 86, energy: 92, attack: cls.attack + level * 2, defense: cls.defense + level,
    kills: 0, goldEarned: 0, gear: 0, gearLevel: 0, reincarnations: 0, traitPoints: 0, traits: [],
    x: 150 + Math.random() * 280, y: 185 + Math.random() * 190,
    action: "idle", target: null, cooldown: 0, bounty: false, personalityData: personality
  };
}

export function createZoneMonsters(zoneId = "corruptedForest", difficultyId = "normal") {
  const zone = HUNTING_ZONES[zoneId] || HUNTING_ZONES.corruptedForest;
  const mode = DIFFICULTY_MODES[difficultyId] || DIFFICULTY_MODES.normal;
  return Array.from({ length: 7 }, (_, i) => {
    const hp = Math.round((zone.hp + (i % 3) * Math.round(zone.hp * 0.28)) * mode.hp);
    const elite = i === 6;
    const trait = zone.traits[i % zone.traits.length];
    const boss = i === 6;
    const scale = elite ? 2.2 : 1;
    return {
      id: `m-${zoneId}-${i}`, type: elite ? `精英・${zone.monsterNames[i % zone.monsterNames.length]}` : zone.monsterNames[i % zone.monsterNames.length],
      hp: Math.round(hp * scale), maxHp: Math.round(hp * scale), elite, boss, trait,
      attack: Math.round((zone.attack || zone.hp * .12) * mode.attack * (elite ? 1.55 : 1 + (i % 3) * .08)),
      armor: Math.round(((zone.armor || 0) + (elite ? 4 : 0) + (trait === "armored" ? 5 : 0)) * Math.sqrt(mode.hp)),
      attackCooldown: 0, phase: 1, lastLoot: [], lastKillerId: null, packId: zoneId + "-pack-" + Math.floor(i / 2), packRole: i % 2 === 0 ? "alpha" : "member", x: 700 + (i % 4) * 62, y: 170 + Math.floor(i / 4) * 115, alive: true, respawn: 0
    };
  });
}

export function createInitialState() {
  return {
    day: 1, tick: 0, simulationSpeed: 1, difficultyId: "normal", gold: 900, food: 24, potions: 8, wood: 42, stone: 25, iron: 8,
    leather: 0, essence: 0, herbs: 0, monsterCores: 0, rareEssence: 0, refinedIron: 0, processedGoods: 0, ancientRelic: 0, demonSigil: 0, zoneId: "corruptedForest",
    buildings: structuredClone(initialBuildings), worldGrid: createWorldGrid(), inventory: {}, shopStock:{ironSword:0,hunterBow:0,guardianArmor:0,lifeCharm:0,potion:0}, productionLedger:{refinedIron:0,processedGoods:0,potions:0,itemsMade:0}, research:{}, hunters: structuredClone(initialHunters),
    monsters: createZoneMonsters("corruptedForest", "normal"),
    expedition: null, expeditionHistory: [], combatEvents: [],
    selectedHunterId: initialHunters[0].id, selectedBuildingId: "hall", tab: "hunters", expeditionParty: [], supplyLedger:{foodBought:0,potionsBought:0,goldSpent:0}, logs: ["村長，倖存者已在廢墟中建立臨時營地。", "獵人正在等待你的指示。"],
    ordersCompleted: 0, totalKills: 0, paused: false, lastSaved: Date.now(), offlineReport: null
  };
}

export function getHunterNeeds(hunter, state = null) {
  const services = [
    [hunter.hp / getEffectiveMaxHp(hunter) < getHunterRetreatThreshold(hunter), "治療", "infirmary"],
    [hunter.hunger < 24, "用餐", "restaurant"],
    [hunter.energy < 20, "休息", "inn"],
    [hunter.mood < 22, "放鬆", "tavern"]
  ];
  let blockedNeed = null;
  for (const [needed, label] of services) {
    if (!needed) continue;
    if (!state || canHunterUseService(state,hunter,label)) return label;
    blockedNeed ||= label;
  }
  if(state&&hunter.command==="store"&&Object.values(hunter.bag||{}).some(n=>n>0)&&state.buildings?.warehouse?.level)return "存放戰利品";
  if(state&&hunter.command==="store"&&!Object.values(hunter.bag||{}).some(n=>n>0))hunter.command="auto";
  if(state&&shouldReturnToTrade(hunter,state))return "出售戰利品";
  if(blockedNeed)return "等待補給";
  return "狩獵";
}

export function selectHuntingZone(state, zoneId) {
  const zone = HUNTING_ZONES[zoneId];
  if (!zone) return { ok: false, reason: "找不到這個狩獵區域。" };
  if (state.totalKills < zone.unlockKills) return { ok: false, reason: `需要累計擊敗 ${zone.unlockKills} 隻魔物才能進入。` };
  state.zoneId = zoneId;
  state.monsters = createZoneMonsters(zoneId, state.difficultyId || "normal");
  for (const hunter of state.hunters) { hunter.target = null; if (hunter.hp > 0) hunter.action = "idle"; }
  addLog(state, `隊伍前往「${zone.name}」，遭遇的魔物變得更加強大。`);
  return { ok: true, message: `已前往「${zone.name}」。` };
}

export function gainExperience(hunter, amount) {
  hunter.exp += amount;
  let levels = 0;
  while (hunter.exp >= hunter.level * 45) {
    hunter.exp -= hunter.level * 45;
    hunter.level += 1;
    hunter.skillPoints = (hunter.skillPoints || 0) + 1;
    hunter.maxHp += 5;
    hunter.hp = Math.min(hunter.maxHp, hunter.hp + 12);
    hunter.attack += 2;
    hunter.defense += 1;
    levels++;
  }
  return levels;
}

export function recordMonsterLoot(monster, hunter, item, amount = 1) {
  const result = collectHunterLoot(hunter, item, amount);
  if (result.accepted > 0) {
    monster.lastLoot ||= [];
    const existing = monster.lastLoot.find(drop => drop.item === item);
    if (existing) existing.amount += result.accepted;
    else monster.lastLoot.push({ item, amount: result.accepted });
  }
  return result;
}

export function updateMonsterPhase(state, monster) {
  if (!monster?.boss || !monster.maxHp || monster.hp <= 0) return false;
  const ratio = monster.hp / monster.maxHp;
  const phase = ratio <= 0.30 ? 3 : ratio <= 0.65 ? 2 : 1;
  const current = Number(monster.phase) || 1;
  if (phase <= current) return false;
  monster.phase = phase;
  const nextSpecialDelay = phase === 3 ? 8 : 16;
  if (Number.isFinite(state.tick)) monster.nextSpecialAtTick = state.tick + nextSpecialDelay;
  if (phase === 2) addLog(state, `⚠️ ${monster.type} 進入狂暴第二階段！攻擊威力提升，首領攻勢開始加快！`);
  if (phase === 3) addLog(state, `☠️ ${monster.type} 進入終焉第三階段！首領將連續施展致命攻擊！`);
  return true;
}

export function canAfford(state, cost) {
  return Object.entries(cost).every(([key, value]) => (state[key] || 0) >= value);
}

export function spendResources(state, cost) {
  if (!canAfford(state, cost)) return false;
  for (const [key, value] of Object.entries(cost)) state[key] -= value;
  return true;
}

export function upgradeBuilding(state, id) {
  const building = state.buildings[id];
  const def = BUILDINGS[id];
  if (!building || !def) return { ok: false, reason: "找不到這項設施。" };
  if (building.level === 0) {
    if (id !== "hall" && state.buildings.hall.level < 1) return { ok: false, reason: "請先修復主城會館。" };
    if (!spendResources(state, def.cost)) return { ok: false, reason: "資源不足，無法建造。" };
    if (!state.worldGrid.placements[id]) { const tile = findFreeBuildingTile(state.worldGrid); if (!tile) { for (const [key,value] of Object.entries(def.cost)) state[key] += value; return { ok:false, reason:"村莊沒有足夠空地，請先調整建築位置。" }; } placeBuilding(state.worldGrid,id,tile.x,tile.y); }
    building.level = 1;
    return { ok: true, message: `${def.name}已建成。` };
  }
  const cost = { gold: 140 * building.level, wood: 10 * building.level, stone: id === "hall" ? 8 * building.level : 0 };
  if (!spendResources(state, cost)) return { ok: false, reason: "升級需要更多金幣或材料。" };
  building.level++;
  return { ok: true, message: `${def.name}升級至 Lv.${building.level}。` };
}

export function moveBuilding(state,id,dx,dy) {
  const building=state.buildings?.[id],placement=state.worldGrid?.placements?.[id];
  if(!building||building.level<1||!placement)return {ok:false,reason:"這項建築尚未建造，無法搬移。"};
  const x=placement.x+Math.sign(dx||0),y=placement.y+Math.sign(dy||0);
  const result=placeBuilding(state.worldGrid,id,x,y,placement.width||2,placement.height||2);
  if(!result.ok)return result;
  addLog(state,`${BUILDINGS[id].name}已搬遷至新位置。`);
  return {ok:true,message:`${BUILDINGS[id].name}已搬遷。`};
}

export function recruitHunter(state, name = "新進獵人") {
  const capacity = 4 + state.buildings.hall.level * 2;
  if (state.hunters.length >= capacity) return { ok: false, reason: "村莊獵人名額已滿，請升級主城會館。" };
  if (state.gold < 260) return { ok: false, reason: "招募需要 260 金幣。" };
  state.gold -= 260;
  const classIds = Object.keys(CLASSES);
  const classId = classIds[Math.floor(Math.random() * classIds.length)];
  const personality = PERSONALITIES[Math.floor(Math.random() * PERSONALITIES.length)];
  const hunter = makeHunter(name, classId, personality.name, 1);
  state.hunters.push(hunter);
  return { ok: true, hunter };
}

export function assignBounty(state, hunterId) {
  if (!state.buildings.bounty.level) return { ok: false, reason: "請先建造委託所。" };
  const hunter = state.hunters.find(h => h.id === hunterId);
  if (!hunter) return { ok: false, reason: "找不到這位獵人。" };
  hunter.bounty = !hunter.bounty;
  return { ok: true, message: hunter.bounty ? `已指派 ${hunter.name} 執行委託。` : `已取消 ${hunter.name} 的委託。` };
}

export const HUNTER_TRAITS = {
  power: { name: "強力", desc: "攻擊力 +8%", apply: h => { h.attack = Math.round(h.attack * 1.08); } },
  guard: { name: "堅韌", desc: "防禦力 +8%", apply: h => { h.defense = Math.round(h.defense * 1.08); } },
  vitality: { name: "生命", desc: "最大體力 +10%", apply: h => { h.maxHp = Math.round(h.maxHp * 1.1); h.hp = h.maxHp; } },
  haste: { name: "迅捷", desc: "攻擊間隔縮短（攻擊加成）", apply: h => { h.attack += 3; } },
  fortune: { name: "幸運", desc: "狩獵金幣收益 +10%", apply: h => { h.goldBonus = (h.goldBonus || 0) + 0.1; } },
  appetite: { name: "節制", desc: "飢餓消耗降低", apply: h => { h.hungerEfficiency = (h.hungerEfficiency || 1) * 0.9; } },
  recovery: { name: "再生", desc: "最大體力 +6%", apply: h => { h.maxHp = Math.round(h.maxHp * 1.06); h.hp = h.maxHp; } },
  focus: { name: "專注", desc: "攻擊力 +5%、防禦力 +3%", apply: h => { h.attack = Math.round(h.attack * 1.05); h.defense = Math.round(h.defense * 1.03); } },
  resolve: { name: "意志", desc: "心情下降速度降低", apply: h => { h.moodResistance = (h.moodResistance || 1) * 0.85; } },
  hunter: { name: "獵手本能", desc: "攻擊力 +4%、最大體力 +4%", apply: h => { h.attack = Math.round(h.attack * 1.04); h.maxHp = Math.round(h.maxHp * 1.04); h.hp = h.maxHp; } }
};

export function enhanceHunterGear(state, hunterId) {
  if (!state.buildings.forge.level) return { ok: false, reason: "請先建造強化精煉所。" };
  const hunter = state.hunters.find(h => h.id === hunterId);
  if (!hunter) return { ok: false, reason: "找不到這位獵人。" };
  if (hunter.gearLevel >= 10) return { ok: false, reason: "裝備已達 +10 上限。" };
  const level = hunter.gearLevel || 0;
  const cost = { gold: 100 + level * 75, iron: 2 + Math.floor(level / 2) };
  if (!spendResources(state, cost)) return { ok: false, reason: "精煉需要更多金幣或鐵礦。" };
  const chance = level < 4 ? 1 : Math.max(0.55, 0.88 - (level - 4) * 0.07);
  if (Math.random() > chance) return { ok: true, success: false, message: `${hunter.name} 的裝備精煉失敗，裝備等級不變。` };
  hunter.gearLevel = level + 1;
  hunter.gear = hunter.gearLevel;
  hunter.attack += 2;
  hunter.defense += 1;
  hunter.maxHp += 3;
  hunter.hp = Math.min(hunter.maxHp, hunter.hp + 3);
  return { ok: true, success: true, message: `${hunter.name} 的裝備成功強化至 +${hunter.gearLevel}！` };
}

export function reincarnateHunter(state, hunterId) {
  if (!state.buildings.academy.level) return { ok: false, reason: "請先建造學院。" };
  const hunter = state.hunters.find(h => h.id === hunterId);
  if (!hunter) return { ok: false, reason: "找不到這位獵人。" };
  if (hunter.level < 100) return { ok: false, reason: "獵人必須達到 100 級才能轉世。" };
  if ((hunter.reincarnations || 0) >= 5) return { ok: false, reason: "已達轉世 5 次上限。" };
  hunter.reincarnations = (hunter.reincarnations || 0) + 1;
  hunter.traitPoints = (hunter.traitPoints || 0) + 1;
  hunter.level = 1;
  hunter.exp = 0;
  hunter.maxHp += 10;
  hunter.hp = hunter.maxHp;
  hunter.attack += 4;
  hunter.defense += 3;
  return { ok: true, message: `${hunter.name} 完成第 ${hunter.reincarnations} 次轉世，獲得 1 點特性點數。` };
}

export function learnHunterTrait(state, hunterId, traitId) {
  if (!state.buildings.academy.level) return { ok: false, reason: "請先建造學院。" };
  const hunter = state.hunters.find(h => h.id === hunterId);
  const trait = HUNTER_TRAITS[traitId];
  if (!hunter || !trait) return { ok: false, reason: "獵人或特性不存在。" };
  if ((hunter.traitPoints || 0) < 1) return { ok: false, reason: "沒有可用的特性點數，請先完成轉世。" };
  if ((hunter.traits || []).includes(traitId)) return { ok: false, reason: "這位獵人已學會此特性。" };
  hunter.traitPoints--;
  hunter.traits = [...(hunter.traits || []), traitId];
  trait.apply(hunter);
  return { ok: true, message: `${hunter.name} 學會特性「${trait.name}」。` };
}

export function saveState(state, storage = globalThis.localStorage) {
  if (!storage) return false;
  state.lastSaved = Date.now();
  storage.setItem("hunterEvil.save.v1", JSON.stringify(state));
  return true;
}

export const OFFLINE_PROGRESS_LIMIT_MS = 8 * 60 * 60 * 1000;
export function applyOfflineProgress(state, now = Date.now()) {
  const savedAt = Number(state.lastSaved) || now;
  const elapsedMs = Math.max(0, Math.min(OFFLINE_PROGRESS_LIMIT_MS, now - savedAt));
  const ticks = Math.floor(elapsedMs / 500);
  if (!ticks || state.paused) {
    state.lastSaved = now;
    return { ticks: 0, elapsedMs: 0, killsBefore: state.totalKills || 0, killsAfter: state.totalKills || 0 };
  }
  const killsBefore = state.totalKills || 0;
  for (let i = 0; i < ticks; i++) simulateTick(state);
  const report = { ticks, elapsedMs: ticks * 500, killsBefore, killsAfter: state.totalKills || 0 };
  state.lastSaved = now;
  state.offlineReport = report;
  addLog(state, `離線期間結算：模擬 ${Math.floor(report.elapsedMs / 60000)} 分鐘，擊敗 ${report.killsAfter - report.killsBefore} 隻魔物。`);
  return report;
}

export function loadState(storage = globalThis.localStorage) {
  if (!storage) return null;
  try {
    const raw = storage.getItem("hunterEvil.save.v1");
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.hunters) || !parsed.buildings || !Array.isArray(parsed.monsters)) return null;
    parsed.buildings = { ...structuredClone(initialBuildings), ...parsed.buildings };
    parsed.simulationSpeed = SIMULATION_SPEEDS.includes(Number(parsed.simulationSpeed)) ? Number(parsed.simulationSpeed) : 1;
    parsed.difficultyId = DIFFICULTY_MODES[parsed.difficultyId] ? parsed.difficultyId : "normal";
    ensureHunterProgression(parsed);
    parsed.worldGrid = parsed.worldGrid?.placements ? parsed.worldGrid : createWorldGrid();
    parsed.supplyLedger ||= {foodBought:0,potionsBought:0,goldSpent:0};
    ensureEconomyState(parsed);
    ensureVillageResearch(parsed);
    parsed.expeditionParty ||= [];
    for (const key of ["leather","essence","herbs","monsterCores","rareEssence","refinedIron","processedGoods","ancientRelic","demonSigil"]) parsed[key] ??= 0;
    parsed.zoneId = HUNTING_ZONES[parsed.zoneId] ? parsed.zoneId : "corruptedForest";
    const savedZone = HUNTING_ZONES[parsed.zoneId];
    parsed.monsters.forEach((monster,index)=>{ monster.trait ||= savedZone.traits[index % savedZone.traits.length]; monster.boss ??= !!monster.elite; monster.attack ||= savedZone.attack; monster.armor ??= savedZone.armor; });
    for (const id of Object.keys(BUILDINGS)) parsed.buildings[id] ||= { level: 0 };
    parsed.logs ||= [];
    parsed.tick ||= 0;
    parsed.totalKills ||= 0;
    applyOfflineProgress(parsed);
    return parsed;
  } catch { return null; }
}

export function addLog(state, message) {
  state.logs.unshift(message);
  state.logs = state.logs.slice(0, 7);
}

function moveToward(entity, x, y, speed = 1.25) {
  const dx = x - entity.x, dy = y - entity.y;
  const distance = Math.hypot(dx, dy);
  if (distance < speed + 2) { entity.x = x; entity.y = y; return true; }
  entity.x += dx / distance * speed;
  entity.y += dy / distance * speed;
  return false;
}

function moveHunterToService(hunter, state, need) {
  const building = ({ "治療":"infirmary", "用餐":"restaurant", "休息":"inn", "放鬆":"tavern", "出售戰利品":"exchange", "存放戰利品":"warehouse" })[need];
  if (!state.worldGrid?.placements?.[building]) return false;
  const start = [Math.max(0, Math.min(24, Math.round(hunter.x / 40))), Math.max(0, Math.min(14, Math.round(hunter.y / 40)))];
  const route = findBuildingApproach(state.worldGrid, building, start);
  if (!route?.path?.length) return false;
  const next = route.path[Math.min(1, route.path.length - 1)];
  const targetX = next[0] * 40, targetY = next[1] * 40;
  const arrived = moveToward(hunter, targetX, targetY, 1.45);
  return arrived && route.path.length <= 2;
}

export function simulateTick(state) {
  ensureHunterProgression(state);
  state.combatEvents ||= [];
  if (state.paused) return;
  state.tick++;
  updateExpeditionTick(state);
  if (state.tick % 120 === 0) { state.day++; addLog(state, `第 ${state.day} 日開始，村莊迎來新的黎明。`); }
  if (state.tick % 18 === 0) {
    state.gold += 2 + state.buildings.bank.level * 3 + (state.research?.supplyChain ? 1 : 0);
    if (state.buildings.exchange.level && state.wood >= 3) { state.wood -= 3; state.gold += 9 * state.buildings.exchange.level; }
  }
  if (state.tick % 60 === 0) {
    const production=processVillageProduction(state);
    const training=processTrainingGround(state);
    if(training.trained)addLog(state,`修煉場訓練 ${training.trained} 名獵人，獲得 ${training.exp} 經驗。`);
    const stocked=restockShopStock(state);
    restockVillageSupplies(state);
    if(Object.values(production).some(Boolean))addLog(state,`村莊生產完成：精煉鐵 ${production.refinedIron}、加工品 ${production.processedGoods}、藥水 ${production.potions}。`);
    if(Object.values(stocked).some(Boolean))addLog(state,`商店補貨完成：${Object.entries(stocked).map(([id,n])=>`${SHOP_CATALOG[id]?.name||id} ×${n}`).join("、")}。`);
    if (state.buildings.fountain.level) for (const h of state.hunters) h.hp = Math.min(getEffectiveMaxHp(h), h.hp + 0.35 * state.buildings.fountain.level);
    if (state.buildings.courage.level) for (const h of state.hunters) h.mood = Math.min(100, h.mood + 0.5 * state.buildings.courage.level);
  }

  for (const monster of state.monsters) {
    if (!monster.alive && monster.respawn > 0) {
      monster.respawn--;
      if (monster.respawn === 0) { monster.alive = true; monster.hp = monster.maxHp; monster.phase = 1; monster.lastLoot = []; monster.lastKillerId = null; monster.threatByHunter = {}; monster.attackCount = 0; monster.aggroTargetId = null; monster.packTargetId = null; monster.packAlertUntilTick = 0; monster.behaviorTargetId = null; monster.behaviorState = "patrol"; monster.homeX = monster.x; monster.homeY = monster.y; monster.nextAttackAtTick = state.tick + 8; monster.nextSkillAtTick = state.tick + 18; if(monster.boss)monster.summonPhase=1; }
    }
  }
  const packEvents = advanceMonsterPackTactics(state.monsters, state.tick);
  for (const event of packEvents) addLog(state, "⚠️ 魔物群體 " + event.packId + " 的首領倒下，殘黨陷入狂暴並準備撤退！");
  const summonResult = advanceBossSummons(state.monsters, state.tick);
  if (summonResult.spawned.length) state.monsters.push(...summonResult.spawned);
  for (const event of summonResult.events) {
    if (event.eventType === "summon") {
      state.combatEvents.push(event);
      addLog(state, `☠️ ${event.bossType} 開啟第 ${event.phase} 階段召喚儀式，召來 ${event.count} 隻增援魔物！`);
    }
  }
  const bossAbilityEvents = advanceBossAbilities(state.monsters, state.hunters.filter(h => h.hp > 0 && !isHunterOnExpedition(state, h.id)), state.tick);
  for (const event of bossAbilityEvents) {
    state.combatEvents.push(event);
    if (event.eventType === "boss-telegraph") addLog(state, `⚠️ ${event.bossType} 正在蓄力「${event.name}」！請留意地面警示區域。`);
    if (event.eventType === "boss-impact") addLog(state, `💥 ${event.bossType} 施展「${event.name}」，命中 ${event.results.length} 名獵人，造成 ${event.totalDamage} 點傷害。`);
  }
  if (state.combatEvents.length > 24) state.combatEvents.splice(0, state.combatEvents.length - 24);

  for (const hunter of state.hunters) {
    tickCombatStatuses(hunter);
    if (isHunterOnExpedition(state, hunter.id)) continue;
    hunter.serviceCooldown = Math.max(0, (hunter.serviceCooldown || 0) - 1);
    hunter.cooldown = Math.max(0, hunter.cooldown - 1);
    const hunterSkills = getSkillModifiers(hunter);
    const activeWork = hunter.action === "hunt" || hunter.action === "attack" || hunter.action === "heal" || hunter.action === "eat" || hunter.action === "relax" || hunter.action === "trade" || hunter.action === "store";
    advanceHunterNeeds(hunter,{active:activeWork,combat:hunter.action === "hunt" || hunter.action === "attack",resting:hunter.command === "rest"});
    hunter.energy = Math.min(100, hunter.energy + (getHunterStatModifiers(hunter).energy > 0 && !activeWork ? getHunterStatModifiers(hunter).energy * .02 : 0));
    if (hunter.hp <= 0) { hunter.action = "down"; continue; }
    const support = tickPaladinSupport(hunter, state.hunters);
    if (support) addLog(state, `${hunter.name} 施展聖光守護，治療 ${support.target.name} ${support.heal} 點生命並賦予護盾！`);
    // Resolve boss warnings as movement decisions before a hunter's normal attack.
    const canDodge = ["auto","hunt"].includes(hunter.command) && ["hunt","attack","idle","evade"].includes(hunter.action);
    const evadeOrder = canDodge ? getHunterBossEvadeOrder(hunter,state.monsters,state.tick) : null;
    if (evadeOrder) {
      hunter.action = "evade";
      hunter.bossEvadeUntilTick = evadeOrder.resolveAtTick;
      moveToward(hunter,evadeOrder.point.x,evadeOrder.point.y,4.2);
      continue;
    }
    if (hunter.action === "evade") {
      hunter.action = "hunt";
      hunter.bossEvadeUntilTick = 0;
    }

    if (hunter.command === "rest") { hunter.action = "sleep"; hunter.energy = Math.min(100, hunter.energy + 0.55); hunter.mood = Math.min(100, hunter.mood + 0.035); hunter.hp = Math.min(getEffectiveMaxHp(hunter), hunter.hp + 0.08); continue; }
    if (hunter.command === "donate") { const donation = Math.min(hunter.goldEarned, Math.max(1, Math.floor(hunter.goldEarned * 0.1))); hunter.goldEarned -= donation; state.gold += donation; hunter.command = "auto"; addLog(state, `${hunter.name} 將 ${donation} 金幣捐獻給村莊。`); }
    if (hunter.command === "sell") { const value = hunter.kills * 2; if (value > 0) { state.gold += value; hunter.kills = 0; addLog(state, `${hunter.name} 出售狩獵戰利品，獲得 ${value} 金幣。`); } hunter.command = "auto"; }
    if(state.tick%30===0){
      processHunterShopping(state,hunter);
      // Emergency rations keep hunters alive when the restaurant is unavailable;
      // normal restaurant service still triggers first at the higher hunger threshold.
      if(hunter.hunger<14&&state.food>0){state.food--;hunter.hunger=Math.min(100,hunter.hunger+36);hunter.mood=Math.min(100,hunter.mood+1);addLog(state,`${hunter.name} 領取一份村莊口糧，暫時緩解飢餓。`);}
    }
    const need = getHunterNeeds(hunter, state);
    if (need !== "狩獵") {
      hunter.waitingForService = need === "等待補給" ? getHunterNeeds(hunter,state) : null;
      hunter.action = need === "等待補給" ? "idle" : ({ "治療": "heal", "用餐": "eat", "休息": "sleep", "放鬆": "relax", "出售戰利品":"trade", "存放戰利品":"store" })[need];
      if(need === "等待補給"){hunter.target=null;continue;}
      if (hunter.serviceCooldown > 0) continue;
      const arrived = moveHunterToService(hunter, state, need);
      if (arrived) {
        if(need==="出售戰利品"){const trade=processHunterTrade(state,hunter);if(trade.ok)addLog(state,trade.message);}
        else if(need==="存放戰利品"){const deposit=processHunterDeposit(state,hunter);if(deposit.ok)addLog(state,deposit.message);else if(deposit.reason)addLog(state,deposit.reason);}
        else processHunterService(state,hunter,need);
      }
      continue;
    }

    if (hunter.command === "hunt" || hunter.command === "auto") { /* continue autonomous hunting */ }
    hunter.waitingForService = null;
    const target = selectMonsterTarget(hunter,state.monsters,state.hunters);
    if (!target) { hunter.action = "idle"; continue; }
    hunter.target = target.id;
    const attackRange = getHunterAttackRange(hunter);
    if (Math.hypot(target.x - hunter.x, target.y - hunter.y) > attackRange) {
      hunter.action = "hunt";
      const approach = getPartyFormationPoint(hunter,target,state.hunters);
      moveToward(hunter, approach.x, approach.y, hunter.slowTicks > 0 ? 0.8 : 1.45);
    } else {
      hunter.action = "attack";
      if (hunter.cooldown === 0) {
        const skillMods = getSkillModifiers(hunter);
        const equipmentMods = getEquipmentModifiers(hunter);
        const combat = resolveHunterAttack(hunter, target, state, {attack:skillMods.attack+equipmentMods.attack,hp:skillMods.hp+equipmentMods.hp});
        const lifeFactor = getHunterPerformanceMultiplier(hunter);
        const damage = Math.max(1, Math.round(combat.damage * (1 + skillMods.attack + equipmentMods.attack) * lifeFactor));
        target.hp -= damage;
        recordMonsterThreat(target, hunter, damage);
        updateMonsterPhase(state, target);
        hunter.cooldown = Math.max(1, Math.ceil(combat.cooldown / lifeFactor));
        if (combat.heal > 0) hunter.hp = Math.min(hunter.maxHp, hunter.hp + combat.heal);
        if (combat.log) addLog(state, combat.log);
        if (target.hp <= 0) {
          target.lastKillerId = hunter.id; target.lastLoot = [];
          target.alive = false; target.respawn = target.summoned ? 0 : 24; if(target.summoned)target.summonDeadAtTick=state.tick+12; hunter.kills++; state.totalKills++;
          const mode = DIFFICULTY_MODES[state.difficultyId] || DIFFICULTY_MODES.normal;
          const gold = Math.round((12 + Math.floor(Math.random() * 8)) * mode.reward * (1 + (hunter.goldBonus || 0)));
          const zone = HUNTING_ZONES[state.zoneId] || HUNTING_ZONES.corruptedForest;
          const reward = zone.reward;
          state.gold += Math.round(gold * reward);
          const lootBonus = 1 + skillMods.loot + equipmentMods.loot + getVillageResearchModifiers(state).loot;
          const rarity = rollLootRarity(target, hunter);
          if (rarity === "rare") { recordMonsterLoot(target,hunter,"monsterCores",1);recordMonsterLoot(target,hunter,"rareEssence",1); }
          else if (rarity === "uncommon") recordMonsterLoot(target,hunter,"monsterCores",1);
          const dropChance = {wood:.72,stone:.55,leather:.65,essence:.52,herbs:.45,iron:.35,monsterCores:.18,rareEssence:.09,ancientRelic:.025,demonSigil:.035};
          for (const item of zone.drops) {
            if (Math.random() < Math.min(.95, (dropChance[item] || .2) * lootBonus * mode.drops * (target.boss ? 2.4 : 1))) recordMonsterLoot(target,hunter,item,1);
          }
          hunter.goldEarned += Math.round(gold * reward);
          const levels = gainExperience(hunter, 18);
          if (hunter.bounty) { state.gold += 18; state.ordersCompleted++; }
          addLog(state, `${hunter.name} 擊敗了${target.type}，帶回 ${gold} 金幣與狩獵材料（背包 ${Object.values(hunter.bag||{}).reduce((a,b)=>a+b,0)}/${hunter.bagCapacity||18}）。${levels ? ` ${hunter.name}升至 Lv.${hunter.level}！` : ""}`);
        }
      }
    }
  }
  // Wilderness ecology: monsters patrol their home territory, detect nearby hunters,
  // pursue melee targets, and kite at range instead of remaining as static props.
  for (const monster of state.monsters) {
    if (!monster.alive || monster.hp <= 0) continue;
    const nearbyHunters = state.hunters.filter(h => h.hp > 0 && !isHunterOnExpedition(state, h.id));
    advanceMonsterBehavior(monster, nearbyHunters, state.tick, state.monsters);
  }

  // Monsters act independently of hunter attack events. Each living monster gets
  // one scheduled attack, so a party focus-firing the same target cannot multiply
  // its retaliation count within a single simulation tick.
  for (const monster of state.monsters) {
    if (!monster.alive || monster.hp <= 0) continue;
    const skill = advanceMonsterSkill(monster, state.hunters.filter(h => h.hp > 0 && !isHunterOnExpedition(state, h.id)), state.tick);
    if (skill) {
      for (const hit of skill.results) {
        const target = state.hunters.find(h => h.id === hit.hunterId);
        if (!target || target.hp <= 0) continue;
        target.hp = Math.max(1, target.hp - hit.damage);
        if (hit.status) target[hit.status] = Math.max(target[hit.status] || 0, hit.duration);
        target.mood = Math.max(0, target.mood - (skill.kind === "area" ? 1.2 : .6));
      }
      state.combatEvents.push({ ...skill, eventId: skill.monsterId + ":" + skill.tick + ":" + skill.id });
      if (state.combatEvents.length > 24) state.combatEvents.splice(0, state.combatEvents.length - 24);
      addLog(state, "⚠️ " + skill.monsterType + "施展「" + skill.name + "」，波及 " + skill.results.length + " 名獵人，造成 " + skill.totalDamage + " 點傷害。" + (skill.heal ? " 魔物汲取恢復 " + skill.heal + " HP。" : ""));
    }
    const ratio = monster.hp / Math.max(1, monster.maxHp || monster.hp);
    const phase = monster.boss ? (ratio <= 0.30 ? 3 : ratio <= 0.65 ? 2 : 1) : 1;
    const interval = Math.max(4, getMonsterCombatProfile(monster).interval - (phase===3?2:phase===2?1:0));
    if (state.tick < (monster.nextAttackAtTick || interval)) continue;
    const candidates = state.hunters.filter(h => h.hp > 0 && !isHunterOnExpedition(state, h.id));
    if (!candidates.length) continue;
    const defender = selectMonsterAggroTarget(monster, candidates);
    if (!defender) continue;
    const defenderStats = getHunterStatModifiers(defender);
    if (!Number.isFinite(monster.nextSpecialAtTick)) monster.nextSpecialAtTick = state.tick + (monster.elite ? 24 : 0);
    const incoming = resolveMonsterAttack(monster, defender, { ...defenderStats, tick: state.tick });
    const packDamage = Math.max(1, Math.round(incoming.damage * getPackCombatMultiplier(monster)));
    defender.hp = Math.max(1, defender.hp - packDamage);
    if (incoming.status) defender[incoming.status] = Math.max(defender[incoming.status] || 0, incoming.duration);
    if (incoming.secondaryStatus) defender[incoming.secondaryStatus] = Math.max(defender[incoming.secondaryStatus] || 0, incoming.secondaryDuration);
    defender.mood = Math.max(0, defender.mood - 0.4);
    monster.nextAttackAtTick = state.tick + interval;
    monster.lastAttackTick = state.tick;
    monster.lastAttackedHunterId = defender.id;
    if (incoming.log) addLog(state, `${incoming.log} ${defender.name} 承受了 ${packDamage} 點傷害。`);
  }

}
