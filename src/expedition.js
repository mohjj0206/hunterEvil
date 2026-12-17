import { recordMonsterThreat, selectMonsterAggroTarget, tickPaladinSupport } from "./party-ai.js";
import { resolveMonsterAttack, tickCombatStatuses } from "./combat.js";
import { getHunterStatModifiers, getEffectiveMaxHp, getVillageResearchModifiers } from "./systems.js";
export const EXPEDITIONS={
 shadowMine:{name:"失落礦坑",difficulty:"菁英",unlockKills:180,ticks:240,boss:"遠古岩魔",bossHp:1100,bossAttack:18,exp:120,rewards:{gold:420,iron:8,essence:4,refinedIron:2,monsterCores:2},trait:"armored",drops:{stone:8,iron:3}},
 ancientCrypt:{name:"古王陵墓",difficulty:"英雄",unlockKills:350,ticks:300,boss:"不朽守墓者",bossHp:1900,bossAttack:26,exp:190,rewards:{gold:800,iron:12,essence:10,herbs:8,monsterCores:4},trait:"curse",drops:{ancientRelic:2,essence:5}},
 abyssRift:{name:"深淵裂隙",difficulty:"傳說",unlockKills:600,ticks:360,boss:"深淵領主",bossHp:3000,bossAttack:36,exp:300,rewards:{gold:1500,refinedIron:12,essence:18,leather:15,monsterCores:6},trait:"drain",drops:{demonSigil:2,rareEssence:2}}
};
const CLASS_BONUS={berserker:1.22,ranger:1.16,paladin:.82,wizard:1.28,darkknight:1.08},clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export function isHunterOnExpedition(state,id){return !!state.expedition?.partyIds?.includes(id);}
export function startExpedition(state,id,partyIds){
 const e=EXPEDITIONS[id];if(!e||state.totalKills<e.unlockKills)return {ok:false,reason:"尚未解鎖此遠征。"};
 if(state.expedition)return {ok:false,reason:"目前已有進行中的遠征。"};
 if(!Array.isArray(partyIds)||partyIds.length!==3||new Set(partyIds).size!==3)return {ok:false,reason:"遠征必須選擇三名不同獵人。"};
 const party=partyIds.map(hid=>state.hunters.find(h=>h.id===hid));
 if(party.some(h=>!h||h.hp<=0))return {ok:false,reason:"遠征隊伍必須由三名存活獵人組成。"};
 if(party.some(h=>h.hp<Math.max(1,getEffectiveMaxHp(h)*.35)))return {ok:false,reason:"獵人生命低於 35%，請先治療再出征。"};
 state.expedition={id,partyIds:[...partyIds],bossHp:e.bossHp,bossMaxHp:e.bossHp,ticksLeft:e.ticks,status:"active",damageDealt:0,damageTaken:0,healingDone:0,elapsedTicks:0,phase:1,bossAttackCooldown:3,attackCooldowns:{},eventId:0,eventType:"start",lastEvent:"遠征隊抵達首領巢穴",startedAtTick:state.tick||0,damageByHunter:{},skillsUsed:0};
 for(const h of party){h.expeditionStartHp=h.hp;h.action="expedition";}return {ok:true,message:"遠征隊已出發，首領戰正式開始。"};
}
function emit(run,type,message){run.eventId=(run.eventId||0)+1;run.eventType=type;run.lastEvent=message;}
function getSkillPower(h){
 const skills=h.treeSkills||[],known=h.skills||[];let bonus=CLASS_BONUS[h.classId]||1;
 if(h.classId==="berserker"&&(skills.includes("executioner")||known.includes("rage")))bonus*=1.22;
 if(h.classId==="ranger"&&(skills.includes("rapid_shot")||known.includes("precision")))bonus*=1.18;
 if(h.classId==="paladin"&&(skills.includes("sanctuary")||skills.includes("holy_guard")))bonus*=1.1;
 if(h.classId==="wizard"&&(skills.includes("elemental_mastery")||known.includes("arcane")))bonus*=1.25;
 if(h.classId==="darkknight"&&(skills.includes("soul_harvest")||skills.includes("blood_drain")))bonus*=1.2;return bonus;
}
function resolvePartyAttack(run,h,state){
 const cooldown=run.attackCooldowns[h.id]||0;if(cooldown>0){run.attackCooldowns[h.id]=cooldown-1;return 0;}
 const mods=getHunterStatModifiers(h),gear=h.equipment||{},gearBonus=(gear.weapon?5:0)+(h.gearLevel||0)*2,base=Math.max(2,Number(h.attack||8)+gearBonus);
 const levelBonus=1+Math.max(0,(h.level||1)-1)*.035,research=getVillageResearchModifiers(state);
 let damage=Math.max(2,Math.round(base*(1+(mods.attack||0))*getSkillPower(h)*levelBonus*(1+research.expeditionDamage))),skillName="";
 if(h.classId==="berserker"&&h.hp/getEffectiveMaxHp(h)<.45){damage=Math.round(damage*1.28);skillName="血怒處決";}
 if(h.classId==="ranger"&&run.elapsedTicks%5===0){damage=Math.round(damage*1.65);skillName="致命連射";}
 if(h.classId==="wizard"&&run.elapsedTicks%6===0){damage=Math.round(damage*1.8);skillName="元素爆發";}
 if(h.classId==="darkknight"&&h.hp/getEffectiveMaxHp(h)<.7){const heal=Math.max(1,Math.round(damage*.12));h.hp=Math.min(getEffectiveMaxHp(h),h.hp+heal);run.healingDone+=heal;skillName="鮮血汲取";}
 if(h.classId==="paladin"&&run.elapsedTicks%4===0){damage=Math.round(damage*.9);skillName="聖光打擊";}
 if(skillName){run.skillsUsed=(run.skillsUsed||0)+1;emit(run,"skill",h.name+" 發動「"+skillName+"」，造成 "+damage+" 點傷害。");}
 run.attackCooldowns[h.id]=h.classId==="ranger"?1:h.classId==="wizard"?2:2;run.damageByHunter[h.id]=(run.damageByHunter[h.id]||0)+damage;recordMonsterThreat(run.boss,h,damage);return damage;
}
function finish(state,run,won,reason){
 const def=EXPEDITIONS[run.id],party=run.partyIds.map(id=>state.hunters.find(h=>h.id===id)).filter(Boolean),rewards=won?Object.entries(def.rewards).concat(Object.entries(def.drops)).reduce((all,[key,value])=>{all[key]=(all[key]||0)+value;return all;},{}):{};
 if(won){for(const [key,value] of Object.entries(rewards))state[key]=(state[key]||0)+value;
  for(const h of party){h.exp=(h.exp||0)+def.exp;h.hp=Math.min(getEffectiveMaxHp(h),h.hp+Math.round(getEffectiveMaxHp(h)*.12));h.mood=clamp((h.mood||0)+8,0,100);h.action=h.hp>0?"idle":"down";}
  if(run.phase===3){state.rareEssence=(state.rareEssence||0)+1;rewards.rareEssence=(rewards.rareEssence||0)+1;}emit(run,"victory","遠征勝利！"+def.boss+" 已被擊敗，隊伍取得首領素材與戰利品。");
 }else{for(const h of party){h.action=h.hp>0?"idle":"down";h.mood=clamp((h.mood||0)-8,0,100);}emit(run,"defeat",reason||"遠征失敗，隊伍撤離首領巢穴。");}
 state.expeditionHistory.unshift({id:run.id,name:def.name,won,damage:run.damageDealt,damageTaken:run.damageTaken||0,healingDone:run.healingDone||0,skillsUsed:run.skillsUsed||0,phase:run.phase,elapsedTicks:run.elapsedTicks,reason:reason||"",damageByHunter:{...run.damageByHunter},rewards:won?{...rewards}:{}});
 state.expeditionHistory=state.expeditionHistory.slice(0,12);state.lastExpeditionResult={id:run.id,name:def.name,won,damage:run.damageDealt,damageTaken:run.damageTaken||0,healingDone:run.healingDone||0,phase:run.phase,elapsedTicks:run.elapsedTicks,reason:reason||"",rewards:won?{...rewards}:{}};state.expedition=null;
}
export function updateExpeditionTick(state){
 const run=state.expedition;if(!run)return;const def=EXPEDITIONS[run.id];if(!def){state.expedition=null;return;}
 const party=run.partyIds.map(id=>state.hunters.find(h=>h.id===id)).filter(Boolean);run.elapsedTicks=(run.elapsedTicks||0)+1;run.ticksLeft--;
 const boss=run.boss||{id:"expedition-boss",type:def.boss,hp:run.bossHp,maxHp:run.bossMaxHp,attack:def.bossAttack,elite:true,boss:true,trait:def.trait,phase:run.phase||1,x:0,y:0};
 Object.assign(boss,{hp:run.bossHp,maxHp:run.bossMaxHp,attack:def.bossAttack,boss:true,elite:true,trait:def.trait,type:def.boss,x:0,y:0});run.boss=boss;
 for(const h of party)tickCombatStatuses(h);const alive=party.filter(h=>h.hp>0);
 if(!alive.length){finish(state,run,false,"遠征隊全員倒下，任務失敗。");return;}
 for(const h of alive){
  const before=h.hp,support=h.classId==="paladin"?tickPaladinSupport(h,party):null;
  if(support){run.healingDone+=Math.max(0,h.hp-before);emit(run,"heal",h.name+" 施展聖光守護，治療 "+support.target.name+"。");}
  const damage=resolvePartyAttack(run,h,state);if(damage>0){run.bossHp=Math.max(0,run.bossHp-damage);run.damageDealt+=damage;boss.hp=run.bossHp;}
  if(run.bossHp<=0){finish(state,run,true);return;}
 }
 const ratio=run.bossHp/run.bossMaxHp,phase=ratio<=.3?3:ratio<=.65?2:1;
 if(phase>(run.phase||1)){run.phase=phase;boss.phase=phase;emit(run,"phase",phase===3?def.boss+" 進入終焉第三階段！":def.boss+" 進入狂暴第二階段！");}
 run.bossAttackCooldown=Math.max(0,(run.bossAttackCooldown||0)-1);
 if(run.bossAttackCooldown===0&&run.elapsedTicks%2===0){
  const target=selectMonsterAggroTarget(boss,party,alive[0])||alive[0],mods=getHunterStatModifiers(target),incoming=resolveMonsterAttack(boss,target,{...mods,tick:run.elapsedTicks+1000});
  target.hp=Math.max(0,target.hp-incoming.damage);run.damageTaken=(run.damageTaken||0)+incoming.damage;
  if(incoming.status)target[incoming.status]=Math.max(target[incoming.status]||0,incoming.duration);
  if(incoming.secondaryStatus)target[incoming.secondaryStatus]=Math.max(target[incoming.secondaryStatus]||0,incoming.secondaryDuration);
  run.bossAttackCooldown=phase===3?2:phase===2?3:4;emit(run,"boss-special",def.boss+" 對 "+target.name+" 發動首領攻擊，造成 "+incoming.damage+" 傷害。");
 }
 if(run.ticksLeft<=0)finish(state,run,false,"遠征時間耗盡，首領仍未被擊敗。");
}
