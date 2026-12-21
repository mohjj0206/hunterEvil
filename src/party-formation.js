const ATTACK_RANGE = { berserker:34, paladin:38, darkknight:44, ranger:92, wizard:82 };
const FRONTLINE = new Set(["paladin","darkknight"]);
const BACKLINE = new Set(["ranger","wizard"]);

export function getPartyRole(hunter) {
  if (FRONTLINE.has(hunter?.classId)) return "frontline";
  if (BACKLINE.has(hunter?.classId)) return "backline";
  return "striker";
}

/**
 * Assigns a stable combat lane around the current target.
 * Tanks occupy the forward arc, melee damage dealers take the middle,
 * and ranged classes stay behind the frontline with room between them.
 */
export function getPartyFormationPoint(hunter, monster, allies = []) {
  if (!hunter || !monster) return null;
  const active = (allies || []).filter(a =>
    a && a.hp > 0 && ["auto", "hunt"].includes(a.command || "auto") &&
    a.action !== "sleep" && a.action !== "heal" && a.action !== "eat" &&
    a.action !== "relax" && a.action !== "trade" && a.action !== "store"
  );
  if (!active.some(a => a.id === hunter.id)) active.push(hunter);

  const center = active.reduce((sum, ally) => ({
    x: sum.x + (Number(ally.x) || 0) / active.length,
    y: sum.y + (Number(ally.y) || 0) / active.length
  }), { x: 0, y: 0 });
  let fx = center.x - (Number(monster.x) || 0);
  let fy = center.y - (Number(monster.y) || 0);
  let length = Math.hypot(fx, fy);
  if (length < 1) {
    fx = (Number(hunter.x) || 0) - (Number(monster.x) || 0);
    fy = (Number(hunter.y) || 0) - (Number(monster.y) || 0);
    length = Math.hypot(fx, fy) || 1;
  }
  fx /= length;
  fy /= length;
  const sideX = -fy;
  const sideY = fx;

  const peers = active.filter(a => a.classId === hunter.classId)
    .sort((a, b) => String(a.id).localeCompare(String(b.id)));
  const peerIndex = Math.max(0, peers.findIndex(a => a.id === hunter.id));
  const peerOffset = (peerIndex - (peers.length - 1) / 2) * 12;
  const lane = hunter.classId === "paladin" ? -0.72
    : hunter.classId === "darkknight" ? 0.72
    : hunter.classId === "ranger" ? -1.12
    : hunter.classId === "wizard" ? 1.12 : 0;
  const range = ATTACK_RANGE[hunter.classId] || 40;
  const depth = FRONTLINE.has(hunter.classId) ? range * 0.68
    : BACKLINE.has(hunter.classId) ? range * 0.9 : range * 0.8;
  const lateral = lane * 20 + peerOffset;
  return {
    x: monster.x + fx * depth + sideX * lateral,
    y: monster.y + fy * depth + sideY * lateral
  };
}
