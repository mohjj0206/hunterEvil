export const CLASS_COMBAT = {
  berserker: { multiplier: 1.12, cooldown: 4, passive: "血怒" },
  ranger: { multiplier: 1.08, cooldown: 3, passive: "精準射擊" },
  paladin: { multiplier: 0.9, cooldown: 4, passive: "神聖壁壘" },
  wizard: { multiplier: 1.22, cooldown: 5, passive: "奧術連鎖" },
  darkknight: { multiplier: 1.04, cooldown: 4, passive: "生命汲取" }
};
export function resolveHunterAttack(hunter, target, state = {}) {
  const p = CLASS_COMBAT[hunter.classId] || CLASS_COMBAT.berserker;
  hunter.combatCounters ||= { attacks: 0, crits: 0 };
  hunter.combatCounters.attacks++;
  let multiplier = p.multiplier * (hunter.personalityData?.attack || 1), log = "";
  if (hunter.classId === "berserker" && hunter.hp / hunter.maxHp < 0.35) { multiplier *= 1.65; log = `${hunter.name} 觸發血怒！`; }
  if (hunter.classId === "ranger" && hunter.combatCounters.attacks % 4 === 0) { multiplier *= 1.8; hunter.combatCounters.crits++; log = `${hunter.name} 精準射擊暴擊！`; }
  if (hunter.classId === "paladin" && hunter.combatCounters.attacks % 5 === 0) { hunter.shieldTicks = 5; log = `${hunter.name} 展開神聖壁壘！`; }
  if (hunter.classId === "wizard" && hunter.combatCounters.attacks % 5 === 0) { const other = (state.monsters || []).find(m => m.alive && m.id !== target.id); if (other) { other.hp -= Math.round(hunter.attack * multiplier * 0.45); log = `${hunter.name} 施放奧術連鎖！`; } }
  const damage = Math.max(2, Math.round(hunter.attack * multiplier) - (target.armor || 0));
  const heal = hunter.classId === "darkknight" ? Math.floor(damage * 0.09) : 0;
  if (heal) log = `${hunter.name} 生命汲取恢復 ${heal} 點生命。`;
  return { damage, heal, cooldown: p.cooldown, log };
}
export function resolveMonsterAttack(monster, hunter) {
  monster.attackCooldown = Math.max(0, (monster.attackCooldown || 0) - 1);
  const special = !!monster.elite && monster.attackCooldown === 0;
  if (special) monster.attackCooldown = 5;
  const guard = hunter.classId === "paladin" ? 0.7 : hunter.classId === "darkknight" ? 0.86 : 1;
  const shield = (hunter.shieldTicks || 0) > 0 ? 0.45 : 1;
  if (hunter.shieldTicks > 0) hunter.shieldTicks--;
  return { damage: Math.max(1, Math.round(((monster.attack || 5) - hunter.defense * 0.16) * guard * shield * (special ? 1.7 : 1))), status: special ? "bleedTicks" : null, duration: special ? 3 : 0, log: special ? `${monster.type} 發動強力攻擊！` : "" };
}
export function tickCombatStatuses(hunter) { if (hunter?.bleedTicks > 0) { hunter.bleedTicks--; hunter.hp = Math.max(1, hunter.hp - 1); } }
export function rollLootRarity(monster, hunter) { const roll = Math.random() - ((hunter.luck || 0) + (hunter.goldBonus || 0) * 0.1); if (monster.elite && roll < 0.18) return "rare"; if (roll < 0.48) return "uncommon"; return "common"; }