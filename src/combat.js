export const CLASS_COMBAT = {
  berserker: { multiplier: 1.12, cooldown: 4, passive: "血怒" },
  ranger: { multiplier: 1.08, cooldown: 3, passive: "精準射擊" },
  paladin: { multiplier: 0.9, cooldown: 4, passive: "神聖壁壘" },
  wizard: { multiplier: 1.22, cooldown: 5, passive: "奧術連鎖" },
  darkknight: { multiplier: 1.04, cooldown: 4, passive: "生命汲取" }
};

const hasTreeSkill = (hunter, id) => (hunter.treeSkills || []).includes(id);

export function resolveHunterAttack(hunter, target, state = {}, modifiers = {}) {
  const p = CLASS_COMBAT[hunter.classId] || CLASS_COMBAT.berserker;
  hunter.combatCounters ||= { attacks: 0, crits: 0 };
  hunter.combatCounters.attacks++;
  const attacks = hunter.combatCounters.attacks;
  let multiplier = p.multiplier * (hunter.personalityData?.attack || 1), log = "";
  let heal = 0, secondaryDamage = 0;

  if (hunter.classId === "berserker" && hunter.hp / (hunter.maxHp * (1 + (modifiers.hp || 0))) < 0.35) {
    multiplier *= 1.65;
    log = `${hunter.name} 觸發血怒！`;
  }
  if (hunter.classId === "berserker" && hasTreeSkill(hunter, "war_cry") && attacks % 6 === 0) {
    multiplier *= 1.4;
    log = `${hunter.name} 發動戰吼，下一擊威力大幅提升！`;
  }
  if (hunter.classId === "berserker" && hasTreeSkill(hunter, "executioner") && target.hp / Math.max(1, target.maxHp) <= 0.3) {
    multiplier *= 1.35;
    log = `${hunter.name} 發動處決者，重創瀕死魔物！`;
  }

  if (hunter.classId === "ranger" && attacks % 4 === 0) {
    multiplier *= 1.8;
    hunter.combatCounters.crits++;
    log = `${hunter.name} 精準射擊暴擊！`;
  }
  if (hunter.classId === "ranger" && hasTreeSkill(hunter, "rapid_shot") && attacks % 3 === 0) {
    multiplier *= 1.3;
    log = `${hunter.name} 發動連射！`;
  }
  if (hunter.classId === "ranger" && hasTreeSkill(hunter, "deadly_aim") && attacks % 5 === 0) {
    multiplier *= 1.45;
    log = `${hunter.name} 發動致命瞄準！`;
  }

  if (hunter.classId === "paladin" && attacks % 5 === 0) {
    hunter.shieldTicks = Math.max(hunter.shieldTicks || 0, 5);
    log = `${hunter.name} 展開神聖壁壘！`;
  }
  if (hunter.classId === "paladin" && hasTreeSkill(hunter, "sanctuary") && attacks % 4 === 0) {
    const duration = hasTreeSkill(hunter, "divine_wall") ? 6 : 3;
    for (const ally of state.hunters || [hunter]) {
      if (ally.hp > 0) ally.shieldTicks = Math.max(ally.shieldTicks || 0, duration);
    }
    log = `${hunter.name} 展開庇護領域，守護全體獵人！`;
  }

  if (hunter.classId === "wizard" && attacks % 5 === 0) {
    const other = (state.monsters || []).find(m => m.alive && m.id !== target.id && m.hp > 1);
    if (other) {
      secondaryDamage = Math.min(other.hp - 1, Math.max(1, Math.round(hunter.attack * (1 + (modifiers.attack || 0)) * multiplier * 0.45)));
      other.hp -= secondaryDamage;
      log = `${hunter.name} 施放奧術連鎖！`;
    }
  }
  if (hunter.classId === "wizard" && hasTreeSkill(hunter, "elemental_mastery") && attacks % 4 === 0) {
    const other = (state.monsters || []).find(m => m.alive && m.id !== target.id && m.hp > 1);
    if (other) {
      const extra = Math.min(other.hp - 1, Math.max(1, Math.round(hunter.attack * 0.28)));
      other.hp -= extra;
      secondaryDamage += extra;
      log = `${hunter.name} 觸發元素精通，元素能量灼燒鄰近魔物！`;
    }
  }
  if (hunter.classId === "wizard" && hasTreeSkill(hunter, "arcane_overload") && attacks % 6 === 0) {
    multiplier *= 1.5;
    log = `${hunter.name} 引爆奧術超載！`;
  }

  if (hunter.classId === "darkknight") {
    const ratio = hasTreeSkill(hunter, "blood_drain") ? 0.18 : 0.09;
    heal = 0;
    // The actual heal is based on dealt damage below.
    hunter.pendingLifeStealRatio = ratio;
    if (hasTreeSkill(hunter, "abyss_king") && attacks % 5 === 0) {
      multiplier *= 1.3;
      log = `${hunter.name} 喚醒深淵君王之力！`;
    }
    if (hasTreeSkill(hunter, "soul_harvest") && attacks % 4 === 0) {
      multiplier *= 1.25;
      log = `${hunter.name} 發動靈魂收割！`;
    }
  }

  const damage = Math.max(2, Math.round(hunter.attack * multiplier) - (target.armor || 0));
  if (hunter.classId === "darkknight") {
    heal = Math.floor(damage * (hunter.pendingLifeStealRatio || 0.09));
    delete hunter.pendingLifeStealRatio;
    if (heal && !log) log = `${hunter.name} 生命汲取恢復 ${heal} 點生命。`;
  }
  return { damage, heal, cooldown: p.cooldown, log, secondaryDamage };
}

export const MONSTER_ARCHETYPES = {
 berserk:{interval:6,damage:.92,name:"狂暴型"}, frost:{interval:9,damage:1.08,name:"寒霜型"},
 poison:{interval:8,damage:1,name:"劇毒型"}, drain:{interval:7,damage:1,name:"汲取型"},
 curse:{interval:8,damage:1.04,name:"詛咒型"}, armored:{interval:10,damage:1.18,name:"重甲型"},
 default:{interval:8,damage:1,name:"普通型"}
};
export function getMonsterCombatProfile(monster){
 const base=MONSTER_ARCHETYPES[monster?.trait]||MONSTER_ARCHETYPES.default;
 return {...base,interval:monster?.boss?Math.max(4,base.interval-2):base.interval};
}
export function resolveMonsterAttack(monster, hunter, modifiers = {}) {
  const phaseRatio = Number(monster.hp || 0) / Math.max(1, Number(monster.maxHp || 1));
  const phase = monster.boss ? (phaseRatio <= 0.30 ? 3 : phaseRatio <= 0.65 ? 2 : 1) : 1;
  const tick = Number.isFinite(modifiers.tick) ? modifiers.tick : null;
  let special;
  if (tick !== null) {
    const readyAt = Number.isFinite(monster.nextSpecialAtTick) ? monster.nextSpecialAtTick : tick;
    special = !!monster.elite && tick >= readyAt;
    if (special) {
      const cadence = phase === 3 ? 16 : phase === 2 ? 20 : 24;
      monster.nextSpecialAtTick = tick + cadence;
      monster.attackCooldown = phase === 3 ? 3 : phase === 2 ? 4 : 5;
    } else {
      monster.attackCooldown = Math.max(0, Math.ceil((readyAt - tick) / 4));
    }
  } else {
    monster.attackCooldown = Math.max(0, (monster.attackCooldown || 0) - 1);
    special = !!monster.elite && monster.attackCooldown === 0;
    if (special) monster.attackCooldown = phase === 3 ? 3 : phase === 2 ? 4 : 5;
  }
  const guard = hunter.classId === "paladin" ? 0.7 : hunter.classId === "darkknight" ? 0.86 : 1;
  const shield = (hunter.shieldTicks || 0) > 0 ? 0.45 : 1;
  if (hunter.shieldTicks > 0) hunter.shieldTicks--;
  const trait = monster.trait;
  const phaseMultiplier = phase === 3 ? 1.65 : phase === 2 ? 1.3 : 1;
  let status = special ? "bleedTicks" : null, duration = special ? (phase === 3 ? 5 : phase === 2 ? 4 : 3) : 0;
  let secondaryStatus = null, secondaryDuration = 0, multiplier = (special ? 1.7 : 1) * phaseMultiplier * getMonsterCombatProfile(monster).damage;
  if (special && trait === "poison") { secondaryStatus = "poisonTicks"; secondaryDuration = phase === 3 ? 6 : phase === 2 ? 5 : 4; }
  if (special && trait === "curse") { secondaryStatus = "curseTicks"; secondaryDuration = phase === 3 ? 6 : phase === 2 ? 5 : 4; }
  if (special && trait === "drain") { multiplier *= 1.9 / 1.7; }
  if (special && trait === "berserk") { multiplier *= 2.15 / 1.7; }
  if (trait === "frost" && (special || ((monster.attackCount||0)%3===2))) { secondaryStatus = "slowTicks"; secondaryDuration = special?(phase === 3 ? 5 : phase === 2 ? 4 : 3):1; }
  if (trait === "poison" && !special && (monster.attackCount||0)%4===3) { secondaryStatus="poisonTicks"; secondaryDuration=2; }
  monster.attackCount=(monster.attackCount||0)+1;
  const damage = Math.max(1, Math.round(((monster.attack || 5) - (hunter.defense + (modifiers.defense || 0)) * 0.16) * guard * shield * multiplier));
  const selfHeal=special&&trait==="drain"?Math.max(1,Math.round(damage*.18)):0;
  if(selfHeal)monster.hp=Math.min(monster.maxHp,monster.hp+selfHeal);
  const attackName = trait==="poison"?"腐毒":trait==="curse"?"詛咒":trait==="drain"?"汲取":trait==="berserk"?"狂暴":trait==="frost"?"冰封":"強力";
  const phaseLabel = phase === 3 ? "終焉第三階段・" : phase === 2 ? "狂暴第二階段・" : "";
  const log = special ? `${monster.type} ${phaseLabel}發動${attackName}攻擊！` : phase > 1 ? `${monster.type} 的${phaseLabel}力量壓制了隊伍！` : "";
  return { damage, status, duration, secondaryStatus, secondaryDuration, phase, special, selfHeal, log };
}
export function tickCombatStatuses(hunter) {
  if (!hunter) return;
  if (hunter.bleedTicks > 0) { hunter.bleedTicks--; hunter.hp = Math.max(1, hunter.hp - 1); }
  if (hunter.poisonTicks > 0) { hunter.poisonTicks--; hunter.hp = Math.max(1, hunter.hp - 2); }
  if (hunter.curseTicks > 0) { hunter.curseTicks--; hunter.energy = Math.max(0, hunter.energy - 1); hunter.mood = Math.max(0, hunter.mood - 1); }
  if (hunter.slowTicks > 0) hunter.slowTicks--;
}
export function rollLootRarity(monster, hunter) {
  const roll = Math.random() - ((hunter.luck || 0) + (hunter.goldBonus || 0) * 0.1);
  if ((monster.elite || monster.boss) && roll < 0.18) return "rare";
  if (roll < 0.48) return "uncommon";
  return "common";
}
