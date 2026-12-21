import test from "node:test";
import assert from "node:assert/strict";
import { getPartyFormationPoint, getPartyRole } from "../src/party-formation.js";

const boss = { id:"boss", x:500, y:300 };
const make = (id,classId,x=300,y=300) => ({id,classId,x,y,hp:100,command:"auto",action:"hunt"});

test("class roles map tanks, strikers and ranged damage dealers",()=>{
  assert.equal(getPartyRole(make("p","paladin")),"frontline");
  assert.equal(getPartyRole(make("d","darkknight")),"frontline");
  assert.equal(getPartyRole(make("b","berserker")),"striker");
  assert.equal(getPartyRole(make("r","ranger")),"backline");
  assert.equal(getPartyRole(make("w","wizard")),"backline");
});

test("paladin and dark knight take forward frontline lanes",()=>{
  const paladin=make("p","paladin"),dark=make("d","darkknight");
  const p=getPartyFormationPoint(paladin,boss,[paladin,dark]);
  const d=getPartyFormationPoint(dark,boss,[paladin,dark]);
  assert.ok(Math.hypot(p.x-boss.x,p.y-boss.y)<Math.hypot(d.x-boss.x,d.y-boss.y)+1);
  assert.notDeepEqual(p,d);
});

test("ranger and wizard hold a wider rear line than frontline tanks",()=>{
  const tank=make("p","paladin"),ranger=make("r","ranger"),wizard=make("w","wizard");
  const party=[tank,ranger,wizard];
  const front=getPartyFormationPoint(tank,boss,party);
  const back=getPartyFormationPoint(ranger,boss,party);
  const magic=getPartyFormationPoint(wizard,boss,party);
  assert.ok(Math.hypot(back.x-boss.x,back.y-boss.y)>Math.hypot(front.x-boss.x,front.y-boss.y));
  assert.ok(Math.hypot(magic.x-back.x,magic.y-back.y)>20);
});

test("same-class hunters receive separated stable slots",()=>{
  const a=make("r1","ranger"),b=make("r2","ranger");
  const party=[a,b];
  const pa=getPartyFormationPoint(a,boss,party),pb=getPartyFormationPoint(b,boss,party);
  assert.ok(Math.hypot(pa.x-pb.x,pa.y-pb.y)>=11.9);
  assert.deepEqual(pa,getPartyFormationPoint(a,boss,party));
});

test("service, resting and downed hunters do not distort the active formation",()=>{
  const ranger=make("r","ranger"),tank=make("p","paladin");
  const service={...make("service","wizard",900,900),action:"sleep"};
  const down={...make("down","berserker",800,800),hp:0};
  const point=getPartyFormationPoint(ranger,boss,[ranger,tank,service,down]);
  const baseline=getPartyFormationPoint(ranger,boss,[ranger,tank]);
  assert.deepEqual(point,baseline);
});

test("missing allies and target still produce a safe null result",()=>{
  assert.equal(getPartyFormationPoint(null,boss,[]),null);
  assert.equal(getPartyFormationPoint(make("r","ranger"),null,[]),null);
  assert.ok(Number.isFinite(getPartyFormationPoint(make("r","ranger"),boss,[]).x));
});
