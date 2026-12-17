export function recordMonsterThreat(monster, hunter, damage) {
  if (!monster || !hunter || !(damage > 0)) return;
  monster.threatByHunter ||= {};
  monster.threatByHunter[hunter.id] = (monster.threatByHunter[hunter.id] || 0) + damage;
}

export function selectMonsterAggroTarget(monster, hunters = [], preferred = null) {
  const candidates = hunters.filter(h => h && h.hp > 0 && Math.hypot((h.x || 0) - (monster.x || 0), (h.y || 0) - (monster.y || 0)) <= 190);
  if (!candidates.length) return preferred?.hp > 0 ? preferred : null;
  return candidates.map(h => {
    const distance = Math.hypot((h.x || 0) - (monster.x || 0), (h.y || 0) - (monster.y || 0));
    const threat = monster.threatByHunter?.[h.id] || 0;
    const frontlineBonus = h.classId === "paladin" ? 38 : h.classId === "darkknight" ? 12 : 0;
    const focusBonus = preferred?.id === h.id ? 8 : 0;
    const woundedPenalty = h.hp / Math.max(1, h.maxHp) < .22 ? 24 : 0;
    return { hunter: h, score: threat * .42 + frontlineBonus + focusBonus - distance * .2 - woundedPenalty };
  }).sort((a, b) => b.score - a.score)[0].hunter;
}

export function tickPaladinSupport(paladin, hunters = []) {
  if (!paladin || paladin.classId !== "paladin" || !(paladin.treeSkills || []).includes("holy_guard")) return null;
  paladin.supportCooldown = Math.max(0, (paladin.supportCooldown || 0) - 1);
  if (paladin.supportCooldown > 0) return null;
  const target = hunters
    .filter(h => h && h.hp > 0 && h.id !== paladin.id)
    .map(h => ({ hunter: h, ratio: h.hp / Math.max(1, h.maxHp || 1) }))
    .filter(x => x.ratio <= .72)
    .sort((a, b) => a.ratio - b.ratio)[0]?.hunter;
  if (!target) return null;
  const heal = Math.max(1, Math.round((target.maxHp || target.hp) * .12));
  const before = target.hp;
  target.hp = Math.min(target.maxHp || target.hp, target.hp + heal);
  target.shieldTicks = Math.max(target.shieldTicks || 0, 2);
  paladin.supportCooldown = 18;
  return { target, heal: target.hp - before };
}
