import {createInitialState,loadState,saveState,simulateTick,upgradeBuilding,selectHuntingZone} from "./game.js";
import {renderWorld} from "./render.js";
import {renderUI} from "./ui.js";
import {craftGear,equipGear,learnClassSkill,setHunterCommand} from "./systems.js";
import {startExpedition} from "./expedition.js";
let state=loadState()||createInitialState();const root=document.querySelector("#app");
function message(s){const el=root.querySelector("#message");if(el)el.textContent=s||"";}
function draw(canvas){if(canvas)renderWorld(canvas,state);}
function refresh(){renderUI(root,state,{draw,build:id=>{const r=upgradeBuilding(state,id);message(r.message||r.reason);refresh();},zone:id=>{const r=selectHuntingZone(state,id);message(r.message||r.reason);refresh();},command:(id,c)=>{const r=setHunterCommand(state,id,c);message(r.reason||"指令已更新");refresh();},craft:id=>{const r=craftGear(state,id);message(r.message||r.reason);refresh();},equip:(id,item)=>{const r=equipGear(state,id,item);message(r.message||r.reason);refresh();},skill:(id,s)=>{const r=learnClassSkill(state,id,s);message(r.message||r.reason);refresh();},expedition:id=>{const ids=state.hunters.filter(h=>h.hp>0).slice(0,3).map(h=>h.id);const r=startExpedition(state,id,ids);message(r.reason||"遠征已出發");refresh();}});}
refresh();let last=performance.now(),acc=0;function loop(now){acc+=Math.min(1000,now-last);last=now;while(acc>=500){simulateTick(state);acc-=500;}if(state.tick%2===0){const canvas=root.querySelector("#world");if(canvas)draw(canvas);const res=root.querySelector(".resources");if(res)res.textContent=["gold","wood","stone","iron","food","leather","essence","herbs","refinedIron"].map(k=>k+": "+(state[k]||0)).join("　");}requestAnimationFrame(loop);}requestAnimationFrame(loop);setInterval(()=>saveState(state),5000);window.addEventListener("beforeunload",()=>saveState(state));
