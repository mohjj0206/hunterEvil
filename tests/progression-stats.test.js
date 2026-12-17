import test from "node:test";
import assert from "node:assert/strict";
import { createInitialState, simulateTick } from "../src/game.js";
import { getSkillModifiers, getEquipmentModifiers, getHunterStatModifiers, getEffectiveMaxHp, learnHunterTreeSkill } from "../src/systems.js";
import { resolveMonsterAttack, resolveHunterAttack } from "../src/combat.js";

test("class tree health nodes increase effective max HP without corrupting base progression", () => {
  const state = createInitialState();
  const hunter = state.hunters.find(h => h.classId === "paladin");
  hunter.level = 5;
  hunter.skillPoints = 1;
  const baseMaxHp = hunter.maxHp;
  assert.equal(learnHunterTreeSkill(state, hunter.id, "holy_guard").ok, true);
  assert.ok(getEffectiveMaxHp(hunter) > baseMaxHp);
  assert.equal(hunter.maxHp, baseMaxHp);
  assert.equal(getSkillModifiers(hunter).hp, 0.05);
});

test("equipment affixes contribute to effective health, defense, attack, loot and energy", () => {
  const state = createInitialState();
  const hunter = state.hunters[0];
  hunter.equipmentAffixes = {
    weapon: { quality: "epic", attack: 0.08, loot: 0.05 },
    armor: { quality: "rare", defense: 3, hp: 0.06 },
    accessory: { quality: "uncommon", energy: 0.12 }
  };
  const mods = getHunterStatModifiers(hunter);
  assert.ok(mods.attack > 0.08);
  assert.equal(mods.defense, 3);
  assert.ok(mods.hp > 0.06);
  assert.ok(mods.loot > 0.05);
  assert.ok(mods.energy > 0.12);
  assert.ok(getEffectiveMaxHp(hunter) > hunter.maxHp);
});

test("skill defense is included in monster damage calculation", () => {
  const hunter = { classId: "ranger", defense: 10, hp: 100, maxHp: 100 };
  const monster = { attack: 40, attackCooldown: 1, elite: false };
  const normal = resolveMonsterAttack({ ...monster }, { ...hunter });
  const protectedHit = resolveMonsterAttack({ ...monster }, { ...hunter }, { defense: 10 });
  assert.ok(protectedHit.damage < normal.damage);
});

test("energy affixes reduce real-time hunter energy drain", () => {
  const baseState = createInitialState();
  const gearedState = createInitialState();
  const base = baseState.hunters[0], geared = gearedState.hunters[0];
  base.energy = geared.energy = 60;
  baseState.hunters.forEach(h => { h.command = "rest"; });
  gearedState.hunters.forEach(h => { h.command = "rest"; });
  geared.equipmentAffixes = { weapon: { quality: "legendary", energy: 0.2 }, armor: null, accessory: null };
  // Resting energy regeneration masks the drain, so use normal autonomous behavior.
  base.command = geared.command = "auto";
  simulateTick(baseState);
  simulateTick(gearedState);
  assert.ok(geared.energy >= base.energy);
});

test("class passives receive offensive skill and gear modifiers for secondary effects", () => {
  const state = createInitialState();
  const wizard = state.hunters.find(h => h.classId === "wizard");
  wizard.combatCounters = { attacks: 4, crits: 0 };
  const target = { id: "main", hp: 1000, armor: 0 };
  const chainTarget = { id: "chain", hp: 1000, armor: 0, alive: true };
  state.monsters = [target, chainTarget];
  resolveHunterAttack(wizard, target, state, { attack: 0.5 });
  assert.ok(chainTarget.hp < 1000);
});
