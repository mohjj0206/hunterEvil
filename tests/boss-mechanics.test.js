import test from "node:test";
import assert from "node:assert/strict";
import { advanceBossSummons } from "../src/boss-mechanics.js";

function boss(hp=1000){return {id:"boss-1",type:"深淵領主",boss:true,trait:"dragon",hp,maxHp:1000,attack:80,armor:20,x:500,y:270,alive:true};}

test("boss phase two summons a pair exactly once",()=>{
 const b=boss(640),monsters=[b];
 const first=advanceBossSummons(monsters,20);
 assert.equal(first.spawned.length,2);
 assert.equal(first.events[0].phase,2);
 monsters.push(...first.spawned);
 assert.equal(advanceBossSummons(monsters,21).spawned.length,0);
 assert.ok(first.spawned.every(m=>m.summoned&&m.bossId===b.id&&m.hp>0));
});

test("phase three adds a second wave but caps living adds at five",()=>{
 const b=boss(640),monsters=[b];
 const phase2=advanceBossSummons(monsters,20);monsters.push(...phase2.spawned);
 b.hp=280;
 const phase3=advanceBossSummons(monsters,40);
 assert.equal(phase3.spawned.length,3);
 assert.equal(monsters.filter(m=>m.summoned&&m.hp>0).length+phase3.spawned.length,5);
});

test("summons expire and are removed after a short death fade window",()=>{
 const b=boss(280),monsters=[b],wave=advanceBossSummons(monsters,10);monsters.push(...wave.spawned);
 const add=wave.spawned[0];
 advanceBossSummons(monsters,add.summonExpiresAtTick);
 assert.equal(add.alive,false);
 advanceBossSummons(monsters,add.summonExpiresAtTick+9);
 assert.ok(!monsters.some(m=>m.id===add.id));
});

test("boss death dismisses its remaining summoned minions",()=>{
 const b=boss(280),monsters=[b],wave=advanceBossSummons(monsters,10);monsters.push(...wave.spawned);
 b.hp=0;b.alive=false;
 advanceBossSummons(monsters,11);
 assert.ok(wave.spawned.every(m=>m.alive===false&&m.hp===0));
});
