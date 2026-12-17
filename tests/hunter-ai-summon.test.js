import test from "node:test";
import assert from "node:assert/strict";
import { selectMonsterTarget } from "../src/hunter-ai.js";
test("hunters prioritize nearby boss summons to clear pressure around the party",()=>{
 const hunter={id:"h1",classId:"berserker",x:100,y:100,hp:100,maxHp:100,target:null};
 const boss={id:"boss",boss:true,alive:true,hp:800,maxHp:1000,trait:"dragon",x:105,y:100};
 const add={id:"add",summoned:true,alive:true,hp:45,maxHp:45,trait:"wolf",x:115,y:100};
 assert.equal(selectMonsterTarget(hunter,[boss,add],[]).id,"add");
});
