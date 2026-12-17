import test from "node:test";
import assert from "node:assert/strict";
import { projectIso, getTerrainType, getHunterPalette, getMonsterArchetype, ISO_TILE_WIDTH, ISO_TILE_HEIGHT } from "../src/render.js";

test("isometric projection uses the intended 2:1 pixel-art tile geometry", () => {
  const a = projectIso(0, 0);
  const b = projectIso(1, 0);
  const c = projectIso(0, 1);
  assert.equal(b.x - a.x, 28);
  assert.equal(b.y - a.y, 14);
  assert.equal(c.x - a.x, -28);
  assert.equal(c.y - a.y, 14);
  assert.equal(ISO_TILE_WIDTH / ISO_TILE_HEIGHT, 2);
});

test("village ground includes grass, roads, river and a bridge crossing", () => {
  assert.equal(getTerrainType(2, 2), "grass");
  assert.equal(getTerrainType(12, 3), "path");
  assert.equal(getTerrainType(4, 7), "path");
  assert.equal(getTerrainType(18, 3), "water");
  assert.equal(getTerrainType(18, 7), "bridge");
});

test("all five hunter classes receive distinct original sprite palettes", () => {
  const ids = ["berserker", "ranger", "paladin", "wizard", "darkknight"];
  const palettes = ids.map(getHunterPalette);
  assert.ok(palettes.every(p => p.length === 4 && p.every(c => /^#[0-9a-f]{6}$/i.test(c))));
  assert.equal(new Set(palettes.map(p => p.join(","))).size, ids.length);
});

test("monster visual archetypes distinguish dragons, wolves, wraiths, golems and slimes", () => {
  assert.equal(getMonsterArchetype({ type: "遠古巨龍" }), "dragon");
  assert.equal(getMonsterArchetype({ type: "霜牙狼" }), "wolf");
  assert.equal(getMonsterArchetype({ type: "幽魂守衛" }), "wraith");
  assert.equal(getMonsterArchetype({ type: "岩石魔像" }), "golem");
  assert.equal(getMonsterArchetype({ type: "毒液史萊姆" }), "slime");
  assert.equal(getMonsterArchetype({ type: "腐化魔物" }), "fiend");
});
