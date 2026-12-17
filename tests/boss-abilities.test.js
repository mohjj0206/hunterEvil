import test from "node:test";
import assert from "node:assert/strict";
import { advanceBossAbilities } from "../src/boss-abilities.js";
const boss=(trait="dragon")=>({id:"boss-a",type:"古龍",boss:true,trait,hp:1000,maxHp:1000,attack:80,x:500,y:250,alive:true});
const hunter=(id,x,y,classId="ranger")=>({id,x,y,classId,hp:120,maxHp:120,defense:5,mood:80});
test("boss signature ability starts with a visible telegraph and does not hit immediately",()=>{
 const b=boss(),h=hunter("h1",560,250),events=advanceBossAbilities([b],[h],20);
 assert.equal(events.length,1);assert.equal(events[0].eventType,"boss-telegraph");assert.equal(h.hp,120);
});
test("dragon cone resolves against hunters inside its warning and applies bleed",()=>{
 const b=boss(),inside=hunter("inside",560,250),outside=hunter("outside",350,250);
 advanceBossAbilities([b],[inside,outside],20);
 const events=advanceBossAbilities([b],[inside,outside],30);
 assert.equal(events[0].eventType,"boss-impact");assert.equal(events[0].results.length,1);
 assert.ok(inside.hp<120);assert.ok(inside.bleedTicks>0);assert.equal(outside.hp,120);
});
test("frost nova hits multiple hunters in a circular area and applies slow",()=>{
 const b=boss("frost"),a=hunter("a",510,260),c=hunter("c",550,275);
 advanceBossAbilities([b],[a,c],20);
 const events=advanceBossAbilities([b],[a,c],32);
 assert.equal(events[0].results.length,2);assert.ok(a.slowTicks>0&&c.slowTicks>0);
});
test("paladin guard and active shield reduce boss area damage",()=>{
 const b=boss("poison"),plain=hunter("plain",510,250,"ranger"),guard=hunter("guard",510,250,"paladin");
 guard.shieldTicks=3;advanceBossAbilities([b],[plain,guard],20);
 advanceBossAbilities([b],[plain,guard],31);
 assert.ok(guard.hp>plain.hp);
});
test("boss ability cadence prevents immediate recasting",()=>{
 const b=boss(),h=hunter("h",550,250);advanceBossAbilities([b],[h],20);
 const hit=advanceBossAbilities([b],[h],30);assert.equal(hit[0].eventType,"boss-impact");
 assert.deepEqual(advanceBossAbilities([b],[h],31),[]);
});
