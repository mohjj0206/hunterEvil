import test from "node:test";
import assert from "node:assert/strict";
import {getBossEvadePoint,getActiveBossThreat,getHunterBossEvadeOrder,isHunterInsideBossWarning} from "../src/boss-tactics.js";
const circle={shape:"circle",targetX:100,targetY:100,radius:30,originX:0,originY:100,resolveAtTick:20,id:"frost_nova"};
const cone={shape:"cone",targetX:100,targetY:100,radius:100,angle:0,halfAngle:.45,originX:0,originY:100,resolveAtTick:20,id:"dragon_breath"};
test("hunters inside a circular boss warning receive a reachable escape point",()=>{
 const h={id:"h1",x:110,y:100};assert.equal(isHunterInsideBossWarning(h,circle),true);
 const point=getBossEvadePoint(h,circle,42);assert.ok(point);assert.equal(isHunterInsideBossWarning(point,circle),false);
 assert.ok(Math.hypot(point.x-h.x,point.y-h.y)<=42.001);
});
test("cone telegraphs offer a lateral or rear escape instead of stepping deeper into the breath",()=>{
 const h={id:"h2",x:135,y:100},point=getBossEvadePoint(h,cone,42);assert.ok(point);assert.ok(!isHunterInsideBossWarning(point,cone));
});
test("safe hunters are not moved by a boss telegraph",()=>assert.equal(getBossEvadePoint({id:"safe",x:170,y:100},circle),null));
test("only a live boss with an unresolved warning can issue an evade order",()=>{
 const boss={id:"b1",boss:true,alive:true,hp:500,bossAbility:circle},h={id:"h1",x:110,y:100};
 assert.equal(getActiveBossThreat(h,[boss],10),boss);assert.equal(getHunterBossEvadeOrder(h,[boss],10).bossId,"b1");
 assert.equal(getActiveBossThreat(h,[{...boss,alive:false}],10),null);assert.equal(getActiveBossThreat(h,[boss],21),null);
});
test("hunters outside the cone remain in their normal combat position",()=>{
 assert.equal(getHunterBossEvadeOrder({x:100,y:30},[{id:"b",boss:true,alive:true,hp:500,bossAbility:cone}],10),null);
});
