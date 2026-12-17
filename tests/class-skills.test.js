import test from "node:test";
import assert from "node:assert/strict";
import { resolveHunterAttack } from "../src/combat.js";

const hunter = (classId, treeSkills = []) => ({
  id: classId, name: "測試獵人", classId, level: 30, attack: 100,
  hp: 100, maxHp: 100, defense: 10, treeSkills, combatCounters: { attacks: 0, crits: 0 }
});
const target = (id = "target", hp = 1000) => ({ id, hp, maxHp: 1000, armor: 0, alive: true });

test("berserker executioner increases damage against low-health monsters", () => {
  const h = hunter("berserker", ["executioner"]);
  const result = resolveHunterAttack(h, target("m", 250));
  assert.ok(result.damage > 100);
  assert.match(result.log, /處決者/);
});

test("ranger rapid shot triggers a skill proc on its third attack", () => {
  const h = hunter("ranger", ["rapid_shot"]);
  h.combatCounters.attacks = 2;
  const result = resolveHunterAttack(h, target());
  assert.ok(result.damage > Math.round(100 * 1.08));
  assert.match(result.log, /連射/);
});

test("paladin sanctuary grants a shield to every living party member", () => {
  const h = hunter("paladin", ["sanctuary"]);
  h.combatCounters.attacks = 3;
  const ally = { hp: 80, shieldTicks: 0 };
  const down = { hp: 0, shieldTicks: 0 };
  const result = resolveHunterAttack(h, target(), { hunters: [h, ally, down] });
  assert.equal(h.shieldTicks, 3);
  assert.equal(ally.shieldTicks, 3);
  assert.equal(down.shieldTicks, 0);
  assert.match(result.log, /庇護領域/);
});

test("wizard elemental mastery damages a second monster without stealing its kill", () => {
  const h = hunter("wizard", ["elemental_mastery"]);
  h.combatCounters.attacks = 3;
  const other = target("other", 20);
  const result = resolveHunterAttack(h, target(), { monsters: [target(), other] });
  assert.ok(result.secondaryDamage > 0);
  assert.equal(other.hp, 1);
});

test("dark knight blood drain increases life steal from dealt damage", () => {
  const h = hunter("darkknight", ["blood_drain"]);
  const result = resolveHunterAttack(h, target());
  assert.equal(result.heal, Math.floor(result.damage * 0.18));
});
