import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { projectIso, getTerrainType, getHunterPalette, getHunterSpriteProfile, getBuildingStyle, getMonsterArchetype, ISO_TILE_WIDTH, ISO_TILE_HEIGHT } from "../src/render.js";

test("isometric projection uses the intended 2:1 pixel-art tile geometry", () => {
  const a = projectIso(0, 0);
  const b = projectIso(1, 0);
  const c = projectIso(0, 1);
  assert.equal(b.x - a.x, 28);
  assert.equal(b.y - a.y, 14);
  assert.equal(c.x - a.x, -28);
  assert.equal(c.y - a.y, 14);
  assert.equal(ISO_TILE_WIDTH / ISO_TILE_HEIGHT, 2);
});

test("village ground includes grass, roads, river and a bridge crossing", () => {
  assert.equal(getTerrainType(2, 2), "grass");
  assert.equal(getTerrainType(12, 3), "path");
  assert.equal(getTerrainType(4, 7), "path");
  assert.equal(getTerrainType(18, 3), "water");
  assert.equal(getTerrainType(18, 7), "bridge");
});

test("all five hunter classes receive distinct original sprite palettes", () => {
  const ids = ["berserker", "ranger", "paladin", "wizard", "darkknight"];
  const palettes = ids.map(getHunterPalette);
  assert.ok(palettes.every(p => p.length === 4 && p.every(c => /^#[0-9a-f]{6}$/i.test(c))));
  assert.equal(new Set(palettes.map(p => p.join(","))).size, ids.length);
});

test("monster visual archetypes distinguish dragons, wolves, wraiths, golems and slimes", () => {
  assert.equal(getMonsterArchetype({ type: "遠古巨龍" }), "dragon");
  assert.equal(getMonsterArchetype({ type: "霜牙狼" }), "wolf");
  assert.equal(getMonsterArchetype({ type: "幽魂守衛" }), "wraith");
  assert.equal(getMonsterArchetype({ type: "岩石魔像" }), "golem");
  assert.equal(getMonsterArchetype({ type: "毒液史萊姆" }), "slime");
  assert.equal(getMonsterArchetype({ type: "腐化魔物" }), "fiend");
});


test("hunter classes now expose distinct detailed sprite profiles rather than flat palette swatches",()=>{
 const ids=["berserker","ranger","paladin","wizard","darkknight"];
 const profiles=ids.map(getHunterSpriteProfile);
 assert.equal(new Set(profiles.map(p=>p.cloth)).size,5);
 assert.ok(profiles.every(p=>p.dark&&p.skin&&p.metal&&p.accent&&p.hair));
});
test("major village buildings have unique architectural styles and material palettes",()=>{
 const ids=["hall","restaurant","infirmary","inn","tavern","forge","academy","library","warehouse"];
 const styles=ids.map(getBuildingStyle);
 assert.ok(styles.every(s=>s.wall&&s.roof&&s.trim&&s.shape));
 assert.ok(new Set(styles.map(s=>s.roof)).size>=7);
});

test("active game viewport is a real Three.js perspective 3D world, not the legacy 2D canvas",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 const entry=readFileSync(new URL("../index.html",import.meta.url),"utf8");
 const ui=readFileSync(new URL("../src/ui.js",import.meta.url),"utf8");
 const main=readFileSync(new URL("../src/main.js",import.meta.url),"utf8");
 assert.match(source,/new THREE\.WebGLRenderer/);
 assert.match(source,/new THREE\.PerspectiveCamera/);
 assert.match(source,/new OrbitControls/);
 assert.match(source,/THREE\.DirectionalLight/);
 assert.match(source,/shadowMap\.enabled=true/);
 assert.match(source,/function makeHunter/);
 assert.match(source,/function makeMonster/);
 assert.match(source,/function createZoneScene/);
 assert.equal((source.match(/name:"/g)||[]).length>=8,true);
 assert.match(entry,/three@0\.169\.0/);
 assert.match(ui,/<div id="world" class="three-world"/);
 assert.match(main,/from "\.\/render3d\.js"/);
});


test("3D combat HUD projects unit nameplates, live health bars and damage feedback",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 const css=readFileSync(new URL("../src/style.css",import.meta.url),"utf8");
 assert.match(source,/function syncUnitHud\(state\)/);
 assert.match(source,/new THREE\.Vector3\(position\.x/);
 assert.match(source,/function spawnDamageText/);
 assert.match(source,/old-item\.hp/);
 assert.match(source,/kind==="boss"/);
 assert.match(css,/\.three-hud-layer/);
 assert.match(css,/@keyframes damage-rise/);
});

test("3D monsters have animated dragon wings and tails, wolf tails, wraith wisps and slime squash",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/const wings=\[\]/);
 assert.match(source,/u\.wings\?\.forEach/);
 assert.match(source,/u\.tail\.rotation\.x/);
 assert.match(source,/u\.wisps\?\.forEach/);
 assert.match(source,/u\.body\.scale\.y/);
});

test("3D hunter movement and attack animation plus impact effects are state-driven",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/item\.action==="attack"/);
 assert.match(source,/item\.action==="hunt"/);
 assert.match(source,/u\.legs\.forEach/);
 assert.match(source,/function spawnCombatImpact/);
 assert.match(source,/function updateCombatEffects/);
 assert.match(source,/item\.hp<old/);
 assert.match(source,/e\.line\.geometry\.dispose\(\)/);
});

test("3D syncGroup closes the unit update loop and keeps action-based animation active",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/function syncGroup\([\s\S]*?for\(const \[id,g\] of map\)/);
 assert.doesNotMatch(source,/u\.legs\?\.forEach\(\(leg,i\)=>Math\.sin/);
});

test("Gemini 3D art pass adds equipment-tier silhouettes, guardian spirits and boss armor",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/gearTier=Math\.max/);
 assert.match(source,/const shoulders=\[\]/);
 assert.match(source,/let legendRing=null,pet=null/);
 assert.match(source,/if\(m\.boss\)/);
 assert.match(source,/bossCore/);
});
test("all eight hunting biomes have distinct landmark details and animated atmosphere particles",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 for(const kind of ["forest","ash","ruins","demon","frozen","swamp","dragon"])assert.ok(source.includes('z.kind==="'+kind+'"'),"missing biome detail: "+kind);
 assert.match(source,/const biomeAtmospheres=\[\]/);
 assert.match(source,/new THREE\.Points/);
 assert.match(source,/field\.particles\.geometry\.attributes\.position/);
});
test("3D village buildings receive timber framing, eaves, lanterns and banners",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/const timber=textured\("wood",\.88\)/);
 assert.match(source,/const eave=/);
 assert.match(source,/const clothBanner=/);
});
test("3D lighting has a continuous day-night intensity cycle",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/const daylight=\(Math\.sin\(t\*\.035-Math\.PI\/2\)\+1\)\*\.5/);
 assert.match(source,/sunLight\.intensity=1\.05\+daylight\*1\.4/);
});

test("main loop publishes every simulation tick while throttling resource text separately",()=>{
 const source=readFileSync(new URL("../src/main.js",import.meta.url),"utf8");
 assert.match(source,/lastRenderedTick=-1/);
 assert.match(source,/if\(state\.tick!==lastRenderedTick\)/);
 assert.match(source,/if\(state\.tick%2===0\)\{const strip/);
});
test("3D hunters use pivoted head and leg joints for continuous skeletal posing",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/const headPivot=new THREE\.Group\(\)/);
 assert.match(source,/const pivot=new THREE\.Group\(\);pivot\.position\.set\(x,1\.25,0\)/);
 assert.match(source,/headPivot,weapon,offhand,shield/);
 assert.match(source,/t=clock\.elapsedTime\+u\.phase/);
});
test("3D character interpolation uses real frame delta instead of a fixed 16ms assumption",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/renderDelta=Math\.min\(clock\.getDelta\(\)\|\|1\/60,\.05\)/);
 assert.match(source,/Math\.exp\(-13\*renderDelta\)/);
 assert.match(source,/updateCombatEffects\(renderDelta\)/);
});
test("3D hunter combat animation has class-specific attacks, guard and spell poses",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 for(const id of ["berserker","ranger","paladin","wizard","darkknight"])assert.ok(source.includes('classId==="'+id+'"'),"missing class animation "+id);
 assert.match(source,/if\(u\.shield\)/);
 assert.match(source,/if\(u\.weapon&&classId==="ranger"\)/);
 assert.match(source,/u\.cape\.rotation\.x/);
});

test("3D renderer emits distinct class skill VFX from real combat attack counters",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/function spawnClassSkillEffect\(hunter,target\)/);
 for(const id of ["berserker","ranger","paladin","wizard","darkknight"])assert.ok(source.includes('hunter.classId==="'+id+'"'),"missing class skill visual "+id);
 assert.match(source,/attacks>u\.lastAttacks/);
 assert.match(source,/lastAttacks:Number\(h\.combatCounters\?\.attacks\)/);
 assert.match(source,/combatEffects\.push\(\{kind:"skill"/);
});
test("elite monsters telegraph special attacks with trait-colored 3D warning rings",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/function spawnMonsterTelegraph\(monster\)/);
 for(const trait of ["poison","frost","curse"])assert.ok(source.includes('monster.trait==="'+trait+'"'),"missing "+trait+" telegraph color");
 assert.match(source,/\(item\.elite\|\|item\.boss\)&&attackCooldown>0&&u\.lastAttackCooldown===0/);
 assert.match(source,/combatEffects\.push\(\{kind:"telegraph"/);
});
test("skill and telegraph visual resources are disposed when their effects expire",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/e\.visual\.traverse\(o=>\{o\.geometry\?\.dispose\(\)/);
 assert.match(source,/scene\.remove\(e\.visual\)/);
});

test("3D renderer creates rarity-colored loot bursts when monsters are defeated",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/function spawnLootBurst\(monster,index,state\)/);
 assert.match(source,/monster\.boss\?"#fbbf24":rare\?"#c084fc":"#8fe3c2"/);
 assert.match(source,/oldHp>0&&monster\.hp<=0/);
 assert.match(source,/combatEffects\.push\(\{kind:"loot"/);
 assert.match(source,/e\.visual\.position\.y=\.7\+Math\.sin\(p\*Math\.PI\)\*1\.45/);
});
test("loot, class skills and telegraphs share deterministic visual cleanup",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/e\.visual\.traverse\(o=>\{o\.geometry\?\.dispose\(\)/);
 assert.match(source,/combatEffects\.splice\(i,1\)/);
 assert.match(source,/previousMonsterHealth=new Map\(\)/);
});

test("3D buildings gain distinct architectural modules at higher upgrade tiers",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/const tier=Math\.min\(5,lv\)/);
 for(const tier of [2,3,4,5])assert.match(source,new RegExp(`tier>=${tier}`));
 assert.match(source,/if\(id==="hall"&&tier>=3\)/);
 assert.match(source,/if\(id==="academy"&&tier>=2\)/);
 assert.match(source,/if\(id==="forge"&&tier>=2\)/);
});
test("building meshes rebuild on actual level changes instead of only scaling",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/g\.userData\.level!==level/);
 assert.match(source,/g=makeBuilding\(id,b,level\)/);
 assert.doesNotMatch(source,/g\.scale\.setScalar\(1\+Math\.max\(0,\(state\.buildings/);
});
test("hunter 3D models include articulated wrists, gloves and individual fingers",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/const hands=\[\]/);
 assert.match(source,/const wrist=new THREE\.Group\(\)/);
 assert.match(source,/for\(let f=0;f<4;f\+\+\)/);
 assert.match(source,/hands,legs,aura/);
 assert.match(source,/u\.hands\?\.forEach/);
});
test("monster attacks produce a strike trail and lunge tied to real hunter HP loss",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/function spawnMonsterStrike\(monster,hunter,state\)/);
 assert.match(source,/if\(monster\)spawnMonsterStrike\(monster,item,state\)/);
 assert.match(source,/visual\.userData\.attackAt=clock\.getElapsedTime\(\)/);
 assert.match(source,/const elapsed=now-\(u\.attackAt\?\?-10\)/);
 assert.match(source,/e\.kind==="monsterStrike"/);
});

test("3D renderer uses procedural terrain materials and closer Gemini-style framing",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/function surfaceTexture\(kind\)/);
 assert.match(source,/new THREE\.CanvasTexture\(canvas\)/);
 assert.match(source,/textured\("grass",1\)/);
 assert.match(source,/textured\("cobble",\.94\)/);
 assert.match(source,/camera\.position\.set\(0,112,138\)/);
 assert.match(source,/controls\.minDistance=24/);
});
test("hunters and monsters share the same world coordinate transform during live hunting",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/function positionForHunter\(h,state=lastState\)/);
 assert.match(source,/zone\.center\[0\]\+\(Number\(h\.x\?\?300\)-700\)\*\.16/);
 assert.match(source,/positionForHunter\(h,state\)/);
 assert.match(source,/positionForMonster\(m,i,state\)/);
 assert.match(source,/currently selected hunting biome/);
 assert.match(source,/camera\.position\.add\(offset\);controls\.target\.add\(offset\)/);
});
test("placed building meshes rebuild when actual footprint differs from preview geometry",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/g\.userData\.footprintW!==\(b\.width\|\|2\)/);
 assert.match(source,/g\.userData\.footprintD!==\(b\.height\|\|2\)/);
 assert.match(source,/footprintW:b\.width\|\|2,footprintD:b\.height\|\|2/);
});

test("3D biomes contain layered natural scenery instead of only primitive arena props",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 for(const helper of ["function makeGrassPatch","function makeMushroom","function makeDeadTree","function makeCrystalCluster","function makeFence","function makeLantern"])assert.ok(source.includes(helper),helper);
 assert.match(source,/new THREE\.IcosahedronGeometry\(r,1\)/);
 assert.match(source,/makeGrassPatch\(g/);
 assert.match(source,/makeMushroom\(g/);
 assert.match(source,/makeDeadTree\(g/);
 assert.match(source,/makeCrystalCluster\(g/);
});
test("village 3D scene adds perimeter fencing, lamps and usable-looking benches",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/for\(let i=0;i<14;i\+\+\)\{const a=i\/14\*Math\.PI\*2,r=82;makeFence/);
 assert.match(source,/makeLantern\(scene/);
 assert.match(source,/new THREE\.BoxGeometry\(5,\.35,1\.4\)/);
});
test("hunters display distinct 3D symbols and poses while using village services",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 for(const action of ["heal","eat","sleep","relax","trade","store"])assert.match(source,new RegExp('symbol\\("'+action+'"'));
 assert.match(source,/activityBadge,activitySymbols/);
 assert.match(source,/const service=\["heal","eat","sleep","relax","trade","store"\]/);
 assert.match(source,/item\.action==="eat"/);
 assert.match(source,/item\.action==="sleep"/);
 assert.match(source,/item\.action==="trade"\|\|item\.action==="store"/);
});
test("fallen hunters receive a distinct downed pose instead of the idle stance",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/item\.action==="down"/);
 assert.match(source,/g\.rotation\.z=\.48/);
});
test("bosses enter a visible enraged second phase at 65 percent health",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/ratio<=\.30\?3:ratio<=\.65\?2:1/);
 assert.match(source,/phaseAura\.visible=phase>1/);
 assert.match(source,/spawnBossPhaseBurst\(\{\.\.\.item,phase\}\)/);
 assert.match(source,/function spawnBossPhaseBurst\(monster\)/);
 assert.match(source,/phaseEffectPlayed<phase/);
});

test("village includes animated residents and market stalls instead of an empty static plaza",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/function makeVillageActor\(/);
 assert.match(source,/function updateVillageActors\(t(?:,state=lastState)?\)/);
 assert.match(source,/makeMarketStall\(scene/);
 assert.match(source,/updateVillageActors\(t(?:,lastState)?\)/);
 assert.match(source,/role==="smith"/);
});
test("monster families have distinct procedural anatomy beyond shared base meshes",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 for(const kind of ["wolf","slime","wraith","golem","fiend"])assert.ok(source.includes('s.kind==="'+kind+'"'),"missing anatomy for "+kind);
 assert.match(source,/const muzzle=/);
 assert.match(source,/const membrane=/);
 assert.match(source,/const halo=add\(g,new THREE\.TorusGeometry/);
 assert.match(source,/const rune=add\(g,new THREE\.BoxGeometry/);
});
test("hunter healing aura opacity returns to its gear-tier baseline after service",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/u\.aura\.material\.opacity=\.45\+u\.gearTier\*\.07/);
});

test("five hunter classes have distinct 3D head silhouettes and gear-tier armor details",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 for(const id of ["wizard","ranger","paladin","darkknight"])assert.ok(source.includes('h.classId==="'+id+'"'));
 assert.match(source,/classHeadpiece/);
 assert.match(source,/chestTrim/);
 assert.match(source,/gearTier>=4/);
 assert.match(source,/lastHp:Number\(h.hp\)/);
});
test("hunter damage causes a short state-driven recoil animation",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/hitPulse=hitAge>=0&&hitAge<\.24/);
 assert.match(source,/g\.position\.y=hitPulse\*\.18/);
 assert.match(source,/g\.rotation\.z=.*hitPulse\*\.12/);
});

test("3D add helper wraps raw geometries before assigning transforms",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/if\(o\?\.isBufferGeometry\)o=new THREE\.Mesh\(o,mat\("#8a8a8a",\.9\)\)/);
 assert.match(source,/if\(!o\?\.isObject3D\)throw new TypeError\("add\(\) expects a THREE\.Object3D or BufferGeometry"\)/);
 assert.match(source,/const ground=shadow\(add\(scene,new THREE\.PlaneGeometry/);
 assert.match(source,/const plaza=shadow\(add\(scene,new THREE\.CylinderGeometry/);
});
test("all createWorld raw geometry placements are supported by the shared add helper",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 const world=source.slice(source.indexOf("function createWorld"),source.indexOf("function setup"));
 for(const type of ["PlaneGeometry","CylinderGeometry","DodecahedronGeometry","BoxGeometry"])assert.ok(world.includes("new THREE."+type));
 assert.match(source,/isBufferGeometry/);
});
test("site declares a local SVG favicon rather than requesting a missing favicon.ico",()=>{
 const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
 assert.match(html,/rel="icon"[^>]+href="\.\/favicon\.svg"/);
});

test("all major shop, craft, civic and service buildings have distinct 3D landmark props",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 for(const id of ["weaponShop","armorShop","accessoryShop","potionShop","alchemist","refinery","processing","courage","exchange","bank","bounty","warehouse","training","library","academy","restaurant","tavern","inn"])
  assert.ok(source.includes('id==="'+id+'"'),"missing 3D landmark for "+id);
 assert.match(source,/new THREE\.TorusGeometry\(\.82,\.13/);
 assert.match(source,/new THREE\.OctahedronGeometry\(1\.05,1\)/);
 assert.match(source,/new THREE\.BoxGeometry\(1\.7,1\.15,1\.35\)/);
});
test("building landmark props are attached to each building root and inherit upgrade tiers",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/const addProp=\(geo,x,y,z,material,rotationY=0\)=>\{const mesh=shadow\(add\(root,geo,x,y,z\)\)/);
 assert.match(source,/const tier=Math\.min\(5,lv\)/);
 assert.match(source,/root\.userData=\{id,level:lv,tier/);
});

test("all gameplay building IDs have named 3D styles and readable sign labels",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 for(const id of ["hall","exchange","bounty","restaurant","tavern","inn","infirmary","training","academy","forge","weaponShop","armorShop","accessoryShop","potionShop","refinery","processing","alchemist","bank","courage","fountain","library","warehouse"]){
  assert.ok(source.includes(id+":[\""),"missing style for "+id);
  assert.ok(source.includes(id+':"'),"missing sign label for "+id);
 }
 assert.match(source,/new THREE\.CanvasTexture\(signCanvas\)/);
 assert.match(source,/new THREE\.PlaneGeometry\(2\.55,\.72\)/);
});
test("village residents follow schedules to real built facilities rather than wandering around a fixed home",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/guard:\["bounty","hall"\]/);
 assert.match(source,/merchant:\["exchange","weaponShop","armorShop","accessoryShop","potionShop"\]/);
 assert.match(source,/smith:\["forge","refinery","processing","alchemist"\]/);
 assert.match(source,/villager:\["restaurant","tavern","inn","infirmary","training","library","academy","warehouse"\]/);
 assert.match(source,/state\?\.buildings\?\.\[id\]\?\.level/);
 assert.match(source,/buildingMeshes\.has\(id\)/);
 assert.match(source,/function updateVillageActors\(t,state=lastState\)/);
 assert.match(source,/updateVillageActors\(t,lastState\)/);
});


test("village residents attach to the active scene and animate between built facilities",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 const start=source.indexOf("function makeVillageActor(");
 const end=source.indexOf("\nfunction makeBuilding(",start);
 const actorFactory=source.slice(start,end);
 assert.ok(start>=0&&end>start,"makeVillageActor must be a complete, independently testable function");
 assert.match(actorFactory,/scene\.add\(g\);villageActors\.push\(g\);return g;/);
 assert.doesNotMatch(actorFactory,/\bgroup\.add\(g\)/);
 assert.match(source,/const route=\[null,\.\.\.stops,null\]/);
 assert.match(source,/const working=!travel&&!!route\[slot\]/);
 assert.match(source,/building\.userData\.footprintD/);
});

test("hunters face their live monster target while approaching and attacking",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/targetPosition=target\?positionForMonster\(target,Math\.max\(0,targetIndex\),lastState\):null/);
 assert.match(source,/g\.rotation\.y=facing!==null\?facing\+\(attack\?Math\.sin\(cycle\*\.5\)\*\.055:0\)/);
});

test("monsters show a live target ring and recoil when their health decreases",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/const targetRing=new THREE\.Mesh\(new THREE\.RingGeometry/);
 assert.match(source,/targetRing\.visible=focused/);
 assert.match(source,/focused=\(lastState\?\.hunters\|\|\[\]\)\.some\(h=>h\.target===item\.id/);
 assert.match(source,/if\(Number\(item\.hp\)<\(u\.lastHp\?\?Number\(item\.hp\)\)\)u\.hitAt=now/);
 assert.match(source,/g\.scale\.setScalar\(sc\*\(1\+hitPulse\*\.09\)\)/);
 assert.match(source,/g\.rotation\.z=.*hitPulse\*\.12/);
});

test("each of the eight hunting biomes has a navigable gate and a distinct crest",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 const start=source.indexOf("function createZoneScene("),end=source.indexOf("\nfunction createWorld(",start);
 const zone=source.slice(start,end);
 assert.ok(start>=0&&end>start,"zone scene factory must exist");
 assert.match(zone,/new THREE\.BoxGeometry\(8,\.14,64\)/);
 assert.match(zone,/new THREE\.TorusGeometry\(7\.15,\.72,9,40,Math\.PI\)/);
 assert.match(zone,/const gateSigil=/);
 for(const kind of ["forest","ash","ruins","demon","frozen","swamp","abyss","dragon"])assert.ok(zone.includes('z.kind==="'+kind+'"'),"missing distinct gate identity for "+kind);
 assert.match(zone,/emissiveIntensity:1\.2/);
});

test("world-projected unit HUD communicates hunter class and current activity",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 for(const action of ["idle","hunt","attack","heal","eat","sleep","relax","trade","store","down"])assert.ok(source.includes(action+':"'),"missing HUD action label "+action);
 for(const cls of ["berserker","ranger","paladin","wizard","darkknight"])assert.ok(source.includes(cls+':"'),"missing HUD class label "+cls);
 assert.match(source,/classLabels\[item\.classId\]/);
 assert.match(source,/actionLabels\[item\.action\]/);
 assert.match(source,/item\.elite\?"精英魔物"/);
});

test("equipped weapon, armor and accessory IDs produce distinct 3D hunter models",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/const equipped=h\.equipment\|\|\{\}/);
 for(const id of ["ironSword","hunterBow","demonBlade","relicBlade","abyssEdge"])assert.ok(source.includes(id),"missing weapon model "+id);
 for(const id of ["guardianArmor","demonMail","relicPlate","abyssArmor"])assert.ok(source.includes(id),"missing armor model "+id);
 for(const id of ["lifeCharm","demonPendant","relicRing","abyssCore"])assert.ok(source.includes(id),"missing accessory model "+id);
 assert.match(source,/equippedWeapon/);
 assert.match(source,/equippedArmor/);
 assert.match(source,/equippedAccessory/);
});

test("equipment quality and legendary affixes affect 3D equipment appearance",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 for(const quality of ["common","uncommon","rare","epic","legendary"])assert.ok(source.includes(quality+':"'),"missing quality palette "+quality);
 assert.match(source,/affixes\.weapon\?\.quality==="legendary"/);
 assert.match(source,/affixes\.armor\?\.quality==="epic"\|\|affixes\.armor\?\.quality==="legendary"/);
});

test("3D hunter models rebuild when equipped items, reforges or enhancement level change",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/equipmentSignature:JSON\.stringify\(\[equipped,affixes,h\.gearLevel\|\|h\.gear\|\|0\]\)/);
 assert.match(source,/signature!==g\.userData\.equipmentSignature/);
 assert.match(source,/map\.delete\(id\);g=null/);
});

test("hunters return to the 3D village while using services and stay in the biome while hunting",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 const start=source.indexOf("function positionForHunter(");
 const end=source.indexOf("\nfunction positionForMonster(",start);
 const transform=source.slice(start,end);
 assert.ok(start>=0&&end>start,"hunter world transform must exist");
 for(const action of ["heal","eat","sleep","relax","trade","store"])assert.ok(transform.includes('"'+action+'"'),"missing village service action "+action);
 assert.match(transform,/\(Number\(h\.x\?\?480\)-480\)\*\.185/);
 assert.match(transform,/zone\.center\[0\]\+\(Number\(h\.x\?\?300\)-700\)\*\.16/);
});

test("hunters targeting the same monster form melee and ranged combat rows",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 const start=source.indexOf("function positionForHunter("),end=source.indexOf("\nfunction positionForMonster(",start);
 const transform=source.slice(start,end);
 assert.ok(start>=0&&end>start,"hunter transform must be independently testable");
 assert.match(transform,/h\.action!=="attack"\|\|!h\.target/);
 assert.match(transform,/party=\(state\?\.hunters\|\|\[\]\)\.filter/);
 assert.match(transform,/const ranged=h\.classId==="ranger"\|\|h\.classId==="wizard"/);
 assert.match(transform,/const radius=ranged\?7\.1:3\.25/);
 assert.match(transform,/roleSlot\/roleCount/);
});

test("boss attack telegraphs have a larger arena-wide danger ring and longer warning window",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 const start=source.indexOf("function spawnMonsterTelegraph("),end=source.indexOf("\nfunction spawnMonsterStrike(",start);
 const telegraph=source.slice(start,end);
 assert.ok(start>=0&&end>start,"monster telegraph factory must exist");
 assert.match(telegraph,/const boss=!!monster\.boss/);
 assert.match(telegraph,/const radius=boss\?\(phase===3\?6\.35:phase===2\?5\.75:5\.25\):2\.1/);
 assert.match(telegraph,/const marks=boss\?\(phase===3\?24:phase===2\?20:16\):8/);
 assert.match(telegraph,/life:boss\?\(phase===3\?1\.45:1\.2\):\.72/);
 assert.match(telegraph,/const spokes=new THREE\.Group\(\)/);
});

test("monster death renders item-specific loot orbs that fly to the hunter who collected them",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/function spawnLootPickupFlow\(monster,index,state\)/);
 assert.match(source,/monster\.lastLoot/);
 assert.match(source,/monster\.lastKillerId/);
 assert.match(source,/kind:"lootPickup"/);
 assert.match(source,/e\.visual\.position\.lerpVectors\(e\.from,e\.to,eased\)/);
 assert.match(source,/spawnLootPickupFlow\(monster,i,state\)/);
 for(const item of ["wood","stone","leather","essence","herbs","iron","monsterCores","rareEssence","ancientRelic","demonSigil"])assert.ok(source.includes(item+":"),"missing loot visual palette for "+item);
});
test("boss second phase is supported by live simulation and has a distinct combat escalation cue",()=>{
 const game=readFileSync(new URL("../src/game.js",import.meta.url),"utf8");
 const combat=readFileSync(new URL("../src/combat.js",import.meta.url),"utf8");
 assert.match(game,/updateMonsterPhase\(state,\s*target\)/);
 assert.match(game,/狂暴第二階段/);
 assert.match(combat,/phaseMultiplier = phase === 3 \? 1\.65 : phase === 2 \? 1\.3 : 1/);
 assert.match(combat,/phase === 3 \? 5 : phase === 2 \? 4 : 3/);
});


test("boss renderer exposes phase-three execution telegraphs, aura escalation, and live phase HUD",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 const telegraph=source.slice(source.indexOf("function spawnMonsterTelegraph("),source.indexOf("\nfunction spawnMonsterStrike(",source.indexOf("function spawnMonsterTelegraph(")));
 assert.match(telegraph,/phase===3\?6\.35:phase===2\?5\.75:5\.25/);
 assert.match(telegraph,/phase===3\?24:phase===2\?20:16/);
 assert.match(telegraph,/phase===3\?8:phase===2\?6:4/);
 assert.match(source,/phase===3\?"#ff9d3d":phase===2\?"#ff526d"/);
 assert.match(source,/首領 · P/);
 assert.match(source,/phaseEffectPlayed<phase/);
});

test("learned class skill trees add visible rank-scaled 3D combat embellishments",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/const treeRank=Math\.min\(3,\(hunter\.treeSkills\|\|\[\]\)\.length\)/);
 assert.match(source,/treeRank>=2/);
 assert.match(source,/empowered=new THREE\.Mesh\(new THREE\.TorusGeometry/);
});

test("monster 3D attack animation is driven by simulation attack ticks and species anatomy",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/item\.lastAttackTick!==u\.lastAttackTick/);
 for(const kind of ["wolf","golem","dragon","wraith","slime"])assert.ok(source.includes(`u.kind==="${kind}"`),"missing "+kind+" attack animation");
});

test("3D monster rendering consumes wilderness behavior state",()=>{
 const source=readFileSync(new URL("../src/render3d.js",import.meta.url),"utf8");
 assert.match(source,/item\.behaviorState/);
 assert.match(source,/behaviorState==="pursue"/);
});
