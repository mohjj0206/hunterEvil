export const GEAR_RECIPES = {
  ironSword:{name:"精鋼長劍",slot:"weapon",cost:{gold:180,iron:3,refinedIron:1},stats:{attack:8}},
  hunterBow:{name:"獵魔長弓",slot:"weapon",cost:{gold:260,wood:8,leather:3,essence:1},stats:{attack:12}},
  guardianArmor:{name:"守護者鎧甲",slot:"armor",cost:{gold:190,iron:2,leather:5},stats:{defense:8}},
  vitalityAmulet:{name:"生命護符",slot:"accessory",cost:{gold:240,essence:3,herbs:2},stats:{maxHp:28}}
};
export const CLASS_SKILLS = {
 berserker:[{id:"rage",name:"狂戰怒火",desc:"攻擊 +12%",cost:1,attack:0.12},{id:"blood",name:"浴血戰意",desc:"攻擊 +20%",cost:2,attack:0.2}],
 ranger:[{id:"precision",name:"精準射擊",desc:"攻擊 +12%",cost:1,attack:0.12},{id:"scout",name:"獵場偵察",desc:"材料收益 +15%",cost:2,loot:0.15}],
 paladin:[{id:"bulwark",name:"聖盾壁壘",desc:"防禦 +15%",cost:1,defense:0.15},{id:"sanctuary",name:"庇護光環",desc:"生命 +12%",cost:2,hp:0.12}],
 wizard:[{id:"arcane",name:"奧術增幅",desc:"攻擊 +15%",cost:1,attack:0.15},{id:"mana",name:"魔力回流",desc:"精力消耗降低",cost:2,energy:0.2}],
 darkknight:[{id:"drain",name:"暗影汲取",desc:"攻擊 +10%、生命 +8%",cost:1,attack:0.1,hp:0.08},{id:"fortress",name:"黑鐵壁壘",desc:"防禦 +15%",cost:2,defense:0.15}]
};
export const ensureHunterProgression = state => {
 state.inventory ||= {};
 for (const h of state.hunters || []) { h.skillPoints ??= 0; h.skills ||= []; h.equipment ||= {weapon:null,armor:null,accessory:null}; h.command ||= "auto"; }
 return state;
};
export function craftGear(state,id) {
 const r=GEAR_RECIPES[id]; if(!r)return {ok:false,reason:"找不到製作配方。"};
 if(!state.buildings.forge?.level)return {ok:false,reason:"請先建造強化精煉所。"};
 for(const [k,n] of Object.entries(r.cost))if((state[k]||0)<n)return {ok:false,reason:"製作材料不足。"};
 for(const [k,n] of Object.entries(r.cost))state[k]-=n;
 state.inventory[id]=(state.inventory[id]||0)+1; return {ok:true,message:`已製作「${r.name}」，放入裝備倉庫。`};
}
export function equipGear(state,hunterId,id) {
 const h=state.hunters.find(x=>x.id===hunterId),r=GEAR_RECIPES[id]; if(!h||!r)return {ok:false,reason:"獵人或裝備不存在。"};
 if(!(state.inventory?.[id]>0))return {ok:false,reason:"倉庫沒有這件裝備。"};
 h.equipment ||= {weapon:null,armor:null,accessory:null};
 const oldId=h.equipment[r.slot],old=GEAR_RECIPES[oldId];
 if(old){for(const [k,n] of Object.entries(old.stats)){const stat=k==="maxHp"?"maxHp":k;h[stat]-=n;}state.inventory[oldId]=(state.inventory[oldId]||0)+1;}
 for(const [k,n] of Object.entries(r.stats))h[k]+=n;
 if(r.stats.maxHp)h.hp=Math.min(h.maxHp,h.hp+r.stats.maxHp);
 h.hp=Math.min(h.hp,h.maxHp);h.equipment[r.slot]=id;state.inventory[id]--;return {ok:true,message:`${h.name} 已裝備「${r.name}」。`};
}
export function learnClassSkill(state,hunterId,skillId) {
 const h=state.hunters.find(x=>x.id===hunterId);if(!h)return {ok:false,reason:"找不到獵人。"};
 const skill=(CLASS_SKILLS[h.classId]||[]).find(x=>x.id===skillId);if(!skill)return {ok:false,reason:"技能不屬於此職業。"};
 h.skills ||= [];if(h.skills.includes(skillId))return {ok:false,reason:"已學會此技能。"};
 if((h.skillPoints||0)<skill.cost)return {ok:false,reason:"技能點數不足。"};
 h.skillPoints-=skill.cost;h.skills.push(skillId);
 for(const [k,v] of Object.entries({attack:skill.attack,defense:skill.defense,maxHp:skill.hp}))if(v){const n=Math.max(1,Math.round(h[k]*v));h[k]+=n;if(k==="maxHp")h.hp+=n;}
 return {ok:true,message:`${h.name} 學會「${skill.name}」。`};
}
export function setHunterCommand(state,hunterId,command) {
 const h=state.hunters.find(x=>x.id===hunterId);if(!h)return {ok:false,reason:"找不到獵人。"};
 if(!["auto","hunt","rest","sell","donate","dismiss"].includes(command))return {ok:false,reason:"未知指令。"};
 if(command==="dismiss"){if(state.hunters.length<=1)return {ok:false,reason:"村莊至少要保留一位獵人。"};state.hunters=state.hunters.filter(x=>x.id!==hunterId);return {ok:true,message:`${h.name} 已離開村莊。`};}
 if(command==="sell"){const gold=(h.kills||0)*2;state.gold+=gold;h.goldEarned=(h.goldEarned||0)+gold;h.kills=0;return {ok:true,message:`${h.name} 出售戰利品，獲得 ${gold} 金幣。`};}
 if(command==="donate"){if(state.gold<50)return {ok:false,reason:"捐獻需要 50 金幣。"};state.gold-=50;state.donations=(state.donations||0)+50;return {ok:true,message:`${h.name} 捐獻了 50 金幣。`};}
 h.command=command;h.target=null;return {ok:true,message:`${h.name} 的指令已更新。`};
}
export function getSkillModifiers(h) {
 const out={attack:0,defense:0,loot:0,energy:0};
 for(const id of h.skills||[])for(const s of CLASS_SKILLS[h.classId]||[])if(s.id===id)for(const k of Object.keys(out))out[k]+=s[k]||0;
 return out;
}
