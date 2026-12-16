import { BUILDINGS, CLASSES, HUNTING_ZONES, HUNTER_TRAITS, getHunterNeeds } from "./game.js";

const fmt = n => Math.floor(n).toLocaleString("zh-TW");
const resource = (icon, value, title) => `<span class="resource" title="${title}"><b>${icon}</b>${fmt(value)}</span>`;

export function renderResources(state) {
  return resource("◈", state.gold, "金幣") + resource("♨", state.food, "食物") + resource("▰", state.wood, "木材") + resource("◆", state.stone, "石材") + resource("⬟", state.iron, "鐵礦") + resource("◇", state.leather || 0, "皮革") + resource("✦", state.essence || 0, "精華");
}

export function renderPanel(state) {
  const root = document.querySelector("#panel-content");
  if (state.tab === "hunters") root.innerHTML = renderHunters(state);
  else if (state.tab === "town") root.innerHTML = renderTown(state);
  else if (state.tab === "zones") root.innerHTML = renderZones(state);
  else root.innerHTML = renderOrders(state);
}

function renderHunters(state) {
  const hunter = state.hunters.find(h => h.id === state.selectedHunterId) || state.hunters[0];
  return `<div class="panel-title"><div><span class="eyebrow">YOUR COMPANY</span><h2>獵人隊伍</h2></div><button class="primary small" id="recruit">＋ 招募</button></div>
    <div class="hunter-list">${state.hunters.map(h => `<button class="hunter-row ${h.id === hunter?.id ? "selected" : ""}" data-hunter="${h.id}"><span class="portrait ${h.classId}">${({berserker:"⚔",ranger:"➶",paladin:"✥",wizard:"✧",darkknight:"♜"})[h.classId]}</span><span class="hunter-info"><strong>${h.name}</strong><small>${CLASSES[h.classId].name} · Lv.${h.level} · ${h.personality}</small><i class="mini-bar"><b style="width:${h.hp / h.maxHp * 100}%"></b></i></span><span class="status">${getHunterNeeds(h, state)}</span></button>`).join("")}</div>
    ${hunter ? `<div class="detail-card"><div class="detail-head"><div><span class="eyebrow">HUNTER PROFILE</span><h3>${hunter.name}</h3></div><span class="level-tag">Lv.${hunter.level}</span></div><div class="class-line">${CLASSES[hunter.classId].name} <span>· ${CLASSES[hunter.classId].role}</span></div>
      ${bar("體力", hunter.hp, hunter.maxHp, "#c96759")}${bar("飢餓", hunter.hunger, 100, "#d5b46c")}${bar("心情", hunter.mood, 100, "#8e83c5")}${bar("精力", hunter.energy, 100, "#75a7a0")}
      <div class="stat-grid"><span>攻擊力<strong>${hunter.attack}</strong></span><span>防禦力<strong>${hunter.defense}</strong></span><span>擊殺數<strong>${hunter.kills}</strong></span><span>狩獵收入<strong>${fmt(hunter.goldEarned)}</strong></span></div>
      <div class="progression-strip"><span>裝備精煉<strong>+${hunter.gearLevel || 0} / +10</strong></span><span>轉世次數<strong>${hunter.reincarnations || 0} / 5</strong></span><span>特性點數<strong>${hunter.traitPoints || 0}</strong></span></div>
      <div class="button-row"><button class="secondary" id="bounty">${hunter.bounty ? "取消委託" : "指派委託"}</button><button class="secondary" id="train" ${state.buildings.training.level ? "" : "disabled"}>修煉 (+經驗)</button></div>
      <div class="button-row progression-actions"><button class="secondary" id="enhance" ${state.buildings.forge.level ? "" : "disabled"}>裝備精煉</button><button class="secondary" id="rebirth" ${state.buildings.academy.level && hunter.level >= 100 && (hunter.reincarnations || 0) < 5 ? "" : "disabled"}>轉世</button></div>
      <div class="trait-area"><label for="trait-select">學習特性（需要學院與特性點數）</label><div class="trait-controls"><select id="trait-select">${Object.entries(HUNTER_TRAITS).filter(([id]) => !(hunter.traits || []).includes(id)).map(([id, trait]) => '<option value="' + id + '">' + trait.name + '｜' + trait.desc + '</option>').join("")}</select><button class="secondary" id="learn-trait" ${state.buildings.academy.level && (hunter.traitPoints || 0) > 0 ? "" : "disabled"}>學習</button></div><small>已學會：${(hunter.traits || []).map(id => HUNTER_TRAITS[id]?.name).filter(Boolean).join("、") || "尚無"}</small></div></div>` : ""}
    <div class="tip-box">獵人會依照體力、飢餓、精力與心情，自主返回村莊使用設施，再回到野外狩獵。</div>`;
}
function bar(label, value, max, color) { return `<div class="meter"><div><span>${label}</span><b>${Math.ceil(value)} / ${max}</b></div><i><b style="width:${Math.max(0, value / max * 100)}%;background:${color}"></b></i></div>`; }

function renderTown(state) {
  return `<div class="panel-title"><div><span class="eyebrow">SETTLEMENT</span><h2>村莊建設</h2></div></div><p class="muted">修復設施，讓獵人能在村莊補給、休息與成長。建成的建築可移動；選擇移動後，在地圖點選新位置。</p>${state.movingBuildingId ? `<div class="tip-box">目前移動中：${BUILDINGS[state.movingBuildingId]?.name || state.movingBuildingId}。請點選地圖空地。</div>` : ""}
  <div class="building-list">${Object.entries(BUILDINGS).map(([id, def]) => { const level = state.buildings[id].level; const cost = level ? { gold:140*level, wood:10*level, ...(id==="hall"?{stone:8*level}:{}) } : def.cost; return `<div class="building-row"><div class="building-icon">${({hall:"⌂",exchange:"◈",bounty:"⚑",restaurant:"♨",tavern:"♜",inn:"⌂",infirmary:"✚",training:"⚔",academy:"✧",forge:"⚒",weaponShop:"⚔",armorShop:"⛨",accessoryShop:"◇",potionShop:"⚗",refinery:"♨",processing:"⚒",alchemist:"⚗",bank:"▤",courage:"⚑",fountain:"♧",library:"▤"})[id]}</div><div class="building-info"><strong>${def.name}</strong><small>${level ? `Lv.${level} · ${def.desc}` : def.desc}</small><small class="cost">${Object.entries(cost).filter(([,v])=>v>0).map(([k,v])=>({gold:"◈",wood:"▰",stone:"◆",iron:"⬟"}[k])+" "+v).join("　")}</small></div><div class="building-actions"><button class="secondary build-button" data-build="${id}">${level ? "升級" : "建造"}</button>${level ? `<button class="secondary build-button" data-move-building="${id}" data-building-name="${def.name}">移動</button>` : ""}</div></div>`; }).join("")}</div>`;
}

function renderZones(state) {
  const current = HUNTING_ZONES[state.zoneId] || HUNTING_ZONES.corruptedForest;
  return `<div class="panel-title"><div><span class="eyebrow">HUNTING FRONTIER</span><h2>狩獵區域</h2></div></div>
  <p class="muted">依照隊伍累計擊殺進度解鎖更危險的區域。切換區域會替換當前魔物群。</p>
  <div class="zone-current"><span>目前所在區域</span><strong>${current.name}</strong><small>${current.difficulty}難度 · 金幣收益倍率 ×${current.reward}</small></div>
  <div class="zone-list">${Object.entries(HUNTING_ZONES).map(([id, zone]) => {
    const unlocked = state.totalKills >= zone.unlockKills, active = state.zoneId === id;
    return `<div class="zone-row ${active ? "active" : ""}"><div class="zone-info"><strong>${zone.name}</strong><small>${zone.difficulty} · 魔物強度 ${zone.hp} · 解鎖擊殺 ${zone.unlockKills}</small></div>
      <button class="secondary" data-zone="${id}" ${!unlocked || active ? "disabled" : ""}>${active ? "探索中" : unlocked ? "前往" : "未解鎖"}</button></div>`;
  }).join("")}</div>
  <div class="tip-box">區域解鎖門檻與掉落配置是目前復刻原型的可調整平衡值，後續會依原作資料校準。</div>`;
}

function renderOrders(state) {
  return `<div class="panel-title"><div><span class="eyebrow">BOUNTY BOARD</span><h2>狩獵委託</h2></div></div>
  <div class="order-card"><span class="order-icon">⚑</span><div><strong>腐化森林清剿</strong><p>擊敗魔物可獲得額外金幣與村莊聲望。</p><div class="order-reward">獎勵：每次擊殺 +18 金幣</div></div></div>
  <div class="order-stats"><span>已完成委託<strong>${state.ordersCompleted}</strong></span><span>累計擊殺<strong>${state.totalKills}</strong></span></div>
  <div class="tip-box">${state.buildings.bounty.level ? "選擇「獵人」分頁，點選獵人後即可指派或取消委託。" : "先在「建設」分頁建造委託所，才能指派獵人執行委託。"}</div>`;
}

export function renderLog(state) {
  document.querySelector("#log-list").innerHTML = state.logs.map((log, i) => `<div class="log-entry"><i>${i===0?"◆":"·"}</i><span>${log}</span></div>`).join("");
}