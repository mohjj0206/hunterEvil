import test from "node:test";
import assert from "node:assert/strict";
import { advanceMonsterSkill, getMonsterSkillProfile } from "../src/monster-skills.js";
const hunter=(id,x,y,classId="ranger")=>({id,x,y,hp:100,maxHp:100,defense:4,classId});
test("signature skill telegraphs before area impact and applies status",()=>{
 const monster={id:"frost-1",trait:"frost",attack:20,hp:100,maxHp:100,x:0,y:0,alive:true};
 const target=hunter("target",80,0),near=hunter("near",110,0),far=hunter("far",220,0);
 assert.equal(advanceMonsterSkill(monster,[target,near,far],100).stage,"telegraph");
 assert.equal(target.hp,100);
 assert.equal(advanceMonsterSkill(monster,[target,near,far],101),null);
 const impact=advanceMonsterSkill(monster,[target,near,far],102);
 assert.equal(impact.stage,"impact");assert.deepEqual(impact.targets.map(x=>x.id),["target","near"]);
 assert.ok(target.hp<100);assert.equal(target.slowTicks,5);assert.equal(far.hp,100);
});
test("dragon boss has larger, stronger and faster signature breath",()=>{
 const normal=getMonsterSkillProfile({trait:"dragon"}),boss=getMonsterSkillProfile({trait:"dragon",boss:true});
 assert.ok(boss.radius>normal.radius);assert.ok(boss.multiplier>normal.multiplier);assert.ok(boss.cooldown<normal.cooldown);
});
test("skills ignore downed and out-of-range hunters",()=>{
 const monster={id:"curse-1",trait:"curse",attack:18,hp:80,maxHp:80,x:0,y:0,alive:true};
 const far=hunter("far",900,0),down=hunter("down",40,0);down.hp=0;
 assert.equal(advanceMonsterSkill(monster,[far,down],200),null);assert.equal(down.hp,0);assert.equal(monster.pendingSkill,undefined);
});
test("soul siphon restores a portion of damage dealt",()=>{
 const monster={id:"drain-1",trait:"drain",attack:24,hp:30,maxHp:100,x:0,y:0,alive:true},target=hunter("target",30,0);
 advanceMonsterSkill(monster,[target],300);const before=monster.hp;
 const result=advanceMonsterSkill(monster,[target],302);assert.ok(result.selfHeal>0);assert.equal(monster.hp,before+result.selfHeal);
});
