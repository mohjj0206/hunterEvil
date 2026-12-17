import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { createInitialState, loadState, saveState, getHunterNeeds, gainExperience, canAfford, spendResources, upgradeBuilding, recruitHunter, assignBounty, enhanceHunterGear, reincarnateHunter, learnHunterTrait, HUNTING_ZONES, selectHuntingZone, simulateTick, moveBuilding, createZoneMonsters, setSimulationSpeed, SIMULATION_SPEEDS, DIFFICULTY_MODES, setWorldDifficulty } from "../src/game.js";
import { projectIso } from "../src/render.js";
import { advanceHunterNeeds, getHunterPerformanceMultiplier, getHunterLifeStatus } from "../src/hunter-life.js";
import { getHunterAttackRange, getHunterEngagementPoint, selectMonsterTarget } from "../src/hunter-ai.js";
import { advanceMonsterBehavior, getMonsterBehaviorProfile } from "../src/monster-ai.js";

test("new settlement starts with four hunters and core facilities", () => {
  const state = createInitialState();
  assert.equal(state.hunters.length, 4);
  assert.equal(state.selectedHunterId, state.hunters[0].id);
  assert.equal(state.buildings.hall.level, 1);
  assert.equal(state.buildings.infirmary.level, 1);
});

test("hunter need priority sends critically injured hunters to infirmary", () => {
  const state = createInitialState();
  const hunter = state.hunters[0];
  hunter.hp = 1;
  hunter.hunger = 0;
  assert.equal(getHunterNeeds(hunter), "治療");
  hunter.hp = hunter.maxHp;
  assert.equal(getHunterNeeds(hunter), "用餐");
});

test("experience levels hunters and increases combat stats", () => {
  const hunter = createInitialState().hunters[0];
  const oldAttack = hunter.attack;
  const levels = gainExperience(hunter, 45);
  assert.equal(levels, 1);
  assert.equal(hunter.level, 2);
  assert.equal(hunter.attack, oldAttack + 2);
});

test("resource spending is atomic when funds are insufficient", () => {
  const state = createInitialState();
  const before = state.gold;
  assert.equal(canAfford(state, { gold: before + 1 }), false);
  assert.equal(spendResources(state, { gold: before + 1 }), false);
  assert.equal(state.gold, before);
});

test("buildings can be constructed and upgraded with resources", () => {
  const state = createInitialState();
  const built = upgradeBuilding(state, "bounty");
  assert.equal(built.ok, true);
  assert.equal(state.buildings.bounty.level, 1);
  const upgraded = upgradeBuilding(state, "bounty");
  assert.equal(upgraded.ok, true);
  assert.equal(state.buildings.bounty.level, 2);
});

test("recruitment spends gold and adds a hunter", () => {
  const state = createInitialState();
  const before = state.hunters.length;
  const result = recruitHunter(state);
  assert.equal(result.ok, true);
  assert.equal(state.hunters.length, before + 1);
  assert.equal(state.gold, 640);
});

test("bounty assignment requires a bounty office", () => {
  const state = createInitialState();
  const hunter = state.hunters[0];
  assert.equal(assignBounty(state, hunter.id).ok, false);
  state.buildings.bounty.level = 1;
  assert.equal(assignBounty(state, hunter.id).ok, true);
  assert.equal(hunter.bounty, true);
});

test("gear enhancement requires the forge and improves hunter combat stats", () => {
  const state = createInitialState();
  const hunter = state.hunters[0];
  state.buildings.forge.level = 1;
  const attack = hunter.attack;
  const result = enhanceHunterGear(state, hunter.id);
  assert.equal(result.ok, true);
  assert.equal(result.success, true);
  assert.equal(hunter.gearLevel, 1);
  assert.equal(hunter.attack, attack + 2);
});

test("reincarnation resets level and grants a trait point", () => {
  const state = createInitialState();
  const hunter = state.hunters[0];
  state.buildings.academy.level = 1;
  hunter.level = 100;
  const result = reincarnateHunter(state, hunter.id);
  assert.equal(result.ok, true);
  assert.equal(hunter.level, 1);
  assert.equal(hunter.reincarnations, 1);
  assert.equal(hunter.traitPoints, 1);
});

test("academy consumes trait points and applies a permanent trait", () => {
  const state = createInitialState();
  const hunter = state.hunters[0];
  state.buildings.academy.level = 1;
  hunter.traitPoints = 1;
  const attack = hunter.attack;
  const result = learnHunterTrait(state, hunter.id, "power");
  assert.equal(result.ok, true);
  assert.equal(hunter.traitPoints, 0);
  assert.deepEqual(hunter.traits, ["power"]);
  assert.ok(hunter.attack > attack);
});

test("reference town catalogue includes the full service, production, shop and buff groups", () => {
  const state = createInitialState();
  for (const id of ["armorShop","accessoryShop","potionShop","refinery","processing","alchemist","bank","courage","fountain","library"]) {
    assert.ok(state.buildings[id], `missing building: ${id}`);
    assert.equal(state.buildings[id].level, 0);
  }
});

test("isometric projection maps neighboring grid tiles onto a diamond plane", () => {
  const origin = projectIso(12, 7);
  const east = projectIso(13, 7);
  const south = projectIso(12, 8);
  assert.deepEqual(origin, { x: 480, y: 270 });
  assert.equal(east.x - origin.x, 28);
  assert.equal(east.y - origin.y, 14);
  assert.equal(south.x - origin.x, -28);
  assert.equal(south.y - origin.y, 14);
});

test("old browser saves are migrated with newly introduced town facilities", () => {
  const state = createInitialState();
  const oldSave = { ...state, buildings: { hall: { level: 2 }, restaurant: { level: 1 } } };
  const storage = { getItem: () => JSON.stringify(oldSave) };
  const migrated = loadState(storage);
  assert.equal(migrated.buildings.hall.level, 2);
  assert.equal(migrated.buildings.restaurant.level, 1);
  assert.equal(migrated.buildings.library.level, 0);
});

test("hunting zones unlock by kill progression and replace the monster roster", () => {
  const state = createInitialState();
  assert.equal(selectHuntingZone(state, "ashWastes").ok, false);
  state.totalKills = HUNTING_ZONES.ashWastes.unlockKills;
  const result = selectHuntingZone(state, "ashWastes");
  assert.equal(result.ok, true); assert.equal(state.zoneId, "ashWastes");
  assert.ok(state.monsters.every(m => m.hp >= HUNTING_ZONES.ashWastes.hp));
  assert.ok(state.monsters.some(m => m.type === "灰燼魔狼" || m.type === "荒原巨蟲"));
});

test("hunters wait safely when a needed service building has not been built", () => {
  const state = createInitialState(), hunter = state.hunters[0];
  hunter.mood = 0; assert.equal(getHunterNeeds(hunter, state), "等待補給");
  state.buildings.tavern.level = 1; assert.equal(getHunterNeeds(hunter, state), "放鬆");
});

test("production facilities convert stored resources into processed goods and potions", () => {
  const state = createInitialState();
  state.buildings.refinery.level = 1; state.buildings.processing.level = 1; state.buildings.alchemist.level = 1;
  state.iron = 4; state.wood = 4; state.stone = 2; state.herbs = 2; state.essence = 2;
  state.hunters.forEach(h => h.hp = 0);
  for (let i=0;i<60;i++) simulateTick(state);
  assert.equal(state.refinedIron, 1); assert.equal(state.processedGoods, 1);
  assert.equal(state.potions, 9); assert.equal(state.iron, 2);
});

test("bank and village buff buildings have active simulation effects", () => {
  const state = createInitialState();
  state.buildings.bank.level = 1; state.buildings.fountain.level = 1; state.buildings.courage.level = 1;
  state.hunters.forEach(h => h.hp = 0);
  state.monsters = []; // isolate passive village regeneration from wilderness combat
  const hunter = state.hunters[0]; hunter.hp = 50; hunter.mood = 50;
  const gold = state.gold;
  for (let i=0;i<60;i++) simulateTick(state);
  assert.ok(state.gold > gold); assert.ok(hunter.hp > 50); assert.ok(hunter.mood > 50);
});

import { craftGear, equipGear, learnClassSkill, setHunterCommand, ensureHunterProgression } from "../src/systems.js";
test("gear recipes consume exact resources and equipment changes hunter stats",()=>{const s=createInitialState();ensureHunterProgression(s);s.buildings.forge.level=1;s.gold=500;s.iron=5;s.refinedIron=2;const h=s.hunters[0],attack=h.attack;assert.equal(craftGear(s,"ironSword").ok,true);assert.equal(s.iron,2);assert.equal(equipGear(s,h.id,"ironSword").ok,true);assert.equal(h.attack,attack+8);});
test("class skill points are granted on level-up and spent on class skills",()=>{const s=createInitialState(),target=s.hunters[0];assert.equal(gainExperience(target,45),1);assert.equal(target.skillPoints,1);assert.equal(learnClassSkill(s,target.id,"rage").ok,true);assert.equal(target.skills.includes("rage"),true);assert.equal(learnClassSkill(s,target.id,"precision").ok,false);});
test("hunter commands can pause hunting, sell drops, and protect the last villager",()=>{const s=createInitialState(),h=s.hunters[0];h.kills=10;assert.equal(setHunterCommand(s,h.id,"rest").ok,true);assert.equal(h.command,"rest");const gold=s.gold;assert.equal(setHunterCommand(s,h.id,"sell").ok,true);simulateTick(s);assert.equal(s.gold,gold+20);for(const x of [...s.hunters.slice(1)])setHunterCommand(s,x.id,"dismiss");assert.equal(setHunterCommand(s,h.id,"dismiss").ok,false);});
test("old saves receive defaults for the hunter progression systems",()=>{const s=createInitialState();delete s.inventory;delete s.hunters[0].equipment;ensureHunterProgression(s);assert.deepEqual(s.hunters[0].equipment,{weapon:null,armor:null,accessory:null});assert.deepEqual(s.inventory,{});});

test("expedition requires three unique living hunters and kill progression unlock",()=>{
 const s=createInitialState(),ids=s.hunters.slice(0,3).map(h=>h.id);
 assert.equal(startExpedition(s,"shadowMine",ids).ok,false);
 s.totalKills=EXPEDITIONS.shadowMine.unlockKills;
 assert.equal(startExpedition(s,"shadowMine",[ids[0],ids[0],ids[2]]).ok,false);
 assert.equal(startExpedition(s,"shadowMine",ids).ok,true);
 assert.equal(isHunterOnExpedition(s,ids[0]),true);
});
test("expedition victory defeats boss, rewards resources, and grants party experience",()=>{
 const s=createInitialState(),ids=s.hunters.slice(0,3).map(h=>h.id);
 s.totalKills=EXPEDITIONS.shadowMine.unlockKills;
 assert.equal(startExpedition(s,"shadowMine",ids).ok,true);
 const before=s.gold,level=s.hunters[0].level;
 s.expedition.bossHp=1;
 updateExpeditionTick(s);
 assert.equal(s.expedition,null);
 assert.equal(s.expeditionHistory[0].won,true);
 assert.equal(s.gold,before+EXPEDITIONS.shadowMine.rewards.gold);
 assert.ok(s.hunters[0].exp>0||s.hunters[0].level>level);
});
test("expedition party is removed from ordinary hunting until the run ends",()=>{
 const s=createInitialState(),ids=s.hunters.slice(0,3).map(h=>h.id);
 s.totalKills=180;startExpedition(s,"shadowMine",ids);
 const before=s.hunters[0].kills;
 simulateTick(s);
 assert.equal(s.hunters[0].kills,before);
 assert.equal(isHunterOnExpedition(s,ids[1]),true);
});
test("expedition fails when the full party is defeated and records the attempt",()=>{
 const s=createInitialState(),ids=s.hunters.slice(0,3).map(h=>h.id);
 s.totalKills=180;startExpedition(s,"shadowMine",ids);
 s.hunters.slice(0,3).forEach(h=>h.hp=0);
 updateExpeditionTick(s);
 assert.equal(s.expedition,null);
 assert.equal(s.expeditionHistory[0].won,false);
});

import { applyOfflineProgress, OFFLINE_PROGRESS_LIMIT_MS } from "../src/game.js";
test("offline settlement advances simulation from the last save and records a summary",()=>{
 const s=createInitialState();s.lastSaved=100000;s.gold=100;
 const report=applyOfflineProgress(s,101000);
 assert.equal(report.ticks,2);assert.equal(s.tick,2);assert.equal(s.lastSaved,101000);
 assert.equal(s.offlineReport.killsBefore,0);
});
test("offline settlement is capped at eight hours and paused saves do not advance",()=>{
 const s=createInitialState();s.lastSaved=1000;
 const report=applyOfflineProgress(s,1000+OFFLINE_PROGRESS_LIMIT_MS+60000);
 assert.equal(report.ticks,OFFLINE_PROGRESS_LIMIT_MS/500);
 const paused=createInitialState();paused.paused=true;paused.lastSaved=1000;
 assert.equal(applyOfflineProgress(paused,2000).ticks,0);assert.equal(paused.tick,0);
});

test("save operation refreshes the offline checkpoint",()=>{
 const s=createInitialState(),store={value:null,setItem(key,value){this.value=JSON.parse(value);}};
 s.lastSaved=1;
 assert.equal(saveState(s,store),true);
 assert.ok(store.value.lastSaved>1);assert.equal(s.lastSaved,store.value.lastSaved);
});

import { findBuildingApproach, findFreeBuildingTile, createWorldGrid, placeBuilding } from "../src/world-grid.js";
test("building construction reserves a real free 2x2 tile and rejects overlap",()=>{
 const s=createInitialState();const result=upgradeBuilding(s,"tavern");assert.equal(result.ok,true);
 const p=s.worldGrid.placements.tavern;assert.ok(p);assert.equal(p.width,2);
 assert.equal(placeBuilding(s.worldGrid,"testOverlap",p.x,p.y).ok,false);
 assert.ok(findFreeBuildingTile(createWorldGrid()));
});
test("grid pathfinding returns a walkable route to an adjacent service tile",()=>{
 const grid=createWorldGrid();const route=findBuildingApproach(grid,"restaurant",[0,0]);
 assert.ok(route);assert.ok(route.path.length>1);
 const end=route.path.at(-1),building=grid.placements.restaurant;
 assert.ok(end[0]===building.x-1||end[0]===building.x+2||end[1]===building.y-1||end[1]===building.y+2);
});
test("equipment replacement removes old bonuses before applying the new item",()=>{
 const s=createInitialState();s.buildings.forge.level=1;s.inventory.ironSword=1;s.inventory.hunterBow=1;
 const h=s.hunters[0],base=h.attack;
 assert.equal(equipGear(s,h.id,"ironSword").ok,true);assert.equal(h.attack,base+8);
 assert.equal(equipGear(s,h.id,"hunterBow").ok,true);assert.equal(h.attack,base+10);
 assert.equal(s.inventory.ironSword,1);
});
test("hunter sell and donate commands are processed by the simulation instead of trapping hunting AI",()=>{
 const s=createInitialState(),h=s.hunters[0];h.kills=5;h.goldEarned=100;
 assert.equal(setHunterCommand(s,h.id,"sell").ok,true);for(let i=0;i<2;i++)simulateTick(s);
 assert.equal(h.kills,0);assert.equal(h.command,"auto");
 assert.equal(setHunterCommand(s,h.id,"donate").ok,true);const gold=s.gold;simulateTick(s);
 assert.ok(s.gold>gold);assert.equal(h.command,"auto");
});

import { canHunterUseService, processHunterService, restockVillageSupplies, processHunterDeposit, getVillageStorageCapacity, getVillageStorageUsed } from "../src/systems.js";
import { assignBounty as assignBountyAgain, enhanceHunterGear as enhanceGearAgain, reincarnateHunter as reincarnateAgain, learnHunterTrait as learnTraitAgain } from "../src/game.js";
test("hunter service visits charge the correct village resources and restore needs in one transaction",()=>{
 const s=createInitialState(),h=s.hunters[0];s.buildings.restaurant.level=1;s.food=2;s.gold=20;h.hunger=10;
 assert.equal(canHunterUseService(s,h,"用餐"),true);
 const result=processHunterService(s,h,"用餐");
 assert.equal(result.ok,true);assert.equal(s.food,1);assert.equal(s.gold,17);assert.equal(h.hunger,58);assert.equal(h.serviceCooldown,100);
});
test("service access is denied when facility stock or hunter funds are insufficient",()=>{
 const s=createInitialState(),h=s.hunters[0];s.food=0;h.hunger=1;
 assert.equal(canHunterUseService(s,h,"用餐"),false);
 s.food=1;s.gold=0;assert.equal(canHunterUseService(s,h,"用餐"),false);
});
test("automatic supply procurement buys food and potions only when their matching shops exist",()=>{
 const s=createInitialState();s.gold=100;s.food=0;s.potions=0;s.buildings.restaurant.level=0;s.buildings.potionShop.level=0;
 restockVillageSupplies(s);assert.equal(s.food,0);assert.equal(s.potions,0);
 s.buildings.restaurant.level=1;s.buildings.potionShop.level=1;
 restockVillageSupplies(s);assert.ok(s.food>0);assert.equal(s.potions,3);assert.ok(s.supplyLedger.goldSpent>0);
});
test("hunter service simulation performs a paid meal and then resumes autonomous behavior",()=>{
 const s=createInitialState(),h=s.hunters[0];s.buildings.restaurant.level=1;s.food=10;s.gold=50;h.hunger=10;h.x=9*40;h.y=3*40;
 for(let i=0;i<2;i++)simulateTick(s);
 assert.ok(h.hunger>10);assert.equal(s.food,9);assert.ok(h.serviceCooldown>0);
});
test("bounty, gear enhancement, reincarnation and trait actions remain callable",()=>{
 const s=createInitialState(),h=s.hunters[0];s.buildings.bounty.level=1;s.buildings.forge.level=1;s.buildings.academy.level=1;
 assert.equal(assignBountyAgain(s,h.id).ok,true);
 assert.equal(enhanceGearAgain(s,h.id).ok,true);
 h.level=100;assert.equal(reincarnateAgain(s,h.id).ok,true);
 assert.equal(learnTraitAgain(s,h.id,"power").ok,true);
});


import {ensureEconomyState,processVillageProduction,restockShopStock,processHunterShopping,SHOP_CATALOG} from "../src/systems.js";
test("production buildings consume the correct raw materials and record refined goods",()=>{
 const s=createInitialState();s.buildings.refinery.level=2;s.buildings.processing.level=1;s.buildings.alchemist.level=1;
 s.iron=4;s.wood=2;s.stone=1;s.herbs=1;s.essence=1;
 const made=processVillageProduction(s);
 assert.deepEqual(made,{refinedIron:2,processedGoods:1,potions:1});
 assert.equal(s.iron,0);assert.equal(s.wood,0);assert.equal(s.stone,0);
 assert.equal(s.refinedIron,2);assert.equal(s.processedGoods,1);assert.equal(s.potions,9);
 assert.equal(s.productionLedger.refinedIron,2);
});
test("shops manufacture stock from village materials and respect building capacity",()=>{
 const s=createInitialState();s.buildings.weaponShop.level=1;s.buildings.armorShop.level=1;s.buildings.accessoryShop.level=1;s.buildings.potionShop.level=1;
 s.iron=5;s.wood=4;s.leather=2;s.essence=1;s.potions=4;
 const made=restockShopStock(s);
 assert.equal(s.shopStock.ironSword,2);assert.equal(s.shopStock.hunterBow,2);
 assert.equal(s.shopStock.guardianArmor,1);assert.equal(s.shopStock.lifeCharm,1);
 assert.equal(s.shopStock.potion,2);assert.equal(s.potions,2);
 assert.equal(made.ironSword,2);assert.equal(made.hunterBow,2);assert.equal(made.potion,2);
});
test("hunters automatically buy class-appropriate gear and healing potions from available shops",()=>{
 const s=createInitialState(),h=s.hunters[0];ensureEconomyState(s);
 s.gold=1000;s.buildings.weaponShop.level=1;s.buildings.armorShop.level=1;s.buildings.accessoryShop.level=1;
 s.shopStock.ironSword=1;s.shopStock.guardianArmor=1;s.shopStock.lifeCharm=1;s.shopStock.potion=1;
 h.hp=Math.round(h.maxHp*.4);
 const result=processHunterShopping(s,h);
 assert.ok(result.bought.includes("potion"));assert.ok(result.bought.includes("ironSword"));
 assert.ok(result.bought.includes("guardianArmor"));assert.ok(result.bought.includes("lifeCharm"));
 assert.equal(h.equipment.weapon,"ironSword");assert.equal(h.equipment.armor,"guardianArmor");
 assert.equal(h.equipment.accessory,"lifeCharm");assert.equal(s.shopStock.potion,0);
 assert.ok(h.hp>Math.round(h.maxHp*.4));
});
test("old saves receive production and shop stock ledgers without resetting player inventory",()=>{
 const s=createInitialState();delete s.shopStock;delete s.productionLedger;s.iron=7;s.inventory={ironSword:2};
 ensureEconomyState(s);assert.equal(s.iron,7);assert.equal(s.inventory.ironSword,2);
 assert.equal(s.shopStock.ironSword,0);assert.equal(s.productionLedger.itemsMade,0);
});

import {CLASS_COMBAT,resolveHunterAttack,resolveMonsterAttack,tickCombatStatuses,rollLootRarity,getMonsterCombatProfile} from "../src/combat.js";
test("five classes have unique combat passives and ranger critical cadence",()=>{const s=createInitialState(),h=s.hunters.find(x=>x.classId==="ranger"),m={id:"m",hp:500,armor:0};const hits=[];for(let i=0;i<4;i++)hits.push(resolveHunterAttack(h,m,s).damage);assert.ok(hits[3]>hits[0]);assert.equal(h.combatCounters.crits,1);assert.equal(Object.keys(CLASS_COMBAT).length,5);});
test("berserker rage, paladin shield and dark knight life steal activate",()=>{const s=createInitialState(),m={id:"m",hp:500,armor:0};const b=s.hunters.find(h=>h.classId==="berserker");b.hp=1;assert.ok(resolveHunterAttack(b,m,s).damage>b.attack);const p=s.hunters.find(h=>h.classId==="paladin");for(let i=0;i<5;i++)resolveHunterAttack(p,m,s);assert.ok(p.shieldTicks>0);const d=s.hunters[0];d.classId="darkknight";assert.ok(resolveHunterAttack(d,m,s).heal>0);});
test("wizard arcane chain damages another living monster",()=>{const s=createInitialState(),w=s.hunters.find(h=>h.classId==="wizard"),m={id:"a",hp:500,armor:0},other={id:"b",hp:500,alive:true};s.monsters=[m,other];for(let i=0;i<5;i++)resolveHunterAttack(w,m,s);assert.ok(other.hp<500);});
test("elite monster special attacks apply bleeding and rare loot can be rolled",()=>{const s=createInitialState(),h=s.hunters[0],m={elite:true,attack:20,attackCooldown:0,type:"精英"};const r=resolveMonsterAttack(m,h);assert.equal(r.status,"bleedTicks");h.bleedTicks=2;const hp=h.hp;tickCombatStatuses(h);assert.equal(h.hp,hp-1);const old=Math.random;Math.random=()=>0;try{assert.equal(rollLootRarity(m,h),"rare");}finally{Math.random=old;}});
test("building relocation moves a building while preventing overlap and out-of-bounds placement",()=>{const s=createInitialState(),p={...s.worldGrid.placements.hall};const moved=moveBuilding(s,"hall",1,0);assert.equal(moved.ok,true);assert.equal(s.worldGrid.placements.hall.x,p.x+1);assert.equal(moveBuilding(s,"hall",1,0).ok,true);const collision=moveBuilding(s,"hall",1,0);assert.equal(collision.ok,false);s.worldGrid.placements.hall.x=24;const out=moveBuilding(s,"hall",1,0);assert.equal(out.ok,false);});
test("village production converts raw resources into refined goods and potions",()=>{const s=createInitialState();s.buildings.refinery.level=2;s.buildings.processing.level=1;s.buildings.alchemist.level=1;s.iron=6;s.wood=4;s.stone=2;s.herbs=2;s.essence=2;const made=processVillageProduction(s);assert.deepEqual(made,{refinedIron:2,processedGoods:1,potions:1});assert.equal(s.iron,2);assert.equal(s.refinedIron,2);assert.equal(s.processedGoods,1);assert.equal(s.potions,9);});
test("shop production respects building level capacity and consumes recipe resources",()=>{const s=createInitialState();s.buildings.weaponShop.level=1;s.iron=4;s.wood=0;s.leather=0;const made=restockShopStock(s);assert.equal(s.shopStock.ironSword,2);assert.equal(s.shopStock.hunterBow,0);assert.equal(made.ironSword,2);assert.equal(s.iron,2);assert.equal(SHOP_CATALOG.ironSword.price,150);});
test("simulation invokes the village production chain on its scheduled cycle",()=>{const s=createInitialState();s.buildings.refinery.level=1;s.iron=4;s.tick=59;simulateTick(s);assert.equal(s.refinedIron,1);assert.equal(s.iron,2);});

import { getHunterCombatReadiness, getHunterBagWeight } from "../src/hunter-ai.js";
test("eight hunting regions form a long-term kill progression with distinct drops and enemy traits",()=>{
 const s=createInitialState();
 assert.equal(Object.keys(HUNTING_ZONES).length,8);
 for(const [id,z] of Object.entries(HUNTING_ZONES)){
   const monsters=createZoneMonsters(id);
   assert.equal(monsters.length,7);assert.ok(monsters.every(m=>m.hp>0&&m.attack>0&&m.trait));
   assert.ok(monsters[6].boss&&monsters[6].elite);
   assert.ok(z.drops.length>=2);
 }
 assert.equal(selectHuntingZone(s,"dragonGrave").ok,false);
 s.totalKills=1100;assert.equal(selectHuntingZone(s,"dragonGrave").ok,true);
});
test("monster archetypes apply poison, curse and frost control effects",()=>{
 const h={hp:100,energy:50,mood:50,defense:5,classId:"berserker"};
 for(const trait of ["poison","curse","frost"]){
   const m={elite:true,trait,attack:20,attackCooldown:1,type:trait};
   const r=resolveMonsterAttack(m,h);assert.ok(r.secondaryStatus);
   h[r.secondaryStatus]=r.secondaryDuration;
 }
 const hp=h.hp;tickCombatStatuses(h);assert.ok(h.hp<hp);assert.ok(h.energy<50);assert.ok(h.mood<50);
});
test("hunter combat readiness respects personality retreat and boss danger",()=>{
 const h={hp:40,maxHp:100,energy:80,personality:"謹慎",bag:{wood:3,iron:2},bagCapacity:10};
 assert.equal(getHunterCombatReadiness(h,{boss:true}),"retreat");
 assert.equal(getHunterBagWeight(h),5);
 h.hp=90;assert.equal(getHunterCombatReadiness(h,{boss:true}),"ready");
});

import { SKILL_TREES, learnHunterTreeSkill, getSkillModifiers, reforgeHunterEquipment, getEquipmentModifiers } from "../src/systems.js";
test("class skill trees enforce level, prerequisite and skill point gates",()=>{
 const s=createInitialState(),h=s.hunters.find(x=>x.classId==="berserker");
 h.level=30;h.skillPoints=3;
 assert.equal(learnHunterTreeSkill(s,h.id,"executioner").ok,false);
 assert.equal(learnHunterTreeSkill(s,h.id,"blood_oath").ok,true);
 assert.equal(learnHunterTreeSkill(s,h.id,"war_cry").ok,true);
 assert.equal(learnHunterTreeSkill(s,h.id,"executioner").ok,true);
 assert.equal(h.skillPoints,0);
 const mods=getSkillModifiers(h);
 assert.ok(mods.attack>=.339);
 assert.equal(SKILL_TREES.berserker.length,3);
});
test("equipment reforging consumes rare materials and stores a persistent quality affix",()=>{
 const s=createInitialState(),h=s.hunters[0];
 s.buildings.forge.level=1;s.gold=500;s.monsterCores=2;s.rareEssence=1;
 h.equipment.weapon="ironSword";
 const old=Math.random;Math.random=()=>0;
 try{
  const result=reforgeHunterEquipment(s,h.id,"weapon");
  assert.equal(result.ok,true);
  assert.equal(result.data.quality,"common");
  assert.equal(h.equipmentAffixes.weapon.affix,"might");
  assert.equal(s.gold,180);assert.equal(s.monsterCores,0);assert.equal(s.rareEssence,0);
 }finally{Math.random=old;}
 const mods=getEquipmentModifiers(h);
 assert.ok(mods.attack>0);
 assert.equal(reforgeHunterEquipment(s,h.id,"armor").ok,false);
});
test("equipment reforging rejects attempts without the forge or required materials",()=>{
 const s=createInitialState(),h=s.hunters[0];h.equipment.weapon="ironSword";
 assert.equal(reforgeHunterEquipment(s,h.id,"weapon").ok,false);
 s.buildings.forge.level=1;s.gold=1000;
 assert.equal(reforgeHunterEquipment(s,h.id,"weapon").ok,false);
});

import { VILLAGE_RESEARCH, researchVillage, getVillageResearchModifiers, processTrainingGround } from "../src/systems.js";
test("library research enforces prerequisites and permanently applies live village modifiers",()=>{
 const s=createInitialState();s.buildings.library.level=1;s.gold=5000;s.essence=30;s.processedGoods=20;s.monsterCores=10;s.rareEssence=10;
 assert.equal(researchVillage(s,"supplyChain").ok,false);
 assert.equal(researchVillage(s,"fieldManual").ok,true);
 assert.equal(researchVillage(s,"supplyChain").ok,true);
 assert.equal(researchVillage(s,"monsterLore").ok,true);
 const mods=getVillageResearchModifiers(s);
 assert.equal(mods.productionBatches,1);assert.equal(mods.trainingExp,.35);assert.equal(mods.loot,.12);
 assert.equal(researchVillage(s,"fieldManual").ok,false);
 assert.equal(Object.keys(VILLAGE_RESEARCH).length,6);
});
test("training ground grants experience and research boosts the training reward",()=>{
 const s=createInitialState(),h=s.hunters[0];s.buildings.training.level=2;
 const before=h.exp;const base=processTrainingGround(s);
 assert.equal(base.trained,s.hunters.length);assert.equal(base.exp,s.hunters.length*8);assert.ok(h.exp>before);
 s.buildings.library.level=1;s.gold=5000;s.essence=20;researchVillage(s,"fieldManual");
 const boosted=processTrainingGround(s);assert.equal(boosted.exp,s.hunters.length*11);
});
test("supply-chain and alchemy research increase actual production output",()=>{
 const s=createInitialState();s.buildings.library.level=1;s.buildings.refinery.level=1;s.buildings.alchemist.level=1;
 s.iron=8;s.herbs=4;s.essence=20;s.processedGoods=2;s.monsterCores=2;s.gold=5000;s.rareEssence=5;
 assert.equal(researchVillage(s,"fieldManual").ok,true);assert.equal(researchVillage(s,"supplyChain").ok,true);assert.equal(researchVillage(s,"monsterLore").ok,true);assert.equal(researchVillage(s,"alchemy").ok,true);
 const made=processVillageProduction(s);
 assert.equal(made.refinedIron,2);assert.equal(made.potions,3);
});

import { GEAR_SETS, getHunterGearSetProgress } from "../src/systems.js";
test("three equipment sets unlock two-piece and full-set combat bonuses",()=>{
 const h=createInitialState().hunters[0];
 h.equipment={weapon:"demonBlade",armor:"demonMail",accessory:null};
 const two=getEquipmentModifiers(h);assert.ok(two.attack>=.08);
 h.equipment.accessory="demonPendant";
 const full=getEquipmentModifiers(h);assert.ok(full.attack>=.13);assert.ok(full.loot>=.15);
 assert.equal(getHunterGearSetProgress(h).find(x=>x.id==="demonHunter").count,3);
 assert.equal(Object.keys(GEAR_SETS).length,3);
});
test("advanced gear crafting requires forge tiers and gear level requirements",()=>{
 const s=createInitialState(),h=s.hunters[0];
 s.buildings.forge.level=1;s.gold=10000;s.refinedIron=100;s.monsterCores=20;s.leather=50;s.essence=50;
 assert.equal(craftGear(s,"demonBlade").ok,false);
 s.buildings.forge.level=2;assert.equal(craftGear(s,"demonBlade").ok,true);
 assert.equal(equipGear(s,h.id,"demonBlade").ok,false);
 h.level=18;assert.equal(equipGear(s,h.id,"demonBlade").ok,true);
 assert.equal(craftGear(s,"relicBlade").ok,false);
});
test("ancient and abyss equipment require their rare regional materials",()=>{
 const s=createInitialState();s.buildings.forge.level=4;s.gold=50000;s.refinedIron=100;s.processedGoods=100;s.essence=100;s.ancientRelic=10;s.demonSigil=10;s.rareEssence=20;
 assert.equal(craftGear(s,"relicBlade").ok,true);
 assert.equal(craftGear(s,"abyssEdge").ok,true);
 assert.equal(s.ancientRelic,8);assert.equal(s.demonSigil,7);
});


test("simulation speed is clamped to supported 1x through 5x values and defaults safely",()=>{const s=createInitialState();assert.deepEqual(SIMULATION_SPEEDS,[1,2,3,4,5]);assert.equal(s.simulationSpeed,1);assert.equal(setSimulationSpeed(s,5),5);assert.equal(setSimulationSpeed(s,9),1);});
test("warehouse stores hunting bag materials as crafting resources without converting them to gold",()=>{const s=createInitialState(),h=s.hunters[0];s.buildings.warehouse.level=1;h.bag={wood:4,ancientRelic:2,demonSigil:1};const gold=s.gold;assert.equal(setHunterCommand(s,h.id,"store").ok,true);const r=processHunterDeposit(s,h);assert.equal(r.ok,true);assert.equal(s.wood,46);assert.equal(s.ancientRelic,2);assert.equal(s.demonSigil,1);assert.equal(s.gold,gold);assert.deepEqual(h.bag,{});assert.equal(h.command,"auto");assert.equal(getVillageStorageUsed(s),82);assert.equal(getVillageStorageCapacity(s),120);});
test("warehouse capacity leaves overflow in hunter bag and can be expanded by upgrading",()=>{const s=createInitialState(),h=s.hunters[0];s.buildings.warehouse.level=1;s.wood=118;s.stone=0;s.iron=0;h.bag={wood:5,ancientRelic:3};const r=processHunterDeposit(s,h);assert.equal(r.ok,true);assert.equal(s.wood,120);assert.equal(h.bag.wood,3);assert.equal(h.bag.ancientRelic,3);assert.equal(h.command,"auto");s.buildings.warehouse.level=2;assert.equal(getVillageStorageCapacity(s),240);const next=processHunterDeposit(s,h);assert.equal(next.ok,true);assert.deepEqual(h.bag,{});});
test("legacy saves without simulation speed and warehouse building migrate with safe defaults",()=>{const s=createInitialState();delete s.simulationSpeed;delete s.buildings.warehouse;const store={getItem(){return JSON.stringify(s);}};const loaded=loadState(store);assert.equal(loaded.simulationSpeed,1);assert.equal(loaded.buildings.warehouse.level,0);});

test("world difficulty unlocks progressively and scales monster HP, attack, armor and loot",()=>{
 const state=createInitialState();
 assert.equal(state.difficultyId,"normal");
 assert.equal(setWorldDifficulty(state,"hard").ok,false);
 state.totalKills=100;
 assert.equal(setWorldDifficulty(state,"hard").ok,true);
 const hard=createZoneMonsters("corruptedForest","hard"),normal=createZoneMonsters("corruptedForest","normal");
 assert.ok(hard[0].maxHp>normal[0].maxHp);
 assert.ok(hard[0].attack>normal[0].attack);
 assert.ok(hard[6].armor>=normal[6].armor);
 assert.equal(state.monsters[0].maxHp,hard[0].maxHp);
 assert.equal(setWorldDifficulty(state,"invalid").ok,false);
});
test("all five difficulty tiers have lifetime kill unlock thresholds and old saves migrate",()=>{
 const state=createInitialState();
 assert.deepEqual(Object.keys(DIFFICULTY_MODES),["normal","hard","expert","master","hell"]);
 for(const [id,mode] of Object.entries(DIFFICULTY_MODES)){state.totalKills=mode.unlockKills;assert.equal(setWorldDifficulty(state,id).ok,true);assert.equal(state.difficultyId,id);}
 const old=createInitialState();delete old.difficultyId;
 const storage={getItem(){return JSON.stringify(old);}};
 assert.equal(loadState(storage).difficultyId,"normal");
});
test("difficulty is selectable in the village panel and connected to the game action",()=>{
 const ui=readFileSync(new URL("../src/ui.js",import.meta.url),"utf8");
 const main=readFileSync(new URL("../src/main.js",import.meta.url),"utf8");
 assert.match(ui,/data-difficulty/);
 assert.match(ui,/actions\.difficulty\?\.\(e\.target\.value\)/);
 assert.match(main,/setWorldDifficulty/);
});

import { recordMonsterLoot, updateMonsterPhase } from "../src/game.js";
test("monster loot records only items accepted by the hunter bag and preserves exact drop quantities",()=>{
 const hunter=createInitialState().hunters[0];hunter.bagCapacity=2;const monster={lastLoot:[]};
 assert.equal(recordMonsterLoot(monster,hunter,"wood",2).accepted,2);
 assert.equal(recordMonsterLoot(monster,hunter,"stone",1).accepted,0);
 assert.deepEqual(monster.lastLoot,[{item:"wood",amount:2}]);
});
test("boss enters phase two once below 65 percent health and records the transition",()=>{
 const state=createInitialState(),boss=createZoneMonsters("corruptedForest")[6];
 boss.hp=Math.floor(boss.maxHp*.64);
 assert.equal(updateMonsterPhase(state,boss),true);assert.equal(boss.phase,2);
 assert.equal(updateMonsterPhase(state,boss),false);
 assert.ok(state.logs[0].includes("狂暴第二階段"));
});

test("boss phase two increases incoming damage and extends control effects",()=>{
 const hunter={hp:120,maxHp:120,defense:4,classId:"berserker"};
 const normal=resolveMonsterAttack({boss:true,elite:true,hp:90,maxHp:100,attack:24,attackCooldown:0,trait:"frost",type:"冰龍"},{...hunter});
 const enraged=resolveMonsterAttack({boss:true,elite:true,hp:60,maxHp:100,attack:24,attackCooldown:0,trait:"frost",type:"冰龍"},{...hunter});
 assert.equal(normal.phase,1);assert.equal(enraged.phase,2);assert.ok(enraged.damage>normal.damage);
 assert.ok(enraged.secondaryDuration>normal.secondaryDuration);assert.ok(enraged.log.includes("狂暴第二階段"));
});


test("boss has three monotonic phases and accelerates its next special attack at each threshold",()=>{
 const state=createInitialState(),boss=createZoneMonsters("corruptedForest")[6];
 boss.hp=Math.floor(boss.maxHp*.64);state.tick=40;
 assert.equal(updateMonsterPhase(state,boss),true);assert.equal(boss.phase,2);assert.equal(boss.nextSpecialAtTick,56);
 assert.equal(updateMonsterPhase(state,boss),false);
 boss.hp=Math.floor(boss.maxHp*.29);state.tick=80;
 assert.equal(updateMonsterPhase(state,boss),true);assert.equal(boss.phase,3);assert.equal(boss.nextSpecialAtTick,88);
 assert.equal(updateMonsterPhase(state,boss),false);
 assert.ok(state.logs.some(line=>line.includes("終焉第三階段")));
});

test("boss special attack cadence is shared across the party and speeds up by phase",()=>{
 const hunter=()=>({hp:120,maxHp:120,defense:4,classId:"berserker"});
 const boss={boss:true,elite:true,hp:60,maxHp:100,attack:24,attackCooldown:0,trait:"frost",type:"冰龍"};
 const first=resolveMonsterAttack(boss,hunter(),{tick:10});
 const second=resolveMonsterAttack(boss,hunter(),{tick:10});
 assert.equal(first.special,true);assert.equal(second.special,false);assert.equal(boss.nextSpecialAtTick,30);
 assert.equal(resolveMonsterAttack(boss,hunter(),{tick:29}).special,false);
 assert.equal(resolveMonsterAttack(boss,hunter(),{tick:30}).special,true);
 boss.hp=20;boss.nextSpecialAtTick=60;
 assert.equal(resolveMonsterAttack(boss,hunter(),{tick:60}).phase,3);assert.equal(boss.nextSpecialAtTick,76);
});

test("boss phase three deals more damage and applies longer status effects than phase two",()=>{
 const makeBoss=hp=>({boss:true,elite:true,hp,maxHp:100,attack:24,attackCooldown:0,trait:"frost",type:"冰龍"});
 const hunter={hp:120,maxHp:120,defense:4,classId:"berserker"};
 const phaseTwo=resolveMonsterAttack(makeBoss(60),{...hunter});
 const phaseThree=resolveMonsterAttack(makeBoss(20),{...hunter});
 assert.equal(phaseTwo.phase,2);assert.equal(phaseThree.phase,3);
 assert.ok(phaseThree.damage>phaseTwo.damage);assert.ok(phaseThree.secondaryDuration>phaseTwo.secondaryDuration);
 assert.ok(phaseThree.log.includes("終焉第三階段"));
});

import { EXPEDITIONS, startExpedition, updateExpeditionTick, isHunterOnExpedition } from "../src/expedition.js";
test("expedition requires three unique living hunters and kill progression unlock",()=>{
 const s=createInitialState(),ids=s.hunters.slice(0,3).map(h=>h.id);
 assert.equal(startExpedition(s,"shadowMine",ids).ok,false);
 s.totalKills=EXPEDITIONS.shadowMine.unlockKills;
 assert.equal(startExpedition(s,"shadowMine",[ids[0],ids[0],ids[2]]).ok,false);
 assert.equal(startExpedition(s,"shadowMine",ids).ok,true);
 assert.equal(isHunterOnExpedition(s,ids[0]),true);
});
test("expedition victory rewards party and retains the existing instant-kill settlement contract",()=>{
 const s=createInitialState(),ids=s.hunters.slice(0,3).map(h=>h.id);
 s.totalKills=180;assert.equal(startExpedition(s,"shadowMine",ids).ok,true);
 const before=s.gold,level=s.hunters[0].level;s.expedition.bossHp=1;updateExpeditionTick(s);
 assert.equal(s.expedition,null);assert.equal(s.expeditionHistory[0].won,true);
 assert.equal(s.gold,before+EXPEDITIONS.shadowMine.rewards.gold);
 assert.ok(s.hunters[0].exp>0||s.hunters[0].level>level);
});
test("expedition battle has three boss phases, aggro attacks and records damage attribution",()=>{
 const s=createInitialState(),ids=s.hunters.slice(0,3).map(h=>h.id);s.totalKills=180;
 s.hunters[0].classId="paladin";s.hunters[0].treeSkills=["holy_guard"];
 startExpedition(s,"shadowMine",ids);
 const run=s.expedition;run.bossHp=run.bossMaxHp*.64;run.phase=1;run.bossAttackCooldown=0;run.elapsedTicks=1;
 updateExpeditionTick(s);
 assert.equal(run.phase,2);assert.ok(run.eventId>0);assert.ok(run.damageDealt>0);
 assert.ok(Object.values(run.damageByHunter).some(n=>n>0));
 run.bossHp=run.bossMaxHp*.29;run.phase=2;run.bossAttackCooldown=0;run.elapsedTicks=3;
 updateExpeditionTick(s);assert.equal(run.phase,3);
});
test("expedition validates readiness and handles full party defeat without awarding rewards",()=>{
 const s=createInitialState(),ids=s.hunters.slice(0,3).map(h=>h.id);s.totalKills=180;
 s.hunters[0].hp=1;assert.equal(startExpedition(s,"shadowMine",ids).ok,false);
 s.hunters[0].hp=s.hunters[0].maxHp;assert.equal(startExpedition(s,"shadowMine",ids).ok,true);
 s.hunters.slice(0,3).forEach(h=>h.hp=0);const before=s.gold;updateExpeditionTick(s);
 assert.equal(s.expedition,null);assert.equal(s.expeditionHistory[0].won,false);assert.equal(s.gold,before);
});
test("expedition UI exposes boss phase, raid log and individual party health",()=>{
 const ui=readFileSync(new URL("../src/ui.js",import.meta.url),"utf8");
 assert.match(ui,/raid-party/);assert.match(ui,/首領階段 P/);assert.match(ui,/lastEvent/);
});
test("expedition visual event stream is connected to the Three.js renderer",()=>{
 const renderer=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(renderer,/previousExpeditionEventId/);assert.match(renderer,/spawnCombatImpact\(origin,impact,color/);
});

test("expedition tactics research and equipment affixes scale party damage",()=>{
 const s=createInitialState(),ids=s.hunters.slice(0,3).map(h=>h.id);s.totalKills=180;
 const h=s.hunters[0];h.attack=100;h.equipmentAffixes={weapon:{quality:"rare",attack:.5},armor:null,accessory:null};
 startExpedition(s,"shadowMine",ids);s.expedition.bossAttackCooldown=999;updateExpeditionTick(s);const base=s.expedition.damageByHunter[h.id]||0;
 const t=createInitialState(),ids2=t.hunters.slice(0,3).map(x=>x.id);t.totalKills=180;t.research.expeditionTactics=true;
 const h2=t.hunters[0];h2.attack=100;h2.equipmentAffixes={weapon:{quality:"rare",attack:.5},armor:null,accessory:null};
 startExpedition(t,"shadowMine",ids2);t.expedition.bossAttackCooldown=999;updateExpeditionTick(t);
 assert.ok((t.expedition?.damageByHunter[h2.id]||t.expeditionHistory[0]?.damageByHunter[h2.id])>base);
});
test("expedition victory pays boss-specific guaranteed drops and records complete combat ledger",()=>{
 const s=createInitialState(),ids=s.hunters.slice(0,3).map(h=>h.id);s.totalKills=180;startExpedition(s,"shadowMine",ids);
 const before={stone:s.stone,iron:s.iron,cores:s.monsterCores};s.expedition.bossHp=1;updateExpeditionTick(s);
 assert.equal(s.stone,before.stone+EXPEDITIONS.shadowMine.drops.stone);
 assert.equal(s.iron,before.iron+EXPEDITIONS.shadowMine.rewards.iron+EXPEDITIONS.shadowMine.drops.iron);
 assert.equal(s.monsterCores,before.cores+EXPEDITIONS.shadowMine.rewards.monsterCores);
 const record=s.expeditionHistory[0];assert.ok(record.damage>=1);assert.ok(record.skillsUsed>=0);assert.ok(record.rewards.stone>0);
});
test("expedition damage taken uses hunter defensive modifiers and effective health threshold",()=>{
 const s=createInitialState(),ids=s.hunters.slice(0,3).map(h=>h.id);s.totalKills=180;
 const h=s.hunters[0];h.maxHp=200;h.hp=65;h.equipmentAffixes={weapon:null,armor:{quality:"rare",hp:.3,defense:10},accessory:null};
 assert.equal(startExpedition(s,"shadowMine",ids).ok,false);h.hp=100;assert.equal(startExpedition(s,"shadowMine",ids).ok,true);
 const run=s.expedition;run.bossAttackCooldown=0;run.elapsedTicks=1;run.bossHp=run.bossMaxHp*.9;updateExpeditionTick(s);assert.ok(run.damageTaken>=0);
});

test("living monsters attack independently of hunter attack cooldowns",()=>{
 const s=createInitialState(),h=s.hunters[0],m={id:"independent-mob",type:"魔狼",hp:100,maxHp:100,attack:18,armor:0,trait:"wolf",alive:true,boss:false,elite:false,x:h.x,y:h.y,attackCooldown:0};
 s.hunters=s.hunters.slice(0,1);h.cooldown=99;h.target=m.id;h.action="hunt";s.monsters=[m];s.tick=7;
 const before=h.hp;simulateTick(s);
 assert.equal(s.tick,8);assert.equal(m.lastAttackTick,8);assert.ok(h.hp<before);
});
test("one monster can retaliate only once per simulation tick against a focus-fire party",()=>{
 const s=createInitialState(),h=s.hunters[0],m={id:"single-strike-mob",type:"魔狼",hp:500,maxHp:500,attack:20,armor:0,trait:"wolf",alive:true,boss:false,elite:false,x:h.x,y:h.y,attackCooldown:0};
 s.hunters.forEach(x=>{x.x=h.x;x.y=h.y;x.cooldown=99;x.target=m.id;x.action="hunt";});
 s.monsters=[m];s.tick=7;const before=s.hunters.map(x=>x.hp);
 simulateTick(s);
 const losses=s.hunters.reduce((n,x,i)=>n+(before[i]-x.hp),0);
 assert.ok(losses>0);assert.equal(m.lastAttackTick,s.tick);
 assert.ok(s.hunters.filter(x=>x.hp<before[s.hunters.indexOf(x)]).length<=1);
});
test("boss attack cadence accelerates across its second and third phases",()=>{
 const s=createInitialState(),h=s.hunters[0],m={id:"phase-boss",type:"測試首領",hp:100,maxHp:100,attack:20,armor:0,trait:"berserk",alive:true,boss:true,elite:true,x:h.x,y:h.y,attackCooldown:0,nextSpecialAtTick:999};
 s.hunters=[h];h.cooldown=999;h.x=m.x;h.y=m.y;s.monsters=[m];s.tick=7;simulateTick(s);
 assert.equal(m.lastAttackTick,8);assert.equal(m.nextAttackAtTick,14);
 m.hp=60;m.nextAttackAtTick=s.tick+1;simulateTick(s);
 assert.equal(m.nextAttackAtTick,s.tick+5);
 m.hp=20;m.nextAttackAtTick=s.tick+1;simulateTick(s);
 assert.equal(m.nextAttackAtTick,s.tick+4);
});

test("wilderness monsters cannot attack hunters outside their engagement radius",()=>{
 const s=createInitialState(),h=s.hunters[0],m={id:"distant-mob",type:"遠方魔狼",hp:100,maxHp:100,attack:30,armor:0,trait:"wolf",alive:true,boss:false,elite:false,x:h.x+500,y:h.y,attackCooldown:0};
 s.hunters=[h];s.monsters=[m];h.cooldown=999;h.target=m.id;h.action="hunt";s.tick=7;
 const before=h.hp;simulateTick(s);
 assert.equal(h.hp,before);assert.equal(m.lastAttackTick,undefined);
});

test("active hunter needs decay faster than idle village recovery",()=>{
 const active={hp:100,energy:80,hunger:80,mood:80},idle={hp:100,energy:80,hunger:80,mood:80};
 advanceHunterNeeds(active,{active:true,combat:true});
 advanceHunterNeeds(idle,{active:false});
 assert.ok(active.hunger<idle.hunger);
 assert.ok(active.energy<idle.energy);
 assert.ok(idle.mood>=80);
});
test("low hunger, fatigue and morale reduce real combat performance",()=>{
 const healthy={hp:100,energy:100,hunger:100,mood:100};
 const exhausted={hp:100,energy:8,hunger:8,mood:8};
 assert.equal(getHunterPerformanceMultiplier(healthy),1);
 assert.ok(getHunterPerformanceMultiplier(exhausted)<.6);
 assert.equal(getHunterLifeStatus(exhausted),"疲憊");
});
test("resting restores stamina and prevents hunger from increasing",()=>{
 const h={hp:80,energy:12,hunger:40,mood:30};
 advanceHunterNeeds(h,{resting:true});
 assert.ok(h.energy>12);
 assert.ok(h.mood>30);
 assert.ok(h.hunger<40);
});

test("hunters wait for missing critical services instead of returning to dangerous hunting",()=>{
 const s=createInitialState(),h=s.hunters[0];
 h.hp=1;s.buildings.infirmary.level=0;
 assert.equal(getHunterNeeds(h,s),"等待補給");
 h.hp=h.maxHp;h.hunger=8;s.buildings.restaurant.level=0;s.food=0;
 assert.equal(getHunterNeeds(h,s),"等待補給");
});
test("hunters consume emergency rations only at critical hunger when food exists",()=>{
 const s=createInitialState(),h=s.hunters[0];
 s.buildings.restaurant.level=0;h.hunger=10;s.tick=29;
 const food=s.food;simulateTick(s);
 assert.equal(s.food,food-1);
 assert.ok(h.hunger>10);
});
test("class roles use distinct melee and ranged engagement distances",()=>{
 assert.ok(getHunterAttackRange({classId:"ranger"})>getHunterAttackRange({classId:"berserker"}));
 assert.ok(getHunterAttackRange({classId:"wizard"})>getHunterAttackRange({classId:"paladin"}));
 assert.equal(getHunterAttackRange({classId:"darkknight"}),44);
});
test("ranged hunters approach to a preferred standoff point rather than standing on the monster",()=>{
 const h={classId:"ranger",x:0,y:0},m={x:100,y:0};
 const p=getHunterEngagementPoint(h,m);
 assert.ok(p.x<100);
 assert.ok(Math.hypot(p.x-m.x,p.y-m.y)>40);
});

test("monster archetypes have distinct attack cadence and boss phase pressure",()=>{
 assert.ok(getMonsterCombatProfile({trait:"berserk"}).interval<getMonsterCombatProfile({trait:"armored"}).interval);
 assert.ok(getMonsterCombatProfile({trait:"frost"}).interval>getMonsterCombatProfile({trait:"poison"}).interval);
 assert.equal(getMonsterCombatProfile({trait:"armored",boss:true}).interval,10);
});
test("frost and poison monsters apply signature effects on deterministic attack cycles",()=>{
 const frost={trait:"frost",hp:100,maxHp:100,attack:10,attackCount:2};
 const poison={trait:"poison",hp:100,maxHp:100,attack:10,attackCount:3},h={classId:"berserker",defense:0};
 assert.equal(resolveMonsterAttack(frost,h,{tick:1}).secondaryStatus,"slowTicks");
 assert.equal(resolveMonsterAttack(poison,h,{tick:1}).secondaryStatus,"poisonTicks");
});
test("drain monster elites recover health from special attacks",()=>{
 const m={trait:"drain",elite:true,hp:40,maxHp:100,attack:20,nextSpecialAtTick:0},h={classId:"berserker",defense:0};
 const result=resolveMonsterAttack(m,h,{tick:1});
 assert.ok(result.special);assert.ok(result.selfHeal>0);assert.ok(m.hp>40);
});

test("melee monsters detect and pursue hunters with species-specific speed",()=>{
 const fast={id:"wolf",trait:"wolf",x:100,y:100,hp:40,alive:true};
 const slow={id:"slime",trait:"slime",x:100,y:100,hp:40,alive:true};
 const hunter={id:"h1",x:220,y:100,hp:100};
 const a=advanceMonsterBehavior(fast,[hunter],10),b=advanceMonsterBehavior(slow,[hunter],10);
 assert.equal(a.state,"pursue");assert.equal(b.state,"pursue");
 assert.ok(fast.x-slow.x>0);
 assert.equal(fast.aggroTargetId,"h1");
});
test("ranged monsters retreat when hunters enter their personal space and keep distance",()=>{
 const m={id:"caster",trait:"poison",x:100,y:100,hp:50,alive:true};
 const h={id:"h1",x:130,y:100,hp:100};
 const before=Math.hypot(h.x-m.x,h.y-m.y);
 const result=advanceMonsterBehavior(m,[h],20);
 assert.equal(result.state,"retreat");
 assert.ok(Math.hypot(h.x-m.x,h.y-m.y)>before);
});
test("monsters patrol home when no hunter is detected and forget targets after disengaging",()=>{
 const m={id:"guard",trait:"armored",x:100,y:100,hp:50,alive:true,homeX:100,homeY:100,aggroTargetId:"h1"};
 const far={id:"h1",x:900,y:500,hp:100};
 const result=advanceMonsterBehavior(m,[far],120);
 assert.equal(result.state,"patrol");assert.equal(m.aggroTargetId,null);
 assert.ok(Math.hypot(m.x-100,m.y-100)<30);
});
test("bosses have wider detection and a slower movement profile",()=>{
 const normal=getMonsterBehaviorProfile({trait:"wolf"});
 const boss=getMonsterBehaviorProfile({trait:"wolf",boss:true});
 assert.ok(boss.detect>normal.detect);assert.ok(boss.speed<normal.speed);
});

test("monster aggro alerts nearby pack members but respects leash and expiry",()=>{
 const hunter={id:"h1",x:120,y:100,hp:100};
 const lead={id:"lead",trait:"wolf",x:100,y:100,hp:50,alive:true};
 const pack={id:"pack",trait:"wolf",x:180,y:110,hp:50,alive:true};
 const distant={id:"far",trait:"wolf",x:400,y:100,hp:50,alive:true};
 advanceMonsterBehavior(lead,[hunter],10,[lead,pack,distant]);
 assert.equal(pack.packTargetId,"h1");assert.equal(pack.packAlertUntilTick,52);
 assert.equal(distant.packTargetId,undefined);
 const response=advanceMonsterBehavior(pack,[hunter],11,[lead,pack,distant]);
 assert.equal(response.target.id,"h1");
 const expired=advanceMonsterBehavior(pack,[],60,[lead,pack,distant]);
 assert.equal(expired.state,"patrol");assert.equal(pack.packTargetId,null);
});
test("hunter target selection coordinates party focus fire",()=>{
 const targetA={id:"a",trait:"wolf",x:150,y:100,hp:100,maxHp:100,alive:true};
 const targetB={id:"b",trait:"slime",x:165,y:100,hp:100,maxHp:100,alive:true};
 const hunter={id:"h3",classId:"berserker",x:100,y:100,hp:100,maxHp:100,personality:"勇敢"};
 const allies=[hunter,{id:"h1",hp:100,target:"a"},{id:"h2",hp:100,target:"a"}];
 assert.equal(selectMonsterTarget(hunter,[targetA,targetB],allies).id,"a");
});
test("hunter formation positions separate frontline and ranged roles",()=>{
 const monster={id:"m",x:200,y:200};
 const tank={id:"tank",classId:"paladin",x:100,y:200,hp:100,target:"m"};
 const ranger={id:"r",classId:"ranger",x:100,y:200,hp:100,target:"m"};
 const tankPoint=getHunterEngagementPoint(tank,monster,[tank,ranger]);
 const rangerPoint=getHunterEngagementPoint(ranger,monster,[tank,ranger]);
 assert.notEqual(tankPoint.x,rangerPoint.x);
 assert.ok(Math.hypot(tankPoint.x-monster.x,tankPoint.y-monster.y)<Math.hypot(rangerPoint.x-monster.x,rangerPoint.y-monster.y));
});
