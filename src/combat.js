export const CLASS_COMBAT = {
  berserker:{name:"狂戰士",attackInterval:4,criticalChance:.08,criticalMultiplier:1.7,damageMultiplier:1.18,defenseMultiplier:1,ability:"血怒",abilityText:"生命低於 35% 時傷害提高 65%；每第六次攻擊額外造成傷害。"},
  ranger:{name:"遊俠",attackInterval:4,criticalChance:.22,criticalMultiplier:1.9,damageMultiplier:1.08,defenseMultiplier:1,ability:"弱點狙擊",abilityText:"高暴擊率與暴擊傷害，精準射擊技能進一步提高輸出。"},
  paladin:{name:"聖騎士",attackInterval:5,criticalChance:.06,criticalMultiplier:1.5,damageMultiplier:.88,defenseMultiplier:.72,ability:"守護祈禱",abilityText:"承受傷害降低，定期為隊伍中生命最低的同伴治療。"},
  wizard:{name:"魔法師",attackInterval:5,criticalChance:.12,criticalMultiplier:1.65,damageMultiplier:1.3,defenseMultiplier:1.12,ability:"奧術濺射",abilityText:"高魔法傷害，命中時對附近其他魔物造成範圍傷害。"},
  darkknight:{name:"暗黑騎士",attackInterval:4,criticalChance:.1,criticalMultiplier:1.65,damageMultiplier:1.08,defenseMultiplier:.84,ability:"暗影汲取",abilityText:"攻擊吸取生命，技能強化後恢復更多生命。"}
};
export const LOOT_RARITIES = {
  common:{name:"普通",chance:1,multiplier:1},
  uncommon:{name:"精良",chance:.22,multiplier:1.5},
  rare:{name:"稀有",chance:.075,multiplier:2.5},
  epic:{name:"史詩",chance:.018,multiplier:4}
};
export function getCombatProfile(hunter){
  const base=CLASS_COMBAT[hunter.classId]||CLASS_COMBAT.berserker;
  const skills=hunter.skills||[];
  return {...base,attackInterval:Math.max(2,base.attackInterval-(skills.includes("precision")?1:0)),damageMultiplier:base.damageMultiplier*(1+(skills.includes("rage")?.18:0)+(skills.includes("precision")?.16:0)+(skills.includes("arcane")?.2:0)+(skills.includes("drain")?.14:0)),defenseMultiplier:base.defenseMultiplier*(1-(skills.includes("bulwark")?.2:0))};
}
export function resolveHunterAttack(hunter,monster,state){
  const profile=getCombatProfile(hunter);
  const lowHp=hunter.hp/hunter.maxHp<.35;
  const rageBonus=hunter.classId==="berserker"&&((hunter.combatHits||0)+1)%6===0;
  const critical=Math.random()<profile.criticalChance;
  let damage=Math.max(2,Math.round(hunter.attack*profile.damageMultiplier*(hunter.personalityData?.attack||1)*(lowHp&&hunter.classId==="berserker"?1.65:1)*(rageBonus?1.35:1)*(critical?profile.criticalMultiplier:1)));
  const ability=lowHp&&hunter.classId==="berserker"?"血怒":rageBonus?"狂暴斬擊":critical?"致命一擊":profile.ability;
  hunter.combatHits=(hunter.combatHits||0)+1;
  let healed=0,splash=0;
  if(hunter.classId==="darkknight"){healed=Math.min(hunter.maxHp-hunter.hp,Math.ceil(damage*(hunter.skills?.includes("drain")?.28:.16)));hunter.hp+=healed;}
  if(hunter.classId==="paladin"&&(hunter.combatHits%8===0)){
    const ally=state.hunters.filter(h=>h.hp>0&&h.id!==hunter.id).sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp)[0];
    if(ally&&ally.hp/ally.maxHp<.82){const amount=Math.min(ally.maxHp-ally.hp,Math.ceil(ally.maxHp*.06));ally.hp+=amount;healed+=amount;}
  }
  if(hunter.classId==="wizard"){
    const others=state.monsters.filter(m=>m.alive&&m.id!==monster.id&&Math.hypot(m.x-monster.x,m.y-monster.y)<115);
    for(const other of others){const amount=Math.max(1,Math.round(damage*.28));other.hp-=amount;splash+=amount;if(other.hp<=0)other.hp=0;}
  }
  return {damage,critical,ability,healed,splash};
}
export function resolveMonsterAttack(monster,hunter){
  const profile=getCombatProfile(hunter);
  const raw=monster.attack||5;
  const damage=Math.max(1,Math.round(raw*(hunter.classId==="paladin"?.72:hunter.classId==="darkknight"?.84:1)*profile.defenseMultiplier*(1-Math.min(.35,(hunter.defense||0)*.012))));
  hunter.hp=Math.max(0,hunter.hp-damage);
  return damage;
}
export function rollMonsterLoot(zoneId,monster,state){
  const roll=Math.random();
  const rarity=roll<.018?"epic":roll<.093?"rare":roll<.313?"uncommon":"common";
  const table={
    corruptedForest:[["wood",1,3],["leather",1,2],["herbs",1,1]],
    ashWastes:[["leather",1,3],["essence",1,2],["iron",1,1]],
    ancientRuins:[["stone",1,3],["essence",1,3],["herbs",1,2],["ancientRelic",1,1]],
    demonFrontier:[["essence",1,4],["iron",1,3],["monsterCore",1,2],["demonSigil",1,1]]
  };
  const drops=(table[zoneId]||table.corruptedForest).filter(([, ,chance])=>Math.random()<chance*.42).map(([item,min,max])=>({item,amount:Math.max(1,Math.ceil((min+Math.floor(Math.random()*(max-min+1)))*LOOT_RARITIES[rarity].multiplier))}));
  if(rarity==="epic"&&!drops.some(d=>d.item==="ancientRelic"||d.item==="demonSigil"))drops.push({item:zoneId==="demonFrontier"?"demonSigil":"ancientRelic",amount:1});
  for(const d of drops)state.inventory[d.item]=(state.inventory[d.item]||0)+d.amount;
  return {rarity,drops};
}
export function ensureCombatState(state){
  state.combatLedger ||= {attacks:0,criticalHits:0,monsterAttacks:0,damageDealt:0,damageTaken:0,lootByRarity:{common:0,uncommon:0,rare:0,epic:0}};
  state.inventory ||= {};
  for(const h of state.hunters||[]){h.combatHits ||= 0;h.skillCooldown ||= 0;}
  for(const m of state.monsters||[]){m.attack ||= 5;m.attackCooldown ??= 0;m.elite ??= false;m.lootBonus ??= 1;}
  return state;
}
