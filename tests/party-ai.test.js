import test from "node:test";
import assert from "node:assert/strict";
import { recordMonsterThreat, selectMonsterAggroTarget, tickPaladinSupport } from "../src/party-ai.js";

const hunter = (id, classId, hp = 100, maxHp = 100, x = 0) => ({ id, name: id, classId, hp, maxHp, x, y: 0 });

test("monster threat lets a nearby paladin intercept attacks for the party", () => {
  const paladin = hunter("tank", "paladin", 100, 150, 20);
  const ranger = hunter("dps", "ranger", 100, 100, 22);
  const monster = { x: 25, y: 0, threatByHunter: {} };
  recordMonsterThreat(monster, ranger, 120);
  assert.equal(selectMonsterAggroTarget(monster, [ranger, paladin], ranger), paladin);
});

test("monster aggro falls back to the active attacker when the party is out of range", () => {
  const ranger = hunter("dps", "ranger", 100, 100, 500);
  const monster = { x: 0, y: 0 };
  assert.equal(selectMonsterAggroTarget(monster, [ranger], ranger), ranger);
});

test("paladin holy guard heals the most injured living ally and grants a shield", () => {
  const paladin = { ...hunter("tank", "paladin"), treeSkills: ["holy_guard"] };
  const injured = hunter("injured", "wizard", 30, 100);
  const healthy = hunter("healthy", "ranger", 90, 100);
  const result = tickPaladinSupport(paladin, [paladin, injured, healthy]);
  assert.equal(result.target, injured);
  assert.equal(injured.hp, 42);
  assert.equal(injured.shieldTicks, 2);
  assert.equal(paladin.supportCooldown, 18);
});

test("paladin support respects cooldown and does not heal downed allies", () => {
  const paladin = { ...hunter("tank", "paladin"), treeSkills: ["holy_guard"], supportCooldown: 5 };
  const down = hunter("down", "wizard", 0, 100);
  assert.equal(tickPaladinSupport(paladin, [paladin, down]), null);
  assert.equal(down.hp, 0);
});
