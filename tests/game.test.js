import test from "node:test";
import assert from "node:assert/strict";
import { createInitialState, getHunterNeeds, gainExperience, canAfford, spendResources, upgradeBuilding, recruitHunter, assignBounty } from "../src/game.js";

test("new settlement starts with four hunters and core facilities", () => {
  const state = createInitialState();
  assert.equal(state.hunters.length, 4);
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
