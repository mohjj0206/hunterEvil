const COLORS = {
  grass: ["#526b43", "#5b7549", "#4a633e"], path: "#8c7957", pathLight: "#a58c62",
  wall: "#665c50", roof: "#8f5142", roof2: "#b17a4e", shadow: "rgba(0,0,0,.28)"
};
const BUILDING_POSITIONS = {
  hall: [180, 240], exchange: [370, 245], bounty: [505, 245], restaurant: [180, 95],
  tavern: [65, 95], inn: [310, 95], infirmary: [435, 95], training: [65, 360],
  academy: [205, 390], forge: [360, 390], weaponShop: [500, 390]
};
const CLASS_COLORS = { berserker: "#c65a48", ranger: "#78a85a", paladin: "#d5b66b", wizard: "#8b79c8", darkknight: "#8b718f" };

function rect(ctx, x, y, w, h, color) { ctx.fillStyle = color; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
function text(ctx, value, x, y, color = "#f1e7c8", size = 11, align = "center") {
  ctx.font = `bold ${size}px "Courier New", monospace`; ctx.textAlign = align; ctx.fillStyle = "rgba(0,0,0,.55)"; ctx.fillText(value, x + 1, y + 1); ctx.fillStyle = color; ctx.fillText(value, x, y);
}
function drawTree(ctx, x, y, scale = 1) {
  rect(ctx, x - 4 * scale, y + 8 * scale, 8 * scale, 12 * scale, "#59432f");
  rect(ctx, x - 13 * scale, y - 9 * scale, 26 * scale, 22 * scale, "#294832");
  rect(ctx, x - 9 * scale, y - 15 * scale, 18 * scale, 14 * scale, "#3c6440");
  rect(ctx, x - 4 * scale, y - 18 * scale, 8 * scale, 7 * scale, "#52794a");
}
function drawBuilding(ctx, id, level, x, y, label) {
  const palettes = {
    hall: ["#a95e49", "#d6b77a"], exchange: ["#786c51", "#d5b77a"], bounty: ["#8c6042", "#d7bd85"],
    restaurant: ["#9a5944", "#d7b67a"], tavern: ["#80513f", "#caa36b"], inn: ["#6b6d8d", "#c9b98b"],
    infirmary: ["#7a8a70", "#d8d2b1"], training: ["#76654d", "#bca276"], academy: ["#5f6788", "#d1bd91"],
    forge: ["#655d57", "#bd7751"], weaponShop: ["#7d5d4d", "#d5ad77"]
  };
  const [roof, wall] = palettes[id] || palettes.hall;
  ctx.fillStyle = COLORS.shadow; ctx.fillRect(x - 32, y + 13, 66, 9);
  rect(ctx, x - 29, y - 11, 58, 33, wall);
  rect(ctx, x - 35, y - 20, 70, 14, roof);
  rect(ctx, x - 27, y - 26, 54, 7, roof);
  rect(ctx, x - 7, y + 2, 14, 20, "#493c34");
  rect(ctx, x - 22, y - 2, 9, 9, "#8fc1b4");
  rect(ctx, x + 13, y - 2, 9, 9, "#8fc1b4");
  rect(ctx, x - 2, y - 31, 4, 9, "#d8c49a");
  text(ctx, label, x, y + 39, level ? "#f6e9c8" : "#a9a18c", 10);
  if (level) text(ctx, `Lv.${level}`, x, y - 35, "#f6d98a", 9);
  else text(ctx, "未建造", x, y - 35, "#d0b6a3", 9);
}
function drawHunter(ctx, hunter, selected, frame) {
  const x = Math.round(hunter.x), y = Math.round(hunter.y);
  const color = CLASS_COLORS[hunter.classId] || "#c6c1a8";
  const bob = hunter.action === "hunt" || hunter.action === "attack" ? Math.sin(frame / 4 + x) * 2 : 0;
  rect(ctx, x - 8, y + 8, 16, 5, "rgba(0,0,0,.28)");
  rect(ctx, x - 5, y - 9 + bob, 10, 13, color);
  rect(ctx, x - 4, y - 16 + bob, 8, 8, "#e2b88e");
  rect(ctx, x - 5, y - 19 + bob, 10, 4, "#43372f");
  rect(ctx, x - 8, y - 5 + bob, 4, 9, "#d4c5a1");
  rect(ctx, x + 4, y - 5 + bob, 4, 9, "#d4c5a1");
  if (hunter.classId === "ranger" || hunter.classId === "wizard") rect(ctx, x + 7, y - 7 + bob, 3, 13, hunter.classId === "wizard" ? "#9d86d4" : "#8d633d");
  if (selected) {
    ctx.strokeStyle = "#f3d47b"; ctx.lineWidth = 2; ctx.strokeRect(x - 11, y - 21 + bob, 22, 33);
    text(ctx, hunter.name, x, y - 27 + bob, "#ffe7a1", 10);
  }
  if (hunter.hp / hunter.maxHp < .4) { rect(ctx, x - 8, y - 25, 16, 2, "#4a2927"); rect(ctx, x - 8, y - 25, 16 * hunter.hp / hunter.maxHp, 2, "#d65e52"); }
}
function drawMonster(ctx, monster, frame) {
  const x = Math.round(monster.x), y = Math.round(monster.y);
  const slime = monster.type.includes("史萊姆");
  const bounce = Math.sin(frame / 6 + x) * 2;
  rect(ctx, x - 13, y + 7, 26, 5, "rgba(0,0,0,.3)");
  rect(ctx, x - 10, y - 8 + bounce, 20, 17, slime ? "#82a86a" : "#765347");
  rect(ctx, x - 7, y - 13 + bounce, 14, 8, slime ? "#9bc27b" : "#986451");
  rect(ctx, x - 6, y - 2 + bounce, 3, 3, "#f5e7c2"); rect(ctx, x + 3, y - 2 + bounce, 3, 3, "#f5e7c2");
  rect(ctx, x - 6, y - 1 + bounce, 2, 2, "#3b332b"); rect(ctx, x + 4, y - 1 + bounce, 2, 2, "#3b332b");
  rect(ctx, x - 14, y - 19, 28, 3, "#3d2928"); rect(ctx, x - 14, y - 19, 28 * monster.hp / monster.maxHp, 3, "#cf6253");
}

export class WorldRenderer {
  constructor(canvas) { this.canvas = canvas; this.ctx = canvas.getContext("2d"); this.frame = 0; this.hitRegions = []; }
  render(state) {
    const c = this.ctx; this.frame++;
    c.clearRect(0, 0, 960, 540);
    rect(c, 0, 0, 960, 540, "#334b35");
    for (let y = 0; y < 540; y += 32) for (let x = 0; x < 960; x += 32) {
      const n = ((x * 17 + y * 31) % 3); rect(c, x, y, 31, 31, COLORS.grass[n]);
      if ((x + y) % 5 === 0) rect(c, x + 9, y + 12, 2, 3, "#78905a");
    }
    // The forest and hunting frontier.
    rect(c, 630, 0, 330, 540, "#263e30");
    for (let i = 0; i < 28; i++) drawTree(c, 650 + (i * 83) % 300, 35 + (i * 67) % 470, .72 + (i % 3) * .12);
    // Dirt roads connect the settlement facilities.
    rect(c, 0, 260, 630, 38, COLORS.path); rect(c, 0, 272, 630, 5, COLORS.pathLight);
    rect(c, 145, 90, 22, 390, COLORS.path); rect(c, 151, 90, 4, 390, COLORS.pathLight);
    rect(c, 0, 455, 630, 24, COLORS.path);
    // Frontier trail and warning gate.
    rect(c, 600, 260, 100, 34, COLORS.path); rect(c, 615, 260, 4, 34, "#b39b6a");
    text(c, "狩獵區", 790, 36, "#d5c79e", 15);
    text(c, "腐化森林 · 危險 Lv.1", 790, 54, "#c58f76", 10);
    // Ruined wall around the village.
    rect(c, 10, 15, 605, 7, "#776b58"); rect(c, 10, 15, 7, 500, "#776b58"); rect(c, 608, 15, 7, 500, "#776b58");
    this.hitRegions = [];
    for (const [id, [x, y]] of Object.entries(BUILDING_POSITIONS)) {
      const level = state.buildings[id]?.level || 0;
      drawBuilding(c, id, level, x, y, ({ hall:"主城會館", exchange:"交易所", bounty:"委託所", restaurant:"餐廳", tavern:"酒館", inn:"旅館", infirmary:"治療所", training:"修煉場", academy:"學院", forge:"強化所", weaponShop:"武器店" })[id]);
      this.hitRegions.push({ type: "building", id, x: x - 42, y: y - 40, w: 84, h: 88 });
    }
    for (const monster of state.monsters) if (monster.alive) drawMonster(c, monster, this.frame);
    for (const hunter of state.hunters) {
      drawHunter(c, hunter, hunter.id === state.selectedHunterId, this.frame);
      this.hitRegions.push({ type: "hunter", id: hunter.id, x: hunter.x - 13, y: hunter.y - 24, w: 26, h: 38 });
    }
    // Decorative lanterns and campfire.
    for (const [x, y] of [[35, 235], [585, 235], [35, 490], [580, 490]]) {
      rect(c, x, y, 4, 10, "#493d32"); rect(c, x - 2, y - 5, 8, 6, "#f2bb69");
    }
    rect(c, 740, 460, 20, 7, "#74543c"); rect(c, 748, 447, 5, 14, "#f0a85c"); rect(c, 743, 441, 13, 8, "#e27645");
    text(c, "遠征營火", 750, 480, "#c8b38c", 9);
  }
  hitTest(x, y) { return [...this.hitRegions].reverse().find(r => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) || null; }
}