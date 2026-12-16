import { placeBuilding } from "./world-grid.js";
import { startExpedition } from "./expedition.js";
import { craftGear, equipGear, learnClassSkill, setHunterCommand, ensureHunterProgression } from "./systems.js";
import { createInitialState, loadState, saveState, simulateTick, addLog, upgradeBuilding, recruitHunter, assignBounty, gainExperience, enhanceHunterGear, reincarnateHunter, learnHunterTrait, selectHuntingZone } from "./game.js";
import { WorldRenderer } from "./render.js";
import { renderResources, renderPanel, renderLog } from "./ui.js";

let state = ensureHunterProgression(loadState() || createInitialState());
const canvas = document.querySelector("#world");
const renderer = new WorldRenderer(canvas);
const resources = document.querySelector("#resources");

function draw() {
  renderer.render(state);
  resources.innerHTML = renderResources(state);
  document.querySelector("#day-label").textContent = `第 ${state.day} 日`;
  renderPanel(state);
  renderLog(state);
}
function notify(message) {
  addLog(state, message);
  draw();
}
function selectTab(tab) {
  state.tab = tab;
  document.querySelectorAll(".tabs button").forEach(b => b.classList.toggle("active", b.dataset.tab === tab));
  draw();
}
document.querySelector("#tabs").addEventListener("click", e => {
  const button = e.target.closest("[data-tab]");
  if (button) selectTab(button.dataset.tab);
});
canvas.addEventListener("click", e => {
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * canvas.width / rect.width;
  const y = (e.clientY - rect.top) * canvas.height / rect.height;
  if (state.movingBuildingId) {
    const dx=(x-480)/28, dy=(y-270)/14;
    const gx=Math.round(12+(dx+dy)/2), gy=Math.round(7+(dy-dx)/2);
    const id=state.movingBuildingId, result=placeBuilding(state.worldGrid,id,[gx,gy]);
    if(result.ok){state.movingBuildingId=null;notify(`${id} 已移動至新位置。`);}else notify(result.reason);
    return;
  }
  const hit = renderer.hitTest(x, y);
  if (!hit) return;
  if (hit.type === "hunter") { state.selectedHunterId = hit.id; selectTab("hunters"); }
  else { state.selectedBuildingId = hit.id; selectTab("town"); }
});
document.querySelector("#panel-content").addEventListener("click", e => {
  const hunterButton = e.target.closest("[data-hunter]");
  if (hunterButton) { state.selectedHunterId = hunterButton.dataset.hunter; draw(); return; }
  if (e.target.closest("#recruit")) {
    const result = recruitHunter(state, `新兵 ${state.hunters.length + 1}`);
    if (result.ok) notify(`新獵人 ${result.hunter.name} 加入村莊！`);
    else notify(result.reason);
    return;
  }
  if (e.target.closest("#start-expedition")) { const party=[1,2,3].map(n=>document.querySelector("#expedition-hunter-"+n)?.value); const result=startExpedition(state,document.querySelector("#expedition-mission")?.value,party); notify(result.message||result.reason); return; }\n  if (e.target.closest("#craft-gear")) { const r=craftGear(state,document.querySelector("#gear-recipe")?.value); notify(r.message||r.reason); return; }
  if (e.target.closest("#equip-gear")) { const r=equipGear(state,state.selectedHunterId,document.querySelector("#gear-inventory")?.value); notify(r.message||r.reason); return; }
  if (e.target.closest("#learn-skill")) { const r=learnClassSkill(state,state.selectedHunterId,document.querySelector("#skill-select")?.value); notify(r.message||r.reason); return; }
  const command=e.target.closest("[data-command]"); if(command){const r=setHunterCommand(state,state.selectedHunterId,command.dataset.command);notify(r.message||r.reason);return;}
  if (e.target.closest("#bounty")) {
    const result = assignBounty(state, state.selectedHunterId);
    notify(result.ok ? result.message : result.reason);
    return;
  }
  if (e.target.closest("#train")) {
    const hunter = state.hunters.find(h => h.id === state.selectedHunterId);
    if (hunter && state.buildings.training.level) {
      const levels = gainExperience(hunter, 25 + state.buildings.training.level * 5);
      notify(`${hunter.name} 完成修煉，獲得經驗。${levels ? `升至 Lv.${hunter.level}！` : ""}`);
    }
    return;
  }
  if (e.target.closest("#enhance")) {
    const result = enhanceHunterGear(state, state.selectedHunterId);
    notify(result.message || result.reason);
    return;
  }
  if (e.target.closest("#rebirth")) {
    const result = reincarnateHunter(state, state.selectedHunterId);
    notify(result.message || result.reason);
    return;
  }
  if (e.target.closest("#learn-trait")) {
    const traitId = document.querySelector("#trait-select")?.value;
    const result = learnHunterTrait(state, state.selectedHunterId, traitId);
    notify(result.message || result.reason);
    return;
  }
  const zone = e.target.closest("[data-zone]");
  if (zone) {
    const result = selectHuntingZone(state, zone.dataset.zone);
    notify(result.message || result.reason);
    return;
  }
  const move = e.target.closest("[data-move-building]");
  if (move) { state.movingBuildingId = move.dataset.moveBuilding; notify(`請在村莊地圖點選「${move.dataset.buildingName}」的新位置。`); return; }
  const build = e.target.closest("[data-build]");
  if (build) {
    const result = upgradeBuilding(state, build.dataset.build);
    notify(result.ok ? result.message : result.reason);
  }
});
document.querySelector("#save-button").addEventListener("click", () => {
  saveState(state);
  notify("村莊進度已儲存。");
});
window.addEventListener("beforeunload", () => saveState(state));

let lastTick = 0;
let lastUiRefresh = 0;
function loop(now) {
  // Keep sprite animation smooth; simulation and DOM updates run at lower rates.
  renderer.render(state);
  if (now - lastTick >= 500) {
    simulateTick(state);
    lastTick = now;
    if (state.tick % 20 === 0) saveState(state);
  }
  if (now - lastUiRefresh >= 1200) {
    resources.innerHTML = renderResources(state);
    document.querySelector("#day-label").textContent = `第 ${state.day} 日`;
    renderPanel(state);
    renderLog(state);
    lastUiRefresh = now;
  }
  requestAnimationFrame(loop);
}
draw();
requestAnimationFrame(loop);
