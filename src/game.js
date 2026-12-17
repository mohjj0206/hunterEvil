import { createWorldGrid, findBuildingApproach, findFreeBuildingTile, placeBuilding } from "./world-grid.js";
import { ensureHunterProgression, getSkillModifiers, canHunterUseService, processHunterService, restockVillageSupplies, ensureEconomyState, processVillageProduction, restockShopStock, processHunterShopping } from "./systems.js";
import { isHunterOnExpedition, updateExpeditionTick } from "./expedition.js";
import { ensureCombatState, getCombatProfile, resolveHunterAttack, resolveMonsterAttack, rollMonsterLoot } from "./combat.js";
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
  corruptedForest: { name: "腐化森林", difficulty: "普通", unlockKills: 0, monsterNames: ["荒野史萊姆","腐化魔狼"], hp: 42, reward: 1, drops: ["wood","leather"] },
  ashWastes: { name: "灰燼荒原", difficulty: "困難", unlockKills: 30, monsterNames: ["灰燼魔狼","荒原巨蟲"], hp: 78, reward: 1.45, drops: ["leather","essence"] },
  ancientRuins: { name: "古代遺跡", difficulty: "專家", unlockKills: 85, monsterNames: ["遺跡守衛","遠古石像"], hp: 132, reward: 2.1, drops: ["stone","essence","herbs"] },
  demonFrontier: { name: "魔界前線", difficulty: "地獄", unlockKills: 180, monsterNames: ["深淵魔物","魔界騎士"], hp: 220, reward: 3.2, drops: ["essence","iron","leather"] }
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
  library: { name: "知識圖書館", cost: { gold: 320, wood: 24, stone: 20 }, desc: "保存知識，提供研究與能力增益。" }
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

export function createZoneMonsters(zoneId = "corruptedForest") {
  const zone = HUNTING_ZONES[zoneId] || HUNTING_ZONES.corruptedForest;
  return Array.from({ length: 7 }, (_, i) => {
    const hp = zone.hp + (i % 3) * Math.round(zone.hp * 0.28);
    return { id: `m-${zoneId}-${i}`, type: zone.monsterNames[i % zone.monsterNames.length], hp, maxHp: hp,
      x: 700 + (i % 4) * 62, y: 170 + Math.floor(i / 4) * 115, alive: true, respawn: 0 };
  });
}

export function createInitialState() {
  return {
    day: 1, tick: 0, gold: 900, food: 24, potions: 8, wood: 42, stone: 25, iron: 8,
    leather: 0, essence: 0, herbs: 0, refinedIron: 0, processedGoods: 0, zoneId: "corruptedForest",
    buildings: structuredClone(initialBuildings), worldGrid: createWorldGrid(), inventory: {}, shopStock:{ironSword:0,hunterBow:0,guardianArmor:0,lifeCharm:0,potion:0}, productionLedger:{refinedIron:0,processedGoods:0,potions:0,itemsMade:0}, hunters: structuredClone(initialHunters),
    monsters: createZoneMonsters("corruptedForest"),
    expedition: null, expeditionHistory: [],
    selectedHunterId: initialHunters[0].id, selectedBuildingId: "hall", tab: "hunters", expeditionParty: [], supplyLedger:{foodBought:0,potionsBought:0,goldSpent:0}, logs: ["村長，倖存者已在廢墟中建立臨時營地。", "獵人正在等待你的指示。"],
    ordersCompleted: 0, totalKills: 0, paused: false, lastSaved: Date.now(), offlineReport: null
  };
}

export function getHunterNeeds(hunter, state = null) {
  const services = [
    [hunter.hp / hunter.maxHp < 0.38, "治療", "infirmary"],
    [hunter.hunger < 24, "用餐", "restaurant"],
    [hunter.energy < 20, "休息", "inn"],
    [hunter.mood < 22, "放鬆", "tavern"]
  ];
  for (const [needed, label, building] of services) {
    if (!needed) continue;
    if (!state || canHunterUseService(state,hunter,label)) return label;
  }
  return "狩獵";
}

export function selectHuntingZone(state, zoneId) {
  const zone = HUNTING_ZONES[zoneId];
  if (!zone) return { ok: false, reason: "找不到這個狩獵區域。" };
  if (state.totalKills < zone.unlockKills) return { ok: false, reason: `需要累計擊敗 ${zone.unlockKills} 隻魔物才能進入。` };
  state.zoneId = zoneId;
  state.monsters = createZoneMonsters(zoneId);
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
    ensureHunterProgression(parsed);
    parsed.worldGrid = parsed.worldGrid?.placements ? parsed.worldGrid : createWorldGrid();
    parsed.supplyLedger ||= {foodBought:0,potionsBought:0,goldSpent:0};\n    ensureCombatState(parsed);
    ensureEconomyState(parsed);
    parsed.expeditionParty ||= [];
    for (const key of ["leather","essence","herbs","refinedIron","processedGoods"]) parsed[key] ??= 0;
    parsed.zoneId = HUNTING_ZONES[parsed.zoneId] ? parsed.zoneId : "corruptedForest";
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
  const building = ({ "治療":"infirmary", "用餐":"restaurant", "休息":"inn", "放鬆":"tavern" })[need];
  if (!state.worldGrid?.placements?.[building]) return false;
  const start = [Math.max(0, Math.min(24, Math.round(hunter.x / 40))), Math.max(0, Math.min(14, Math.round(hunter.y / 40)))];
  const route = findBuildingApproach(state.worldGrid, building, start);
  if (!route?.path?.length) return false;
  const next = route.path[Math.min(1, route.path.length - 1)];
  const targetX = next[0] * 40, targetY = next[1] * 40;
  const arrived = moveToward(hunter, targetX, targetY, 1.45);
  return arrived && route.path.length <= 2;
}

const LOOT_RARITY_LABEL=id=>({common:"普通",uncommon:"精良",rare:"稀有",epic:"史詩"})[id]||"普通";\n\nexport function simulateTick(state) {
  ensureHunterProgression(state);
  if (state.paused) return;
  state.tick++;
  updateExpeditionTick(state);
  if (state.tick % 120 === 0) { state.day++; addLog(state, `第 ${state.day} 日開始，村莊迎來新的黎明。`); }
  if (state.tick % 18 === 0) {
    state.gold += 2 + state.buildings.bank.level * 3;
    if (state.buildings.exchange.level && state.wood >= 3) { state.wood -= 3; state.gold += 9 * state.buildings.exchange.level; }
  }
  if (state.tick % 60 === 0) {
    if (state.buildings.refinery.level && state.iron >= 2) { state.iron -= 2; state.refinedIron += 1; }
    if (state.buildings.processing.level && state.wood >= 2 && state.stone >= 1) { state.wood -= 2; state.stone -= 1; state.processedGoods += 1; }
    if (state.buildings.alchemist.level && state.herbs >= 1 && state.essence >= 1) { state.herbs -= 1; state.essence -= 1; state.potions += 1; }
    if (state.buildings.fountain.level) for (const h of state.hunters) h.hp = Math.min(h.maxHp, h.hp + 0.35 * state.buildings.fountain.level);
    if (state.buildings.courage.level) for (const h of state.hunters) h.mood = Math.min(100, h.mood + 0.5 * state.buildings.courage.level);
  }

  for (const monster of state.monsters) {
    if (!monster.alive && monster.respawn > 0) {
      monster.respawn--;
      if (monster.respawn === 0) { monster.alive = true; monster.hp = monster.maxHp; }
    }
  }

  for (const hunter of state.hunters) {
    if (isHunterOnExpedition(state, hunter.id)) continue;
    hunter.serviceCooldown = Math.max(0, (hunter.serviceCooldown || 0) - 1);
    hunter.cooldown = Math.max(0, hunter.cooldown - 1);
    const hunterSkills = getSkillModifiers(hunter);
    hunter.energy = Math.max(0, hunter.energy - 0.045 * (1 - hunterSkills.energy));
    if (hunter.action === "hunt" || hunter.action === "attack") hunter.hunger = Math.max(0, hunter.hunger - 0.14);
    if (hunter.hp <= 0) { hunter.action = "down"; continue; }

    if (hunter.command === "rest") { hunter.action = "sleep"; hunter.energy = Math.min(100, hunter.energy + 0.22); hunter.hp = Math.min(hunter.maxHp, hunter.hp + 0.08); continue; }
    if (hunter.command === "donate") { const donation = Math.min(hunter.goldEarned, Math.max(1, Math.floor(hunter.goldEarned * 0.1))); hunter.goldEarned -= donation; state.gold += donation; hunter.command = "auto"; addLog(state, `${hunter.name} 將 ${donation} 金幣捐獻給村莊。`); }
    if (hunter.command === "sell") { const value = hunter.kills * 2; if (value > 0) { state.gold += value; hunter.kills = 0; addLog(state, `${hunter.name} 出售狩獵戰利品，獲得 ${value} 金幣。`); } hunter.command = "auto"; }
    const need = getHunterNeeds(hunter, state);
    if (need !== "狩獵") {
      hunter.action = ({ "治療": "heal", "用餐": "eat", "休息": "sleep", "放鬆": "relax" })[need];
      if (hunter.serviceCooldown > 0) continue;
      const arrived = moveHunterToService(hunter, state, need);
      if (arrived) processHunterService(state, hunter, need);
      continue;
    }

    if (hunter.command === "hunt" || hunter.command === "auto") { /* continue autonomous hunting */ }
    const target = state.monsters.find(m => m.alive);
    if (!target) { hunter.action = "idle"; continue; }
    hunter.target = target.id;
    if (Math.hypot(target.x - hunter.x, target.y - hunter.y) > 38) {
      hunter.action = "hunt";
      moveToward(hunter, target.x - 22 + (hunter.id.charCodeAt(2) % 20), target.y + 12, 1.45);
    } else {
      hunter.action = "attack";
      if (hunter.cooldown === 0) {
        const classMultiplier = ({ berserker: 1.18, ranger: 1.12, paladin: 0.92, wizard: 1.28, darkknight: 1.08 })[hunter.classId] || 1;
        const skillMods = getSkillModifiers(hunter);
        const damage = Math.max(2, Math.round(hunter.attack * (1 + skillMods.attack) * classMultiplier * (hunter.personalityData?.attack || 1)));
        target.hp -= damage;
        hunter.cooldown = 4;
        if (target.hp <= 0) {
          target.alive = false; target.respawn = target.elite?48:24; hunter.kills++; state.totalKills++;
          const gold = Math.round((12 + Math.floor(Math.random() * 8)) * (1 + (hunter.goldBonus || 0)));
          const zone = HUNTING_ZONES[state.zoneId] || HUNTING_ZONES.corruptedForest;
          const reward = zone.reward;
          state.gold += Math.round(gold * reward);
          const lootBonus = 1 + skillMods.loot;
          if (zone.drops.includes("wood")) state.wood += Math.random() < lootBonus ? 1 : 0;
          if (zone.drops.includes("stone") && Math.random() > 0.45 / lootBonus) state.stone += 1;
          if (zone.drops.includes("leather") && Math.random() > 0.35 / lootBonus) state.leather += 1;
          if (zone.drops.includes("essence") && Math.random() > 0.48 / lootBonus) state.essence += 1;
          if (zone.drops.includes("herbs") && Math.random() > 0.55 / lootBonus) state.herbs += 1;
          if (zone.drops.includes("iron") && Math.random() > 0.65 / lootBonus) state.iron += 1;
          hunter.goldEarned += Math.round(gold * reward);
          const levels = gainExperience(hunter, 18);
          if (hunter.bounty) { state.gold += 18; state.ordersCompleted++; }
          addLog(state, `${hunter.name} 擊敗${target.elite?"精英":""}${target.type}，造成 ${damage} 傷害，取得 ${LOOT_RARITY_LABEL(loot.rarity)} 戰利品。${loot.drops.map(d=>`${d.item} ×${d.amount}`).join("、")}${levels ? ` ${hunter.name}升至 Lv.${hunter.level}！` : ""}`);\n          if(combat.ability&&combat.ability!==getCombatProfile(hunter).ability)addLog(state,`${hunter.name} 觸發「${combat.ability}」！`);
        } else if (state.tick % 8 === 0) {
          const classGuard = hunter.classId === "paladin" ? 0.72 : hunter.classId === "darkknight" ? 0.86 : 1;
          const incoming = Math.max(1, (5 - hunter.defense * (1 + hunterSkills.defense) * 0.16) * classGuard);
          hunter.hp = Math.max(1, hunter.hp - incoming);
          if (hunter.classId === "darkknight") hunter.hp = Math.min(hunter.maxHp, hunter.hp + 0.7);
          hunter.mood = Math.max(0, hunter.mood - 0.4);
        }
      }
    }
  }
}  }
  // Monsters retaliate when a hunter enters their engagement radius.
  for(const monster of state.monsters){
    if(!monster.alive)continue;
    monster.attackCooldown=Math.max(0,(monster.attackCooldown||0)-1);
    if(monster.attackCooldown>0)continue;
    const target=state.hunters.filter(h=>h.hp>0&&!isHunterOnExpedition(state,h.id)&&Math.hypot(h.x-monster.x,h.y-monster.y)<58).sort((a,b)=>Math.hypot(a.x-monster.x,a.y-monster.y)-Math.hypot(b.x-monster.x,b.y-monster.y))[0];
    if(!target)continue;
    const damage=resolveMonsterAttack(monster,target);monster.attackCooldown=monster.elite?7:10;
    state.combatLedger.monsterAttacks++;state.combatLedger.damageTaken+=damage;
    target.mood=Math.max(0,target.mood-.25);
    if(target.hp<=0){target.action="down";addLog(state,`${target.name} 被「${monster.type}」擊倒，請盡快安排救援。`);}
  }
}
{ createWorldGrid, findBuildingApproach, findFreeBuildingTile, placeBuilding } from "./world-grid.js";
import { ensureHunterProgression, getSkillModifiers, canHunterUseService, processHunterService, restockVillageSupplies, ensureEconomyState, processVillageProduction, restockShopStock, processHunterShopping } from "./systems.js";
import { isHunterOnExpedition, updateExpeditionTick } from "./expedition.js";
import { ensureCombatState, getCombatProfile, resolveHunterAttack, resolveMonsterAttack, rollMonsterLoot } from "./combat.js";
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
  corruptedForest: { name: "腐化森林", difficulty: "普通", unlockKills: 0, monsterNames: ["荒野史萊姆","腐化魔狼"], hp: 42, reward: 1, drops: ["wood","leather"] },
  ashWastes: { name: "灰燼荒原", difficulty: "困難", unlockKills: 30, monsterNames: ["灰燼魔狼","荒原巨蟲"], hp: 78, reward: 1.45, drops: ["leather","essence"] },
  ancientRuins: { name: "古代遺跡", difficulty: "專家", unlockKills: 85, monsterNames: ["遺跡守衛","遠古石像"], hp: 132, reward: 2.1, drops: ["stone","essence","herbs"] },
  demonFrontier: { name: "魔界前線", difficulty: "地獄", unlockKills: 180, monsterNames: ["深淵魔物","魔界騎士"], hp: 220, reward: 3.2, drops: ["essence","iron","leather"] }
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
  library: { name: "知識圖書館", cost: { gold: 320, wood: 24, stone: 20 }, desc: "保存知識，提供研究與能力增益。" }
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

export function createZoneMonsters(zoneId = "corruptedForest") {
  const zone = HUNTING_ZONES[zoneId] || HUNTING_ZONES.corruptedForest;
  return Array.from({ length: 7 }, (_, i) => {
    const hp = zone.hp + (i % 3) * Math.round(zone.hp * 0.28);
    return { id: `m-${zoneId}-${i}`, type: zone.monsterNames[i % zone.monsterNames.length], hp, maxHp: hp,
      x: 700 + (i % 4) * 62, y: 170 + Math.floor(i / 4) * 115, alive: true, respawn: 0 };
  });
}

export function createInitialState() {
  return {
    day: 1, tick: 0, gold: 900, food: 24, potions: 8, wood: 42, stone: 25, iron: 8,
    leather: 0, essence: 0, herbs: 0, refinedIron: 0, processedGoods: 0, zoneId: "corruptedForest",
    buildings: structuredClone(initialBuildings), worldGrid: createWorldGrid(), inventory: {}, shopStock:{ironSword:0,hunterBow:0,guardianArmor:0,lifeCharm:0,potion:0}, productionLedger:{refinedIron:0,processedGoods:0,potions:0,itemsMade:0}, hunters: structuredClone(initialHunters),
    monsters: createZoneMonsters("corruptedForest"),
    expedition: null, expeditionHistory: [],
    selectedHunterId: initialHunters[0].id, selectedBuildingId: "hall", tab: "hunters", expeditionParty: [], supplyLedger:{foodBought:0,potionsBought:0,goldSpent:0}, logs: ["村長，倖存者已在廢墟中建立臨時營地。", "獵人正在等待你的指示。"],
    ordersCompleted: 0, totalKills: 0, paused: false, lastSaved: Date.now(), offlineReport: null
  };
}

export function getHunterNeeds(hunter, state = null) {
  const services = [
    [hunter.hp / hunter.maxHp < 0.38, "治療", "infirmary"],
    [hunter.hunger < 24, "用餐", "restaurant"],
    [hunter.energy < 20, "休息", "inn"],
    [hunter.mood < 22, "放鬆", "tavern"]
  ];
  for (const [needed, label, building] of services) {
    if (!needed) continue;
    if (!state || canHunterUseService(state,hunter,label)) return label;
  }
  return "狩獵";
}

export function selectHuntingZone(state, zoneId) {
  const zone = HUNTING_ZONES[zoneId];
  if (!zone) return { ok: false, reason: "找不到這個狩獵區域。" };
  if (state.totalKills < zone.unlockKills) return { ok: false, reason: `需要累計擊敗 ${zone.unlockKills} 隻魔物才能進入。` };
  state.zoneId = zoneId;
  state.monsters = createZoneMonsters(zoneId);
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
    ensureHunterProgression(parsed);
    parsed.worldGrid = parsed.worldGrid?.placements ? parsed.worldGrid : createWorldGrid();
    parsed.supplyLedger ||= {foodBought:0,potionsBought:0,goldSpent:0};
    ensureEconomyState(parsed);
    parsed.expeditionParty ||= [];
    for (const key of ["leather","essence","herbs","refinedIron","processedGoods"]) parsed[key] ??= 0;
    parsed.zoneId = HUNTING_ZONES[parsed.zoneId] ? parsed.zoneId : "corruptedForest";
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
  const building = ({ "治療":"infirmary", "用餐":"restaurant", "休息":"inn", "放鬆":"tavern" })[need];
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
  if (state.paused) return;
  state.tick++;
  updateExpeditionTick(state);
  if (state.tick % 120 === 0) { state.day++; addLog(state, `第 ${state.day} 日開始，村莊迎來新的黎明。`); }
  if (state.tick % 18 === 0) {
    state.gold += 2 + state.buildings.bank.level * 3;
    if (state.buildings.exchange.level && state.wood >= 3) { state.wood -= 3; state.gold += 9 * state.buildings.exchange.level; }
  }
  if (state.tick % 60 === 0) {
    if (state.buildings.refinery.level && state.iron >= 2) { state.iron -= 2; state.refinedIron += 1; }
    if (state.buildings.processing.level && state.wood >= 2 && state.stone >= 1) { state.wood -= 2; state.stone -= 1; state.processedGoods += 1; }
    if (state.buildings.alchemist.level && state.herbs >= 1 && state.essence >= 1) { state.herbs -= 1; state.essence -= 1; state.potions += 1; }
    if (state.buildings.fountain.level) for (const h of state.hunters) h.hp = Math.min(h.maxHp, h.hp + 0.35 * state.buildings.fountain.level);
    if (state.buildings.courage.level) for (const h of state.hunters) h.mood = Math.min(100, h.mood + 0.5 * state.buildings.courage.level);
  }

  for (const monster of state.monsters) {
    if (!monster.alive && monster.respawn > 0) {
      monster.respawn--;
      if (monster.respawn === 0) { monster.alive = true; monster.hp = monster.maxHp; }
    }
  }

  for (const hunter of state.hunters) {
    if (isHunterOnExpedition(state, hunter.id)) continue;
    hunter.serviceCooldown = Math.max(0, (hunter.serviceCooldown || 0) - 1);
    hunter.cooldown = Math.max(0, hunter.cooldown - 1);
    const hunterSkills = getSkillModifiers(hunter);
    hunter.energy = Math.max(0, hunter.energy - 0.045 * (1 - hunterSkills.energy));
    if (hunter.action === "hunt" || hunter.action === "attack") hunter.hunger = Math.max(0, hunter.hunger - 0.14);
    if (hunter.hp <= 0) { hunter.action = "down"; continue; }

    if (hunter.command === "rest") { hunter.action = "sleep"; hunter.energy = Math.min(100, hunter.energy + 0.22); hunter.hp = Math.min(hunter.maxHp, hunter.hp + 0.08); continue; }
    if (hunter.command === "donate") { const donation = Math.min(hunter.goldEarned, Math.max(1, Math.floor(hunter.goldEarned * 0.1))); hunter.goldEarned -= donation; state.gold += donation; hunter.command = "auto"; addLog(state, `${hunter.name} 將 ${donation} 金幣捐獻給村莊。`); }
    if (hunter.command === "sell") { const value = hunter.kills * 2; if (value > 0) { state.gold += value; hunter.kills = 0; addLog(state, `${hunter.name} 出售狩獵戰利品，獲得 ${value} 金幣。`); } hunter.command = "auto"; }
    const need = getHunterNeeds(hunter, state);
    if (need !== "狩獵") {
      hunter.action = ({ "治療": "heal", "用餐": "eat", "休息": "sleep", "放鬆": "relax" })[need];
      if (hunter.serviceCooldown > 0) continue;
      const arrived = moveHunterToService(hunter, state, need);
      if (arrived) processHunterService(state, hunter, need);
      continue;
    }

    if (hunter.command === "hunt" || hunter.command === "auto") { /* continue autonomous hunting */ }
    const target = state.monsters.find(m => m.alive);
    if (!target) { hunter.action = "idle"; continue; }
    hunter.target = target.id;
    if (Math.hypot(target.x - hunter.x, target.y - hunter.y) > 38) {
      hunter.action = "hunt";
      moveToward(hunter, target.x - 22 + (hunter.id.charCodeAt(2) % 20), target.y + 12, 1.45);
    } else {
      hunter.action = "attack";
      if (hunter.cooldown === 0) {
        const classMultiplier = ({ berserker: 1.18, ranger: 1.12, paladin: 0.92, wizard: 1.28, darkknight: 1.08 })[hunter.classId] || 1;
        const skillMods = getSkillModifiers(hunter);
        const damage = Math.max(2, Math.round(hunter.attack * (1 + skillMods.attack) * classMultiplier * (hunter.personalityData?.attack || 1)));
        target.hp -= damage;
        hunter.cooldown = 4;
        if (target.hp <= 0) {
          target.alive = false; target.respawn = target.elite?48:24; hunter.kills++; state.totalKills++;
          const gold = Math.round((12 + Math.floor(Math.random() * 8)) * (1 + (hunter.goldBonus || 0)));
          const zone = HUNTING_ZONES[state.zoneId] || HUNTING_ZONES.corruptedForest;
          const reward = zone.reward;
          state.gold += Math.round(gold * reward);
          const lootBonus = 1 + skillMods.loot;
          if (zone.drops.includes("wood")) state.wood += Math.random() < lootBonus ? 1 : 0;
          if (zone.drops.includes("stone") && Math.random() > 0.45 / lootBonus) state.stone += 1;
          if (zone.drops.includes("leather") && Math.random() > 0.35 / lootBonus) state.leather += 1;
          if (zone.drops.includes("essence") && Math.random() > 0.48 / lootBonus) state.essence += 1;
          if (zone.drops.includes("herbs") && Math.random() > 0.55 / lootBonus) state.herbs += 1;
          if (zone.drops.includes("iron") && Math.random() > 0.65 / lootBonus) state.iron += 1;
          hunter.goldEarned += Math.round(gold * reward);
          const levels = gainExperience(hunter, 18);
          if (hunter.bounty) { state.gold += 18; state.ordersCompleted++; }
          addLog(state, `${hunter.name} 擊敗${target.elite?"精英":""}${target.type}，造成 ${damage} 傷害，取得 ${LOOT_RARITY_LABEL(loot.rarity)} 戰利品。${loot.drops.map(d=>`${d.item} ×${d.amount}`).join("、")}${levels ? ` ${hunter.name}升至 Lv.${hunter.level}！` : ""}`);\n          if(combat.ability&&combat.ability!==getCombatProfile(hunter).ability)addLog(state,`${hunter.name} 觸發「${combat.ability}」！`);
        } else if (state.tick % 8 === 0) {
          const classGuard = hunter.classId === "paladin" ? 0.72 : hunter.classId === "darkknight" ? 0.86 : 1;
          const incoming = Math.max(1, (5 - hunter.defense * (1 + hunterSkills.defense) * 0.16) * classGuard);
          hunter.hp = Math.max(1, hunter.hp - incoming);
          if (hunter.classId === "darkknight") hunter.hp = Math.min(hunter.maxHp, hunter.hp + 0.7);
          hunter.mood = Math.max(0, hunter.mood - 0.4);
        }
      }
    }
  }
}
