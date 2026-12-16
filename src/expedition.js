export const EXPEDITIONS = {
  shadowMine: {
    name: "失落礦坑", difficulty: "菁英", unlockKills: 180, durationTicks: 240,
    boss: "遠古岩魔", bossHp: 1100, bossAttack: 18, exp: 120,
    rewards: { gold: 420, iron: 8, essence: 4, refinedIron: 2 }
  },
  ancientCrypt: {
    name: "古王陵墓", difficulty: "英雄", unlockKills: 350, durationTicks: 300,
    boss: "不朽守墓者", bossHp: 1900, bossAttack: 26, exp: 190,
    rewards: { gold: 800, iron: 12, essence: 10, herbs: 8 }
  },
  abyssRift: {
    name: "深淵裂隙", difficulty: "傳說", unlockKills: 600, durationTicks: 360,
    boss: "深淵領主", bossHp: 3000, bossAttack: 36, exp: 300,
    rewards: { gold: 1500, refinedIron: 12, essence: 18, leather: 15 }
  }
};
function log(state,message){state.logs||=[];state.logs.unshift(message);state.logs=state.logs.slice(0,7);}
function grantExp(h,amount){h.exp=(h.exp||0)+amount;while(h.exp>=h.level*45){h.exp-=h.level*45;h.level++;h.skillPoints=(h.skillPoints||0)+1;h.maxHp+=5;h.hp=Math.min(h.maxHp,h.hp+12);h.attack+=2;h.defense++;}}
export function isHunterOnExpedition(state,hunterId){return state.expedition?.status==="active"&&state.expedition.partyIds.includes(hunterId);}
export function startExpedition(state,expeditionId,partyIds){
 const mission=EXPEDITIONS[expeditionId];
 if(!mission)return{ok:false,reason:"找不到這項遠征。"};
 if(state.expedition?.status==="active")return{ok:false,reason:"目前已有遠征隊伍在外，請等待任務結束。"};
 if((state.totalKills||0)<mission.unlockKills)return{ok:false,reason:`累計擊殺需要達到 ${mission.unlockKills} 才能解鎖。`};
 if(!Array.isArray(partyIds)||partyIds.length!==3||new Set(partyIds).size!==3)return{ok:false,reason:"遠征必須編成三位不同的獵人。"};
 const party=partyIds.map(id=>state.hunters.find(h=>h.id===id));
 if(party.some(h=>!h||h.hp<=0))return{ok:false,reason:"遠征隊伍必須由三位存活獵人組成。"};
 if(party.some(h=>isHunterOnExpedition(state,h.id)))return{ok:false,reason:"獵人已在遠征途中。"};
 state.expedition={id:expeditionId,name:mission.name,boss:mission.boss,bossHp:mission.bossHp,bossMaxHp:mission.bossHp,bossAttack:mission.bossAttack,remainingTicks:mission.durationTicks,totalTicks:mission.durationTicks,partyIds:[...partyIds],status:"active",damageDealt:0,damageTaken:0};
 log(state,`遠征隊出發前往「${mission.name}」，目標：${mission.boss}。`);
 return{ok:true,message:`三人遠征隊已前往「${mission.name}」。`};
}
export function updateExpeditionTick(state){
 const run=state.expedition;if(!run||run.status!=="active")return;
 const mission=EXPEDITIONS[run.id],party=run.partyIds.map(id=>state.hunters.find(h=>h.id===id)).filter(Boolean);
 const living=party.filter(h=>h.hp>0);
 if(!living.length){finish(state,false,"全隊失去戰力");return;}
 const elapsed=run.totalTicks-run.remainingTicks;
 if(elapsed%4===0){
   let damage=0;
   for(const h of living){const skillAttack=(h.skills||[]).length*0.025;damage+=Math.max(3,Math.round(h.attack*(1+skillAttack)*(h.classId==="wizard"?1.25:h.classId==="berserker"?1.15:1)));}
   run.bossHp=Math.max(0,run.bossHp-damage);run.damageDealt+=damage;
 }
 if(elapsed>0&&elapsed%15===0&&run.bossHp>0){
   const target=living[elapsed%living.length],phase=run.bossHp/run.bossMaxHp<0.35?1.35:1;
   const damage=Math.max(2,Math.round((run.bossAttack*phase-target.defense*0.28)));
   target.hp=Math.max(0,target.hp-damage);run.damageTaken+=damage;
 }
 run.remainingTicks--;
 if(run.bossHp<=0){finish(state,true,"擊敗首領");return;}
 if(run.remainingTicks<=0)finish(state,false,"遠征時間耗盡");
 function finish(s,won,reason){
   const current=s.expedition,definition=EXPEDITIONS[current.id];
   if(won){
     for(const [key,value] of Object.entries(definition.rewards))s[key]=(s[key]||0)+value;
     for(const id of current.partyIds){const h=s.hunters.find(x=>x.id===id);if(h)grantExp(h,definition.exp);}
   }
   const report={id:current.id,name:current.name,boss:current.boss,won,reason,damageDealt:current.damageDealt,damageTaken:current.damageTaken,rewards:won?{...definition.rewards}:{},tick:s.tick||0};
   s.expeditionHistory||=[];s.expeditionHistory.unshift(report);s.expeditionHistory=s.expeditionHistory.slice(0,8);s.expedition=null;
   log(s,won?`遠征勝利！擊敗「${report.boss}」，帶回 ${Object.entries(report.rewards).map(([k,v])=>k+" "+v).join("、")}。`:`遠征失敗：「${report.name}」${reason}，隊伍撤退。`);
 }
}
