import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const ZONES = {
  corruptedForest:{name:"腐化森林",center:[0,-205],ground:"#284b32",accent:"#76a85b",fog:"#172b25",kind:"forest"},
  ashWastes:{name:"灰燼荒原",center:[145,-145],ground:"#665044",accent:"#d18a55",fog:"#33251f",kind:"ash"},
  ancientRuins:{name:"古代遺跡",center:[205,0],ground:"#68645b",accent:"#c5b27a",fog:"#292a2b",kind:"ruins"},
  demonFrontier:{name:"魔界前線",center:[145,145],ground:"#542b37",accent:"#e16c55",fog:"#2b1422",kind:"demon"},
  frozenTundra:{name:"永凍雪原",center:[0,205],ground:"#54727d",accent:"#b6e5ef",fog:"#1c303d",kind:"frozen"},
  cursedSwamp:{name:"詛咒沼澤",center:[-145,145],ground:"#354c3d",accent:"#8fbd67",fog:"#182b28",kind:"swamp"},
  abyssalRift:{name:"深淵裂隙",center:[-205,0],ground:"#392744",accent:"#d17aff",fog:"#21132e",kind:"abyss"},
  dragonGrave:{name:"古龍墓地",center:[-145,-145],ground:"#59463b",accent:"#d5a36b",fog:"#30221d",kind:"dragon"}
};
const CLASS_STYLE = {
  berserker:{armor:"#a94339",cloth:"#542b2b",metal:"#d7a66c",glow:"#ff9b54",weapon:"axe"},
  ranger:{armor:"#587c49",cloth:"#25432e",metal:"#b8a36f",glow:"#b8e27c",weapon:"bow"},
  paladin:{armor:"#c2a85d",cloth:"#253d6b",metal:"#e9dfc3",glow:"#fff0a0",weapon:"sword"},
  wizard:{armor:"#7960ad",cloth:"#382d63",metal:"#bba4db",glow:"#b88bff",weapon:"staff"},
  darkknight:{armor:"#66516f",cloth:"#292435",metal:"#b3a0b9",glow:"#e47b9b",weapon:"greatsword"}
};
const MONSTER_STYLE = [
  {main:"#79a85d",dark:"#35533a",glow:"#d6f18a",kind:"slime"},
  {main:"#8b6654",dark:"#45352f",glow:"#ffb46a",kind:"wolf"},
  {main:"#657b8f",dark:"#34445d",glow:"#9ce7ff",kind:"wraith"},
  {main:"#8a806c",dark:"#4a4a42",glow:"#f2cb77",kind:"golem"},
  {main:"#9c514c",dark:"#4c2934",glow:"#ff9b75",kind:"fiend"},
  {main:"#a34e40",dark:"#512c31",glow:"#ffce7a",kind:"dragon"}
];
let renderer=null,scene=null,camera=null,controls=null,mount=null,raf=0,lastState=null,lastZoneId=null;
let hunterMeshes=new Map(),monsterMeshes=new Map(),buildingMeshes=new Map(),zoneGroups={};
let hudLayer=null,hudNodes=new Map(),previousHp=new Map(),previousMonsterHealth=new Map();
let previousExpeditionEventId=null,lastMonsterSkillEventId=null;
const combatEffects=[];
let clock=new THREE.Clock(),lastSize={w:0,h:0},renderDelta=1/60;
let sunLight=null,hemiLight=null;
const biomeAtmospheres=[];
const villageActors=[];
const surfaceTextures=new Map();
function surfaceTexture(kind){
 if(surfaceTextures.has(kind))return surfaceTextures.get(kind);
 const canvas=document.createElement("canvas");canvas.width=512;canvas.height=512;
 const ctx=canvas.getContext("2d");
 const palettes={
  grass:["#354d35","#536b42","#263d2e","#8b9b62"],
  stone:["#55534c","#79756a","#34332f","#aaa18b"],
  cobble:["#777266","#a49a83","#514d45","#c2b89f"],
  dirt:["#604a37","#806044","#3c3027","#a17a50"],
  roof:["#573d36","#81564a","#392d2a","#a16e5c"],
  wood:["#4a3326","#775039","#2e211b","#a1744b"]
 };
 const p=palettes[kind]||palettes.stone;ctx.fillStyle=p[0];ctx.fillRect(0,0,512,512);
 for(let y=0;y<512;y+=64){
  for(let x=0;x<512;x+=64){
   const seed=Math.sin(x*12.9898+y*78.233)*43758.5453,shade=seed-Math.floor(seed);
   ctx.fillStyle=shade>.5?p[1]:p[2];ctx.globalAlpha=.2+shade*.16;
   const ox=(y/64%2)*-32;ctx.fillRect(x+ox+2,y+2,58,58);
   ctx.globalAlpha=.7;ctx.strokeStyle=p[3];ctx.lineWidth=2;
   if(kind==="cobble"||kind==="stone"){ctx.strokeRect(x+ox+2,y+2,58,58);}
   else if(kind==="roof"){ctx.beginPath();ctx.moveTo(x+ox,y+12);ctx.lineTo(x+ox+64,y+12);ctx.moveTo(x+ox+8,y+36);ctx.lineTo(x+ox+56,y+36);ctx.stroke();}
   else if(kind==="wood"){for(let k=0;k<4;k++){ctx.beginPath();ctx.moveTo(x+ox+5,y+8+k*14);ctx.lineTo(x+ox+58,y+8+k*14);ctx.stroke();}}
  }
 }
 ctx.globalAlpha=1;
 for(let i=0;i<2200;i++){const x=(i*97)%512,y=(i*193)%512;ctx.fillStyle=i%2?p[1]:p[3];ctx.globalAlpha=.12;ctx.fillRect(x,y,2+(i%3),2+(i%3));}
 ctx.globalAlpha=1;
 const texture=new THREE.CanvasTexture(canvas);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
 texture.repeat.set(kind==="grass"?16:kind==="cobble"?8:kind==="dirt"?12:4,kind==="grass"?16:kind==="cobble"?8:kind==="dirt"?12:4);
 texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;surfaceTextures.set(kind,texture);return texture;
}
const textured=(kind,roughness=.9)=>new THREE.MeshStandardMaterial({map:surfaceTexture(kind),roughness});
const mat=(color,roughness=.82,metalness=0,emissive=null)=>new THREE.MeshStandardMaterial({color,roughness,metalness,...(emissive?{emissive,emissiveIntensity:.42}:{})});
const box=(w,h,d,m)=>new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);
// Accept either a ready Object3D or raw BufferGeometry. Scene builders use both.
const add=(g,o,x=0,y=0,z=0)=>{
 if(o?.isBufferGeometry)o=new THREE.Mesh(o,mat("#8a8a8a",.9));
 if(!o?.isObject3D)throw new TypeError("add() expects a THREE.Object3D or BufferGeometry");
 o.position.set(x,y,z);g.add(o);return o;
};
function shadow(mesh){mesh.castShadow=true;mesh.receiveShadow=true;return mesh;}
function makeTree(group,x,z,scale=1,variant=0){
 const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(scale);
 const bark=mat(variant?"#493526":"#63452d"),wood=mat("#785338");
 const trunk=shadow(add(g,new THREE.CylinderGeometry(.58,1.05,8.5,9),0,4.25,0));trunk.material=bark;
 for(let i=0;i<4;i++){const a=i*Math.PI*.5+.35,branch=shadow(add(g,new THREE.CylinderGeometry(.18,.34,4.8,7),Math.cos(a)*1.5,7.1,Math.sin(a)*1.5));branch.material=wood;branch.rotation.z=Math.cos(a)*-.55;branch.rotation.x=Math.sin(a)*.55;}
 const palette=variant?["#284d38","#356c46","#4c8753","#6c9251"]:["#31583a","#477849","#679451","#83a85b"];
 const clusters=[[0,10,0,5.8],[3.5,11,.8,4.2],[-3.4,11.2,-.5,4.3],[0,13.3,2.8,4.1],[0,12.8,-3.1,4.2],[2,8.8,-2.6,3.3],[-2.5,9.1,2.4,3.5]];
 clusters.forEach(([cx,cy,cz,r],i)=>{const crown=shadow(add(g,new THREE.IcosahedronGeometry(r,1),cx,cy,cz));crown.material=mat(palette[i%palette.length],.88);crown.rotation.set(i*.31,i*.73,i*.19);});
 for(let i=0;i<5;i++){const leaf=add(g,new THREE.SphereGeometry(.55,7,6),Math.sin(i*2.4)*4,10+(i%2)*2,Math.cos(i*2.4)*3);leaf.material=mat(palette[(i+2)%palette.length]);}
 group.add(g);return g;
}
function makeRock(group,x,z,scale=1,color="#77776d"){
 const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(scale);
 const a=shadow(add(g,new THREE.DodecahedronGeometry(3.1,1),0,2,0));a.material=mat(color);
 const b=shadow(add(g,new THREE.DodecahedronGeometry(1.7,1),2.1,3.2,.5));b.material=mat("#aaa18a");
 const pebble=shadow(add(g,new THREE.DodecahedronGeometry(.85,0),-2.5,1.1,1.5));pebble.material=mat("#625f58");
 group.add(g);return g;
}
function makeGrassPatch(group,x,z,scale=1,color="#71894c"){
 const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(scale);const blade=mat(color);
 for(let i=0;i<5;i++){const a=i*Math.PI*2/5,mesh=shadow(add(g,new THREE.ConeGeometry(.22,1.7+(i%3)*.35,4),Math.cos(a)*.42,.78,Math.sin(a)*.42));mesh.material=blade;mesh.rotation.z=Math.sin(a)*.3;mesh.rotation.x=Math.cos(a)*.3;}
 group.add(g);return g;
}
function makeMushroom(group,x,z,scale=1,color="#c76c56"){
 const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(scale);
 const stem=shadow(add(g,new THREE.CylinderGeometry(.22,.3,1.35,8),0,.68,0));stem.material=mat("#e6d9b8");
 const cap=shadow(add(g,new THREE.SphereGeometry(.88,10,7,0,Math.PI*2,0,Math.PI*.58),0,1.42,0));cap.material=mat(color,.48);
 for(let i=0;i<4;i++){const spot=add(g,new THREE.SphereGeometry(.1,6,5),Math.cos(i*1.57)*.48,1.82,Math.sin(i*1.57)*.48);spot.material=mat("#f3dfbd");}
 group.add(g);return g;
}
function makeDeadTree(group,x,z,scale=1){
 const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(scale);const bark=mat("#594437");
 const trunk=shadow(add(g,new THREE.CylinderGeometry(.55,.95,10,7),0,5,0));trunk.material=bark;
 for(const [sx,sy,sz,rx,rz] of [[-2,7,0,-.7,-.4],[2,8,.2,.65,.5],[-1,9,-.3,-.5,.25],[1,6,.3,.5,-.45]]){const limb=shadow(add(g,new THREE.CylinderGeometry(.16,.32,5,6),sx,sy,sz));limb.material=bark;limb.rotation.x=rx;limb.rotation.z=rz;}
 group.add(g);return g;
}
function makeCrystalCluster(group,x,z,scale=1,color="#a879db"){
 const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(scale);const crystal=mat(color,.16,.38,color);
 for(let i=0;i<3;i++){const h=4.5+i%2*2.5,mesh=shadow(add(g,new THREE.OctahedronGeometry(1.15+i*.18,1),(i-1)*1.25,h*.48,(i%2)*.9));mesh.material=crystal;mesh.scale.y=h/2.3;mesh.rotation.z=(i-1)*.12;}
 group.add(g);return g;
}
function makeFence(group,x,z,length=10,rotation=0,color="#755238"){
 const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rotation;const wood=mat(color);
 for(let i=0;i<2;i++){const rail=shadow(add(g,new THREE.BoxGeometry(length,.38,.42),0,1.05+i*1.25,0));rail.material=wood;}
 for(let i=0;i<=Math.max(2,Math.floor(length/3));i++){const px=-length/2+i*length/Math.max(2,Math.floor(length/3)),post=shadow(add(g,new THREE.BoxGeometry(.55,3,.58),px,1.5,0));post.material=wood;const cap=add(g,new THREE.ConeGeometry(.42,.65,4),px,3.25,0);cap.material=wood;}
 group.add(g);return g;
}
function makeLantern(group,x,z,scale=1){
 const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(scale);const metal=mat("#4a4035",.38,.65),glow=mat("#ffd58a",.2,0,"#ffae45");
 const post=shadow(add(g,new THREE.CylinderGeometry(.18,.28,5,8),0,2.5,0));post.material=metal;
 const cap=shadow(add(g,new THREE.ConeGeometry(.8,.7,6),0,5.55,0));cap.material=metal;
 const light=add(g,new THREE.OctahedronGeometry(.48,1),0,4.8,0);light.material=glow;
 group.add(g);return g;
}

function makeMarketStall(group,x,z,rotation=0,accent="#a94f3e"){
 const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rotation;
 const wood=mat("#765039"),cloth=mat(accent,.82),trim=mat("#d7b878",.55);
 const counter=shadow(add(g,new THREE.BoxGeometry(6,2.2,3),0,1.25,0));counter.material=wood;
 for(const px of [-2.55,2.55]){const post=shadow(add(g,new THREE.BoxGeometry(.24,5.3,.24),px,3.1,-1.1));post.material=wood;}
 const canopy=shadow(add(g,new THREE.BoxGeometry(7,.28,4.2),0,5.55,-.8));canopy.material=cloth;
 for(let i=0;i<7;i++){const valance=add(g,new THREE.BoxGeometry(1,.7,.12),-3+i,5.08,1.22);valance.material=cloth;}
 const sign=shadow(add(g,new THREE.BoxGeometry(2.8,.85,.2),0,4.5,1.35));sign.material=trim;
 for(let i=0;i<4;i++){const crate=shadow(add(g,new THREE.BoxGeometry(.85,.8,.85),-1.8+(i%2)*1.1,2.7+(i>1?.65:0),.25));crate.material=mat(i%2?"#8b613d":"#a0784b");}
 group.add(g);return g;
}
function makeVillageActor(x,z,role="villager",index=0){
 const g=new THREE.Group();g.position.set(x,0,z);
 const palette={guard:["#536b82","#39475a","#d0ad74"],merchant:["#9b6048","#513b37","#e3bf7a"],smith:["#725b48","#3d3530","#d58a4e"],villager:["#71865a","#4d5940","#c99b6b"]}[role]||["#71865a","#4d5940","#c99b6b"];
 const cloth=mat(palette[0]),dark=mat(palette[1]),skin=mat("#d8ae87"),metal=mat(palette[2],.4,.45);
 const torso=shadow(add(g,new THREE.CapsuleGeometry(.62,.9,4,8),0,2.25,0));torso.material=cloth;
 const belt=add(g,new THREE.TorusGeometry(.58,.09,5,16),0,1.95,0);belt.material=metal;
 const head=shadow(add(g,new THREE.SphereGeometry(.48,12,10),0,3.45,.03));head.material=skin;
 const hair=shadow(add(g,new THREE.SphereGeometry(.5,10,7,0,Math.PI*2,0,Math.PI*.55),0,3.7,-.03));hair.material=dark;
 for(const px of [-.17,.17]){const eye=add(g,new THREE.SphereGeometry(.045,6,5),px,3.48,.45);eye.material=mat("#302820");}
 const arms=[],legs=[];
 for(const px of [-.78,.78]){const pivot=new THREE.Group();pivot.position.set(px,2.8,0);g.add(pivot);const arm=shadow(add(pivot,new THREE.CapsuleGeometry(.19,.9,4,7),0,-.55,0));arm.material=role==="smith"?metal:cloth;arms.push(pivot);}
 for(const px of [-.28,.28]){const pivot=new THREE.Group();pivot.position.set(px,1.45,0);g.add(pivot);const leg=shadow(add(pivot,new THREE.CapsuleGeometry(.22,.95,4,7),0,-.48,0));leg.material=dark;legs.push(pivot);}
 if(role==="guard"||role==="merchant"){const hat=shadow(add(g,new THREE.ConeGeometry(.58,.62,6),0,4.05,0));hat.material=role==="guard"?metal:cloth;}
 const tool=role==="smith"?shadow(add(g,new THREE.BoxGeometry(.18,1.45,.22),.9,3.05,.1)):null;if(tool)tool.material=metal;
 const routes={guard:["bounty","hall"],merchant:["exchange","weaponShop","armorShop","accessoryShop","potionShop"],smith:["forge","refinery","processing","alchemist"],villager:["restaurant","tavern","inn","infirmary","training","library","academy","warehouse"]};
 g.userData={homeX:x,homeZ:z,phase:index*1.73,speed:.42+(index%3)*.11,role,route:routes[role]||routes.villager,arms,legs,tool};scene.add(g);villageActors.push(g);return g;
}
function makeBuilding(id,b,level=1){
 const root=new THREE.Group();const lv=Math.max(1,level);
 const styles={
 hall:["#b28b5b","#743d35","#d9bb83"],restaurant:["#d2a66f","#9a573d","#f0d39a"],
 infirmary:["#c8c9b8","#647f91","#e4e5cf"],inn:["#b58c65","#5b493e","#e4c38d"],
 tavern:["#a8794f","#4b6845","#e9c17b"],training:["#aa936c","#67513d","#d7c08c"],
 academy:["#b4a17b","#515b79","#e3d09b"],forge:["#85705b","#44464f","#e6a05c"],
 library:["#9f8b70","#43584b","#d8c38e"],warehouse:["#a1845e","#594535","#d3b17c"],
 bank:["#b29b71","#526070","#e4d09b"],fountain:["#8b9c91","#547d91","#b8e7e3"],
 exchange:["#b49a6c","#53616a","#e6ce91"],bounty:["#9c754f","#674332","#e6b86e"],
 weaponShop:["#9a7957","#4c3d35","#d9c08a"],armorShop:["#89929a","#485765","#e1d4b4"],
 accessoryShop:["#a18b68","#584a67","#e5c77f"],potionShop:["#8b9c83","#435c55","#a9e5c8"],
 refinery:["#887564","#4b4a4c","#e99a5d"],processing:["#a68b65","#66503b","#d7b57d"],
 alchemist:["#8d829f","#51416b","#c8a8f0"],courage:["#9e916f","#574b3b","#f1d18a"]
 };
 const s=styles[id]||["#b28b5b","#69483b","#d9bb83"],wall=textured("stone",.88),roof=textured("roof",.76),trim=mat(s[2],.5,.15),dark=mat("#3a2b26");wall.color.set(s[0]);roof.color.set(s[1]);
 const w=(b.width||2)*3.8,d=(b.height||2)*3.8,h=5.6+Math.min(2,lv*.45);
 const base=shadow(add(root,new THREE.BoxGeometry(w+.9,.8,d+.9),0,.4,0));base.material=mat("#625b4c");
 const body=shadow(add(root,new THREE.BoxGeometry(w,h,d),0,.8+h/2,0));body.material=wall;
 const roofGeo=new THREE.ConeGeometry(Math.max(w,d)*.78,5.8,4);const r=shadow(add(root,roofGeo,0,h+3.6,0));r.material=roof;r.rotation.y=Math.PI/4;
 const ridge=shadow(add(root,new THREE.BoxGeometry(.55,1.2,d*.92),0,h+5.4,0));ridge.material=trim;
 for(const side of [-1,1]){
  const win=shadow(add(root,new THREE.BoxGeometry(.18,1.5,1.35),side*(w/2+.1),2.8,0));win.material=mat("#f4d28c",.28,.1,"#e7a94c");
  const frame=add(root,new THREE.BoxGeometry(.3,1.8,1.65),side*(w/2+.2),2.8,0);frame.material=trim;
 }
 const door=shadow(add(root,new THREE.BoxGeometry(.24,3.2,1.65),0,2.1,d/2+.14));door.material=dark;
 const lintel=add(root,new THREE.BoxGeometry(.5,.35,2.1),0,3.9,d/2+.15);lintel.material=trim;
 const sign=add(root,new THREE.BoxGeometry(2.8,.85,.22),0,5.1,d/2+.25);sign.material=mat("#35291e");
 const signText=add(root,new THREE.BoxGeometry(1.9,.12,.08),0,5.1,d/2+.39);signText.material=trim;
 const buildingNames={hall:"冒險者會館",exchange:"交易所",bounty:"委託所",restaurant:"餐廳",tavern:"酒館",inn:"旅館",infirmary:"治療所",training:"修煉場",academy:"魔法學院",forge:"鍛造工坊",weaponShop:"武器商店",armorShop:"防具商店",accessoryShop:"飾品商店",potionShop:"藥水商店",refinery:"精煉廠",processing:"加工坊",alchemist:"煉金工房",bank:"銀行",courage:"勇氣紀念碑",fountain:"生命之泉",library:"知識圖書館",warehouse:"村莊倉庫"};
 const signCanvas=document.createElement("canvas");signCanvas.width=512;signCanvas.height=144;
 const signCtx=signCanvas.getContext("2d");signCtx.fillStyle="#30251d";signCtx.fillRect(0,0,512,144);
 signCtx.strokeStyle="#d9bb83";signCtx.lineWidth=8;signCtx.strokeRect(7,7,498,130);
 signCtx.fillStyle="#f5dfad";signCtx.font="bold 54px Microsoft JhengHei, sans-serif";signCtx.textAlign="center";signCtx.textBaseline="middle";signCtx.fillText(buildingNames[id]||id,256,72);
 const signTexture=new THREE.CanvasTexture(signCanvas);signTexture.colorSpace=THREE.SRGBColorSpace;
 const signPlate=add(root,new THREE.PlaneGeometry(2.55,.72),0,5.1,d/2+.405);
 signPlate.material=new THREE.MeshBasicMaterial({map:signTexture,side:THREE.DoubleSide});
 const timber=textured("wood",.88),stone=textured("stone",.94);
 for(const x of [-w/2+.32,w/2-.32])for(const z of [-d/2+.32,d/2-.32]){
  const post=shadow(add(root,new THREE.BoxGeometry(.42,h+.35,.42),x,.8+h/2,z));post.material=timber;
  const foot=add(root,new THREE.BoxGeometry(.62,.38,.62),x,.62,z);foot.material=stone;
 }
 const eave=shadow(add(root,new THREE.BoxGeometry(w+2.1,.42,d+2.1),0,h+.35,0));eave.material=trim;
 for(const x of [-w*.27,w*.27]){
  const window=shadow(add(root,new THREE.BoxGeometry(1.15,1.75,.16),x,3.25,d/2+.2));window.material=mat("#f8d58a",.22,.08,"#f59e0b");
  const sill=add(root,new THREE.BoxGeometry(1.65,.18,.35),x,2.32,d/2+.28);sill.material=trim;
  const lantern=add(root,new THREE.SphereGeometry(.28,8,8),x,5.15,d/2+.42);lantern.material=mat("#ffd58a",.2,0,"#ffad42");
 }
 const banner=shadow(add(root,new THREE.BoxGeometry(.16,2.7,.12),-w*.38,h+1.8,d/2+.35));banner.material=timber;
 const clothBanner=shadow(add(root,new THREE.ConeGeometry(.9,1.55,4),-w*.38,h+.65,d/2+.42));clothBanner.material=mat(s[2]);clothBanner.rotation.z=Math.PI;
 if(id==="forge"){const chimney=shadow(add(root,new THREE.BoxGeometry(1.5,5,1.5),w*.28,h+3,d*.18));chimney.material=dark;const fire=add(root,new THREE.SphereGeometry(.75,8,8),w*.28,h+5.5,d*.18);fire.material=mat("#ff8b3d",.3,0,"#ff4b1e");}
 if(id==="fountain"){const basin=shadow(add(root,new THREE.CylinderGeometry(4.2,4.8,1.1,16),0,1,d+3));basin.material=mat("#788d91",.35,.35);const water=add(root,new THREE.CylinderGeometry(3.8,3.8,.18,20),0,1.65,d+3);water.material=mat("#45b8c5",.2,.2,"#1c9cb8");}
 // Every facility gets a readable trade silhouette and functional-looking props.
 const front=d/2+.58,accent=trim,metalwork=mat("#59636a",.28,.78),woodwork=mat("#76513a"),glow=mat(s[2],.2,.12,s[2]);
 const addProp=(geo,x,y,z,material,rotationY=0)=>{const mesh=shadow(add(root,geo,x,y,z));mesh.material=material;mesh.rotation.y=rotationY;return mesh;};
 if(id==="weaponShop"){
  addProp(new THREE.BoxGeometry(w*.72,.35,.9),0,1.65,front+.25,woodwork);
  for(let i=0;i<3;i++){const blade=addProp(new THREE.BoxGeometry(.16,2.15,.12),-1.65+i*1.65,3.05,front+.32,metalwork);blade.rotation.z=(i-1)*-.16;addProp(new THREE.ConeGeometry(.16,.48,4),-1.65+i*1.65,4.35,front+.32,accent);}
  addProp(new THREE.TorusGeometry(.72,.12,7,20),0,5.15,front+.3,accent);
 }else if(id==="armorShop"){
  addProp(new THREE.BoxGeometry(2.5,2.4,.35),0,3.05,front+.35,metalwork);
  addProp(new THREE.ConeGeometry(1.15,1.2,5),0,4.65,front+.35,accent);
  addProp(new THREE.TorusGeometry(.82,.13,7,24),0,3.05,front+.58,glow);
 }else if(id==="accessoryShop"){
  for(let i=0;i<3;i++){const ring=addProp(new THREE.TorusGeometry(.55+i*.18,.075,7,24),-1.55+i*1.55,3.35,front+.3,accent);ring.rotation.x=Math.PI/2;}
  addProp(new THREE.OctahedronGeometry(.8,1),0,4.55,front+.4,glow);
 }else if(id==="potionShop"||id==="alchemist"){
  for(let i=0;i<4;i++){const x=-2.1+i*1.4,color=i%2?mat("#67c6a5",.22,.12,"#36d399"):mat("#b77bdf",.2,.1,"#a855f7");
   addProp(new THREE.CylinderGeometry(.38,.48,1.25,10),x,2.25,front+.35,color);
   addProp(new THREE.SphereGeometry(.42,10,8),x,2.95,front+.35,color);
   addProp(new THREE.CylinderGeometry(.13,.13,.28,8),x,3.3,front+.35,metalwork);
  }
  if(id==="alchemist"){const orb=addProp(new THREE.IcosahedronGeometry(.82,2),0,5,front+.4,glow);orb.scale.set(1,1.25,1);}
 }else if(id==="refinery"||id==="forge"){
  for(const x of [-w*.28,w*.28]){addProp(new THREE.CylinderGeometry(.58,.78,4.8,9),x,h+2.6,-d*.12,dark);addProp(new THREE.ConeGeometry(.72,.8,9),x,h+5.2,-d*.12,metalwork);}
  addProp(new THREE.BoxGeometry(2.6,2.1,.7),0,1.7,front+.28,dark);
  addProp(new THREE.SphereGeometry(.72,10,8),0,2.4,front+.7,glow);
 }else if(id==="processing"){
  for(let i=0;i<3;i++){const gear=addProp(new THREE.TorusGeometry(.7+i*.12,.16,6,16),-1.8+i*1.8,3.1,front+.28,metalwork);gear.rotation.x=Math.PI/2;}
  addProp(new THREE.BoxGeometry(w*.68,.55,.5),0,1.5,front+.35,woodwork);
 }else if(id==="courage"){
  addProp(new THREE.CylinderGeometry(.72,1.15,7.5,8),0,4.2,front+.2,stone);
  addProp(new THREE.OctahedronGeometry(1.05,1),0,8.7,front+.2,glow);
  addProp(new THREE.TorusGeometry(1.55,.1,6,24),0,8.7,front+.2,accent);
 }else if(id==="exchange"||id==="bank"){
  addProp(new THREE.BoxGeometry(w*.76,.45,.7),0,1.55,front+.28,woodwork);
  if(id==="exchange"){
   addProp(new THREE.CylinderGeometry(.12,.12,2.5,8),0,3.15,front+.3,metalwork);
   addProp(new THREE.BoxGeometry(3.8,.16,.18),0,4.35,front+.3,accent);
   for(const x of [-1.5,1.5]){addProp(new THREE.CylinderGeometry(.08,.08,1.15,8),x,3.75,front+.3,metalwork);addProp(new THREE.TorusGeometry(.58,.07,5,18),x,3.15,front+.3,glow);}
  }else{
   for(const x of [-2.3,0,2.3]){addProp(new THREE.CylinderGeometry(.34,.42,4.3,10),x,2.95,front+.25,accent);addProp(new THREE.CylinderGeometry(.48,.48,.25,10),x,5.15,front+.25,glow);}
   addProp(new THREE.CylinderGeometry(.9,.9,.24,12),0,5.65,front+.25,glow);
  }
 }else if(id==="bounty"){
  addProp(new THREE.BoxGeometry(w*.72,2.65,.32),0,3.1,front+.28,woodwork);
  for(let i=0;i<4;i++){addProp(new THREE.BoxGeometry(.72,.85,.12),-2.1+(i%2)*2.8,2.75+Math.floor(i/2)*.8,front+.48,i%2?accent:glow);}
  for(const x of [-2.7,2.7])addProp(new THREE.SphereGeometry(.12,7,6),x,4.5,front+.5,metalwork);
 }else if(id==="warehouse"){
  for(let i=0;i<5;i++){const x=-2.25+(i%3)*2.15,y=1.5+Math.floor(i/3)*1.2;addProp(new THREE.BoxGeometry(1.7,1.15,1.35),x,y,front+.45,woodwork);addProp(new THREE.BoxGeometry(1.8,.13,1.42),x,y,front+.45,accent);}
 }else if(id==="training"){
  for(const x of [-2.15,2.15]){addProp(new THREE.CylinderGeometry(.12,.16,3.8,7),x,2.8,front+.35,woodwork);addProp(new THREE.CylinderGeometry(.9,.9,.2,12),x,4.35,front+.35,accent);addProp(new THREE.SphereGeometry(.25,8,7),x,4.35,front+.48,glow);}
 }else if(id==="library"||id==="academy"){
  for(let i=0;i<4;i++){const book=addProp(new THREE.BoxGeometry(.58,1.15,.4),-1.8+i*1.2,2.1,front+.34,[mat("#8e5144"),mat("#456b58"),mat("#4f5d8c"),mat("#b18a4c")][i]);book.rotation.z=(i-1.5)*.05;}
  addProp(new THREE.OctahedronGeometry(.68,1),0,5.1,front+.35,glow);
 }else if(id==="restaurant"||id==="tavern"){
  addProp(new THREE.BoxGeometry(w*.72,1.1,.55),0,1.35,front+.3,woodwork);
  addProp(new THREE.CylinderGeometry(.48,.42,.85,10),0,2.6,front+.42,accent);
  addProp(new THREE.TorusGeometry(.48,.09,6,18),0,3.08,front+.42,glow);
 }else if(id==="inn"){
  addProp(new THREE.BoxGeometry(2.8,1.25,.3),0,3.2,front+.35,woodwork);
  addProp(new THREE.SphereGeometry(.45,10,8),0,3.25,front+.55,glow);
 }
 // Architectural progression: each tier adds visible construction, not just a global scale.
 const tier=Math.min(5,lv);
 if(tier>=2){
  for(const side of [-1,1]){
   const wing=shadow(add(root,new THREE.BoxGeometry(w*.22,h*.58,d*.72),side*(w*.57),.8+h*.3,0));wing.material=wall;
   const cap=shadow(add(root,new THREE.ConeGeometry(Math.max(w*.13,d*.2),2.4,4),side*(w*.57),h*.58+4,0));cap.material=roof;cap.rotation.y=Math.PI/4;
   const light=add(root,new THREE.SphereGeometry(.22,8,7),side*(w*.57),h*.3,d*.38);light.material=mat("#ffe0a0",.2,0,"#f4a84d");
  }
 }
 if(tier>=3){
  for(const x of [-1,1])for(const z of [-1,1]){
   const tower=shadow(add(root,new THREE.CylinderGeometry(.55,.78,h*.62,8),x*(w*.43),.8+h*.31,z*(d*.42)));tower.material=stone;
   const crown=shadow(add(root,new THREE.ConeGeometry(1.15,2.7,6),x*(w*.43),h*.62+3,z*(d*.42)));crown.material=roof;
   const merlon=add(root,new THREE.BoxGeometry(.55,.7,.55),x*(w*.43),h*.62+1.1,z*(d*.42));merlon.material=trim;
  }
 }
 if(tier>=4){
  const upper=shadow(add(root,new THREE.BoxGeometry(w*.56,2.2,d*.56),0,h+5.5,0));upper.material=wall;
  const upperRoof=shadow(add(root,new THREE.ConeGeometry(Math.max(w,d)*.42,3.7,6),0,h+8.3,0));upperRoof.material=roof;
  const crest=add(root,new THREE.OctahedronGeometry(1.0,1),0,h+10.4,0);crest.material=mat(s[2],.18,.15,s[2]);
  const halo=add(root,new THREE.TorusGeometry(1.5,.09,6,24),0,h+10.4,0);halo.material=new THREE.MeshBasicMaterial({color:s[2],transparent:true,opacity:.8});halo.rotation.x=Math.PI/2;
 }
 if(tier>=5){
  const beacon=add(root,new THREE.CylinderGeometry(.18,.85,7,10,1,true),0,h+13.5,0);beacon.material=new THREE.MeshBasicMaterial({color:s[2],transparent:true,opacity:.22,side:THREE.DoubleSide,depthWrite:false});
  for(let i=0;i<4;i++){const gem=add(root,new THREE.OctahedronGeometry(.34,1),Math.cos(i*Math.PI/2)*1.35,h+13.5+Math.sin(i*Math.PI/2)*1.35,Math.sin(i*Math.PI/2)*1.35);gem.material=mat(s[2],.16,.1,s[2]);}
 }
 if(id==="hall"&&tier>=3){const crest=shadow(add(root,new THREE.BoxGeometry(1.6,2.4,.35),0,h+6.7,d*.42));crest.material=mat("#d8b36b",.3,.6);}
 if(id==="academy"&&tier>=2){for(let i=0;i<3;i++){const rune=add(root,new THREE.TorusGeometry(.45+i*.22,.045,5,20),0,h+1.1+i*.7,d*.48);rune.material=mat("#9a8cff",.15,.15,"#8b79ff");rune.rotation.x=Math.PI/2;}}
 if(id==="forge"&&tier>=2){for(const x of [-1,1]){const chimney=shadow(add(root,new THREE.BoxGeometry(1.05,4.2,1.05),x*w*.3,h+5,d*.18));chimney.material=dark;const smoke=add(root,new THREE.SphereGeometry(.5,7,6),x*w*.3,h+7.3,d*.18);smoke.material=new THREE.MeshBasicMaterial({color:"#a8a29e",transparent:true,opacity:.2});}}
 if(id==="infirmary"&&tier>=2){const cross=add(root,new THREE.BoxGeometry(.5,2.1,.16),0,h+2,d*.48);cross.material=mat("#f4e8d0",.1,.1,"#e8f5e9");const bar=add(root,new THREE.BoxGeometry(1.7,.5,.16),0,h+2,d*.48);bar.material=cross.material;}
 root.scale.setScalar(1.28);root.userData={id,level:lv,tier,footprintW:b.width||2,footprintD:b.height||2};return root;
}
function makeHunter(h){
 const s=CLASS_STYLE[h.classId]||CLASS_STYLE.berserker,g=new THREE.Group();g.scale.setScalar(1.28);
 const gearTier=Math.max(0,Math.min(5,Number(h.gearLevel||h.gear||0))),enhance=Number(h.enhanceLv)||0;
 const armor=mat(s.armor,.34,.5+gearTier*.07,gearTier>=3?s.glow:null),cloth=mat(s.cloth),metal=mat(s.metal,.22,.72+gearTier*.045,gearTier>=2?s.glow:null),skin=mat("#e8bd98"),dark=mat("#302b30");
 const cape=shadow(add(g,new THREE.ConeGeometry(1.35+gearTier*.12,3.5+gearTier*.18,5),0,2.5,-.85));cape.material=cloth;cape.rotation.x=-.25;
 const capeTrim=add(g,new THREE.TorusGeometry(1.05+gearTier*.08,.055,5,18),0,1.15,-1.25);capeTrim.material=mat(s.metal,.3,.6,gearTier>=3?s.glow:null);capeTrim.rotation.x=Math.PI/2;
 const torso=shadow(add(g,new THREE.CapsuleGeometry(.72,.95,5,9),0,2.55,0));torso.material=armor;torso.rotation.z=.02;
 const chest=shadow(add(g,new THREE.BoxGeometry(1.35,.9,.28),0,2.7,.62));chest.material=metal;
 const crest=shadow(add(g,new THREE.OctahedronGeometry(.34+gearTier*.035,1),0,2.75,.84));crest.material=mat(s.glow,.22,.35,s.glow);
 const shoulders=[];
 for(const x of [-1,1]){
  const pad=shadow(add(g,new THREE.DodecahedronGeometry(.52+gearTier*.07,1),x*.92,3.02,.03));pad.material=metal;shoulders.push(pad);
  const rivet=add(g,new THREE.SphereGeometry(.13,8,8),x*.92,3.08,.48);rivet.material=mat(s.glow,.2,.2,s.glow);
 }
 const pouch=shadow(add(g,new THREE.BoxGeometry(.48,.55,.42),-.72,1.82,.22));pouch.material=mat("#765037");
 const beltBuckle=add(g,new THREE.BoxGeometry(.38,.38,.14),0,1.95,.69);beltBuckle.material=metal;
 const headPivot=new THREE.Group();headPivot.position.set(0,3.45,.05);g.add(headPivot);
 const head=shadow(add(headPivot,new THREE.SphereGeometry(.55,12,10),0,.35,0));head.material=skin;
 const helm=shadow(add(headPivot,new THREE.ConeGeometry(.66,.85,7),0,.9,-.08));helm.material=metal;
 const visor=shadow(add(headPivot,new THREE.BoxGeometry(.72,.16,.18),0,.38,.48));visor.material=dark;
 // Class silhouettes remain recognizable even when the camera is zoomed out.
 let classHeadpiece=null;
 if(h.classId==="wizard"){
  const brim=shadow(add(headPivot,new THREE.CylinderGeometry(.92,.92,.13,12),0,.78,0));brim.material=cloth;
  classHeadpiece=shadow(add(headPivot,new THREE.ConeGeometry(.62,1.35,7),0,1.45,-.05));classHeadpiece.material=cloth;
  const band=add(headPivot,new THREE.TorusGeometry(.5,.07,5,16),0,1.05,0);band.material=metal;
 }else if(h.classId==="ranger"){
  classHeadpiece=shadow(add(headPivot,new THREE.ConeGeometry(.82,1.05,5),0,.92,-.08));classHeadpiece.material=cloth;classHeadpiece.rotation.z=.18;
  for(const side of [-1,1]){const feather=shadow(add(headPivot,new THREE.ConeGeometry(.12,.9,5),side*.48,.88,-.08));feather.material=mat(s.glow,.45);}
 }else if(h.classId==="paladin"){
  classHeadpiece=shadow(add(headPivot,new THREE.BoxGeometry(.16,1.15,.2),0,1.28,.05));classHeadpiece.material=mat(s.glow,.22,.6,s.glow);
  for(const side of [-1,1]){const wing=shadow(add(headPivot,new THREE.ConeGeometry(.22,.95,5),side*.48,1.02,0));wing.material=metal;wing.rotation.z=-side*.55;}
 }else if(h.classId==="darkknight"){
  for(const side of [-1,1]){const horn=shadow(add(headPivot,new THREE.ConeGeometry(.22,1.25,6),side*.48,1.25,-.05));horn.material=dark;horn.rotation.z=side*.32;}
 }
 const eyeGlow=add(headPivot,new THREE.SphereGeometry(.09,7,6),0,.37,.57);eyeGlow.material=mat(s.glow,.15,.1,s.glow);
 const chestTrim=add(g,new THREE.BoxGeometry(1.42,.12,.34),0,2.28,.67);chestTrim.material=metal;
 if(gearTier>=2){for(const side of [-1,1]){const plate=shadow(add(g,new THREE.ConeGeometry(.48,.9,5),side*1.02,2.75,.18));plate.material=metal;plate.rotation.z=side*.45;}}
 if(gearTier>=4){for(let i=0;i<3;i++){const rune=add(g,new THREE.OctahedronGeometry(.16,1),(i-1)*.42,3.05,.9);rune.material=mat(s.glow,.2,.25,s.glow);}}
 const belt=add(g,new THREE.TorusGeometry(.68,.09,6,14),0,1.95,0);belt.material=mat("#a87a45");
 const leftArm=new THREE.Group();leftArm.position.set(-.82,3.0,0);g.add(leftArm);
 const rightArm=new THREE.Group();rightArm.position.set(.82,3.0,0);g.add(rightArm);
 const hands=[];
 for(const [arm,sign] of [[leftArm,-1],[rightArm,1]]){
  const limb=shadow(add(arm,new THREE.CapsuleGeometry(.2,.85,4,7),0,-.55,0));limb.material=armor;
  const elbow=add(arm,new THREE.SphereGeometry(.235,9,8),0,-.92,.02);elbow.material=metal;
  const wrist=new THREE.Group();wrist.position.set(0,-1.02,.08);arm.add(wrist);
  const glove=shadow(add(wrist,new THREE.SphereGeometry(.25,9,8),0,-.08,.08));glove.material=dark;
  for(let f=0;f<4;f++){const finger=shadow(add(wrist,new THREE.CapsuleGeometry(.055,.22,3,5),(f-1.5)*.105,-.27,.13));finger.material=dark;}
  const thumb=shadow(add(wrist,new THREE.CapsuleGeometry(.065,.19,3,5),sign*.23,-.12,.18));thumb.material=dark;
  hands.push(wrist);
 }
 const legs=[];
 for(const x of [-.34,.34]){const pivot=new THREE.Group();pivot.position.set(x,1.25,0);g.add(pivot);const leg=shadow(add(pivot,new THREE.CapsuleGeometry(.24,.82,4,7),0,-.48,0));leg.material=dark;const knee=shadow(add(pivot,new THREE.SphereGeometry(.27,8,7),0,-.12,.12));knee.material=metal;const boot=shadow(add(pivot,new THREE.BoxGeometry(.55,.28,.85),0,-.98,.2));boot.material=mat("#594432");legs.push(pivot);}
 let weapon;
 if(s.weapon==="axe"){weapon=shadow(add(rightArm,new THREE.BoxGeometry(.18,2.15,.22),0,-.45,.35));weapon.material=metal;const blade=shadow(add(rightArm,new THREE.ConeGeometry(.75,1.1,4),.32,.35,.38));blade.material=metal;blade.rotation.z=Math.PI/2;}
 else if(s.weapon==="bow"){weapon=add(leftArm,new THREE.TorusGeometry(.88,.09,7,18,Math.PI),0,-.45,.3);weapon.material=mat("#a77b4b");weapon.rotation.y=Math.PI/2;const string=add(leftArm,new THREE.CylinderGeometry(.025,.025,1.7,5),0,-.45,.35);string.material=mat("#eee0bd");}
 else if(s.weapon==="staff"){weapon=shadow(add(rightArm,new THREE.CylinderGeometry(.07,.11,2.5,8),0,-.4,.28));weapon.material=mat("#76502e");const orb=add(rightArm,new THREE.OctahedronGeometry(.42,1),0,.95,.28);orb.material=mat(s.glow,.22,.1,s.glow);}
 else {weapon=shadow(add(rightArm,new THREE.BoxGeometry(.2,2.5,.35),0,-.45,.35));weapon.material=metal;const guard=add(rightArm,new THREE.BoxGeometry(1.1,.16,.25),0,-1.2,.35);guard.material=mat("#b98a47");}
 let offhand=null,shield=null;
 if(h.classId==="paladin"){shield=shadow(add(leftArm,new THREE.CylinderGeometry(.58,.68,.2,8),0,-.68,.22));shield.material=mat("#d8c58e",.25,.75);shield.rotation.x=Math.PI/2;const sigil=add(leftArm,new THREE.OctahedronGeometry(.3,1),0,-.68,.36);sigil.material=mat(s.glow,.18,.1,s.glow);}
 if(h.classId==="darkknight"){offhand=shadow(add(leftArm,new THREE.BoxGeometry(.16,2.05,.25),0,-.55,.28));offhand.material=metal;const pommel=add(leftArm,new THREE.OctahedronGeometry(.22,1),0,-1.65,.28);pommel.material=mat(s.glow,.2,.1,s.glow);}
 if(h.classId==="wizard"){const rune=add(rightArm,new THREE.TorusGeometry(.42,.045,5,20),0,.9,.28);rune.material=new THREE.MeshBasicMaterial({color:s.glow,transparent:true,opacity:.8});rune.rotation.x=Math.PI/2;}
 // Equipment is rendered from the actual equipped item IDs, not only the hunter's class or enhancement level.
 const equipped=h.equipment||{},affixes=h.equipmentAffixes||{},qualityColors={common:"#c5cbd1",uncommon:"#55c78b",rare:"#4e9ce8",epic:"#b47aff",legendary:"#ffca58"};
 const qualityFor=slot=>qualityColors[affixes[slot]?.quality]||"#c5cbd1";
 const weaponId=equipped.weapon||"",armorId=equipped.armor||"",accessoryId=equipped.accessory||"";
 let equippedWeapon=null,equippedArmor=null,equippedAccessory=null;
 if(weaponId){
  if(weapon)weapon.visible=false;
  equippedWeapon=new THREE.Group();(s.weapon==="bow"?leftArm:rightArm).add(equippedWeapon);
  const rare=qualityFor("weapon"),legend=affixes.weapon?.quality==="legendary",epic=affixes.weapon?.quality==="epic";
  const bladeColor=weaponId==="ironSword"?"#c7d5df":weaponId==="abyssEdge"?"#9b65dc":weaponId==="relicBlade"?"#d6d8dc":weaponId==="demonBlade"?"#9e4b50":rare;
  if(weaponId==="hunterBow"){
   const bow=shadow(add(equippedWeapon,new THREE.TorusGeometry(1.02,.105,8,24,Math.PI),0,-.42,.38));bow.material=mat("#98653e",.35,.38);
   const string=add(equippedWeapon,new THREE.CylinderGeometry(.025,.025,2,5),0,-.42,.42);string.material=mat("#f1e5c9");
   const grip=add(equippedWeapon,new THREE.CylinderGeometry(.12,.12,.45,8),0,-.42,.4);grip.material=mat(rare,.25,.45);
  }else{
   const bladeLength=weaponId==="abyssEdge"?2.85:weaponId==="relicBlade"?2.65:weaponId==="demonBlade"?2.45:weaponId==="ironSword"?2.05:2.05;
   const blade=shadow(add(equippedWeapon,new THREE.BoxGeometry(weaponId==="abyssEdge"?.34:.23,bladeLength,.13),0,-.42,.38));blade.material=mat(bladeColor,.2,.82,legend||epic?rare:null);
   const guard=shadow(add(equippedWeapon,new THREE.BoxGeometry(weaponId==="abyssEdge"?1.15:.92,.16,.3),0,-.42-bladeLength*.48,.38));guard.material=mat(weaponId==="abyssEdge"?"#b58bff":"#d6b56f",.22,.8);
   const grip=shadow(add(equippedWeapon,new THREE.CylinderGeometry(.105,.12,.58,8),0,-.42-bladeLength*.48-.32,.38));grip.material=mat("#65402e");
   const pommel=add(equippedWeapon,new THREE.OctahedronGeometry(.2,1),0,-.42-bladeLength*.48-.66,.38);pommel.material=mat(rare,.2,.35,legend?rare:null);
   if(weaponId==="demonBlade"||weaponId==="relicBlade"||weaponId==="abyssEdge"){const rune=add(equippedWeapon,new THREE.BoxGeometry(.07,bladeLength*.58,.025),0,-.42,.46);rune.material=new THREE.MeshBasicMaterial({color:rare,transparent:true,opacity:.85});}
  }
  if(legend){const halo=add(equippedWeapon,new THREE.TorusGeometry(.34,.045,5,18),0,.9,.4);halo.material=new THREE.MeshBasicMaterial({color:"#ffcf5a",transparent:true,opacity:.9});}
 }
 if(armorId){
  equippedArmor=new THREE.Group();g.add(equippedArmor);
  const color=armorId==="guardianArmor"?"#aab3bf":armorId==="abyssArmor"?"#563d78":armorId==="relicPlate"?"#a8b4c4":armorId==="demonMail"?"#773e49":"#aab3bf";
  const quality=qualityFor("armor"),plate=mat(color,.28,.78,affixes.armor?.quality==="legendary"?quality:null);
  const breast=shadow(add(equippedArmor,new THREE.BoxGeometry(1.62,1.12,.2),0,2.65,.78));breast.material=plate;
  const crest=shadow(add(equippedArmor,new THREE.OctahedronGeometry(armorId==="abyssArmor"?.48:.34,1),0,2.7,.94));crest.material=mat(quality,.18,.55,affixes.armor?.quality==="epic"||affixes.armor?.quality==="legendary"?quality:null);
  for(const side of [-1,1]){
   const pauldron=shadow(add(equippedArmor,new THREE.DodecahedronGeometry(armorId==="abyssArmor"?.76:.62,1),side*1.02,3.08,.08));pauldron.material=plate;
   const knee=shadow(add(equippedArmor,new THREE.BoxGeometry(.58,.52,.24),side*.36,.82,.3));knee.material=plate;
  }
  if(armorId==="relicPlate"||armorId==="abyssArmor"){for(let i=0;i<3;i++){const rune=add(equippedArmor,new THREE.OctahedronGeometry(.14,1),(i-1)*.42,2.34,.94);rune.material=new THREE.MeshBasicMaterial({color:quality,emissive:quality,emissiveIntensity:.8});}}
 }
 if(accessoryId){
  equippedAccessory=new THREE.Group();g.add(equippedAccessory);
  const gemColor=accessoryId==="abyssCore"?"#bb75ff":accessoryId==="relicRing"?"#f4d58b":accessoryId==="demonPendant"?"#d96b79":qualityFor("accessory");
  const chain=add(equippedAccessory,new THREE.TorusGeometry(.34,.055,6,18),0,2.22,.91);chain.material=mat("#b8955b",.3,.7);
  const gem=shadow(add(equippedAccessory,new THREE.OctahedronGeometry(accessoryId==="abyssCore"?.42:.29,1),0,2.2,1.02));gem.material=mat(gemColor,.16,.25,gemColor);
  if(accessoryId==="lifeCharm"){const cross=add(equippedAccessory,new THREE.BoxGeometry(.12,.42,.08),0,2.2,1.2);cross.material=mat("#f4e7c2",.2,.5);}
 }
 const aura=add(g,new THREE.TorusGeometry(1.25+gearTier*.08,.045+gearTier*.008,5,32),0,.08,0);aura.rotation.x=Math.PI/2;aura.material=new THREE.MeshBasicMaterial({color:s.glow,transparent:true,opacity:.45+gearTier*.07});
 let legendRing=null,pet=null;
 if(gearTier>=3||enhance>=5){legendRing=add(g,new THREE.TorusGeometry(1.55,.055,5,36),0,.12,0);legendRing.rotation.x=Math.PI/2;legendRing.material=new THREE.MeshBasicMaterial({color:gearTier>=4?"#fbbf24":s.glow,transparent:true,opacity:.72});}
 if(gearTier>=2||enhance>=4){pet=new THREE.Group();pet.position.set(-1.55,2.15,-1.05);g.add(pet);const petColor=gearTier>=4?"#fbbf24":s.glow;const spirit=add(pet,new THREE.OctahedronGeometry(.36+gearTier*.045,1),0,0,0);spirit.material=mat(petColor,.2,.15,petColor);for(let k=0;k<3;k++){const shard=add(pet,new THREE.TetrahedronGeometry(.16,0),Math.cos(k*2.1)*.48,Math.sin(k*2.1)*.48,0);shard.material=mat(petColor,.2,.1,petColor);}}
 // Service actions are visible above the hunter as diegetic 3D symbols.
 const activityBadge=new THREE.Group();activityBadge.position.set(0,6.25,0);activityBadge.visible=false;g.add(activityBadge);
 const badgeRing=add(activityBadge,new THREE.TorusGeometry(.72,.075,6,24),0,0,0);badgeRing.material=new THREE.MeshBasicMaterial({color:"#f4e7c2",transparent:true,opacity:.9});
 const activitySymbols={};
 const symbol=(name,color)=>{const group=new THREE.Group();group.visible=false;activityBadge.add(group);activitySymbols[name]=group;const material=mat(color,.28,.12,color);return {group,material};};
 {const {group,material}=symbol("heal","#6ee7a0");const v=add(group,new THREE.BoxGeometry(.28,1.05,.2),0,0,0);v.material=material;const h=add(group,new THREE.BoxGeometry(1.05,.28,.2),0,0,0);h.material=material;}
 {const {group,material}=symbol("eat","#f6c56b");const bowl=add(group,new THREE.CylinderGeometry(.58,.42,.3,12),0,-.22,0);bowl.material=material;const fruit=add(group,new THREE.SphereGeometry(.3,9,8),0,.18,.05);fruit.material=mat("#df704f",.3,0,"#a83d32");}
 {const {group,material}=symbol("sleep","#a5b4fc");for(let i=0;i<3;i++){const star=add(group,new THREE.OctahedronGeometry(.24+i*.07,0),-.5+i*.5,.05+i*.25,0);star.material=material;}}
 {const {group,material}=symbol("relax","#f0abfc");const note=add(group,new THREE.TorusGeometry(.25,.09,6,12),-.2,-.2,0);note.material=material;const stem=add(group,new THREE.BoxGeometry(.12,.95,.12),.08,.25,0);stem.material=material;const dot=add(group,new THREE.SphereGeometry(.16,8,7),.42,.55,0);dot.material=material;}
 {const {group,material}=symbol("trade","#fbbf24");for(let i=0;i<3;i++){const coin=add(group,new THREE.CylinderGeometry(.3,.3,.12,12),-.35+i*.35,-.2+(i%2)*.25,0);coin.material=material;}}
 {const {group,material}=symbol("store","#d6b98b");const chest=add(group,new THREE.BoxGeometry(1.05,.65,.72),0,-.12,0);chest.material=material;const lid=add(group,new THREE.BoxGeometry(1.12,.2,.78),0,.3,0);lid.material=mat("#8a633d",.5);}
 g.userData={leftArm,rightArm,hands,legs,aura,baseY:0,gearTier,legendRing,pet,shoulders,cape,headPivot,weapon,offhand,shield,activityBadge,activitySymbols,classHeadpiece,equippedWeapon,equippedArmor,equippedAccessory,equipmentSignature:JSON.stringify([equipped,affixes,h.gearLevel||h.gear||0]),baseScale:1.28,lastHp:Number(h.hp)||0,hitAt:-10,phase:(String(h.id).charCodeAt(2)||0)*.13,lastAction:"idle",lastAttacks:Number(h.combatCounters?.attacks)||0,lastShieldTicks:Number(h.shieldTicks)||0};return g;
}
function makeMonster(m,index=0){
 const type=String(m.type||"");
 const styleIndex=/(龍|dragon)/i.test(type)?5:/(狼|wolf)/i.test(type)?1:/(幽|亡靈|巫妖|ghost)/i.test(type)?2:/(石像|魔像|守衛|golem)/i.test(type)?3:/(史萊姆|slime)/i.test(type)?0:4;
 const s=MONSTER_STYLE[styleIndex],g=new THREE.Group(),bodyMat=mat(s.main,.52,.12),dark=mat(s.dark),glow=mat(s.glow,.25,.1,s.glow);
 const body=shadow(add(g,new THREE.DodecahedronGeometry(m.boss?2.6:m.elite?1.9:1.35,1),0,m.boss?2.4:1.45,0));body.material=bodyMat;body.scale.set(1.05,1.18,.9);
 const head=shadow(add(g,new THREE.SphereGeometry(m.boss?1.55:.72,12,10),0,m.boss?4.5:2.55,.35));head.material=bodyMat;
 for(const x of [-.36,.36]){const eye=add(g,new THREE.SphereGeometry(m.boss?.19:.105,8,8),x,m.boss?4.6:2.62,.95);eye.material=glow;}
 const horns=[];
 if(s.kind!=="slime"&&s.kind!=="wraith")for(const x of [-1,1]){const horn=shadow(add(g,new THREE.ConeGeometry(m.boss?.55:.22,m.boss?2.5:1.05,7),x*(m.boss?1.1:.55),m.boss?6:3.2,0));horn.material=dark;horn.rotation.z=-x*.4;horns.push(horn);}
 const limbs=[];
 if(s.kind!=="slime"&&s.kind!=="wraith")for(const x of [-1,1]){const limb=shadow(add(g,new THREE.CapsuleGeometry(m.boss?.48:.2,m.boss?2.0:.75,4,7),x*(m.boss?2.0:.95),m.boss?2.4:1.2,0));limb.material=bodyMat;limbs.push(limb);}
 if(s.kind==="slime"){body.scale.set(1.35,.72,1.2);head.scale.set(.75,.6,.75);}
 if(s.kind==="wraith"){const veil=shadow(add(g,new THREE.ConeGeometry(m.boss?2.7:1.45,m.boss?4.5:2.5,7),0,.5,-.25));veil.material=dark;veil.rotation.x=Math.PI;}
 if(s.kind==="wolf"){for(const x of [-1,1]){const ear=shadow(add(g,new THREE.ConeGeometry(.32,.95,5),x*.55,3.3,.1));ear.material=dark;}}
 const wings=[];
 if(s.kind==="dragon"){for(const x of [-1,1]){const pivot=new THREE.Group();pivot.position.set(x*(m.boss?1.8:1.05),m.boss?4.1:2.8,-.65);g.add(pivot);const wing=shadow(add(pivot,new THREE.ConeGeometry(m.boss?3.2:1.7,m.boss?5:2.6,3),x*(m.boss?1.2:.65),0,0));wing.material=dark;wing.rotation.z=-x*.65;const spar=add(pivot,new THREE.CylinderGeometry(.07,.12,m.boss?4.8:2.8,6),x*(m.boss?1.1:.6),.2,.1);spar.material=mat(s.glow,.35,.2,s.glow);spar.rotation.z=-x*.6;wings.push(pivot);}}
 let tail=null;
 if(s.kind==="wolf"||s.kind==="dragon"){tail=new THREE.Group();tail.position.set(0,1.65,-.95);g.add(tail);const t=shadow(add(tail,new THREE.ConeGeometry(m.boss?.45:.3,m.boss?4.2:2.5,7),0,-1.15,-.55));t.material=dark;t.rotation.x=-.45;}
 const wisps=[];
 if(s.kind==="wraith"){for(let j=0;j<3;j++){const w=add(g,new THREE.TorusGeometry(.55+j*.18,.07,5,16),0,.2-j*.55,-.2);w.material=mat(s.glow,.3,0,s.glow);wisps.push(w);}}
 if(s.kind==="wolf"){for(const x of [-1,1]){const ear=shadow(add(g,new THREE.ConeGeometry(.38,.95,5),x*.52,3.35,0));ear.material=dark;}}
 if(s.kind==="wraith"){const shroud=shadow(add(g,new THREE.ConeGeometry(1.35,2.6,7),0,.8,-.25));shroud.material=dark;}
 if(s.kind==="golem"){for(const x of [-1,1]){const plate=shadow(add(g,new THREE.DodecahedronGeometry(.85,0),x*1.05,2.5,.25));plate.material=dark;}}

 // Species silhouettes: recognizable anatomy and material language for every monster family.
 if(s.kind==="wolf"){
  const muzzle=shadow(add(g,new THREE.CapsuleGeometry(.32,.62,4,8),0,m.boss?4.2:2.42,.92));muzzle.material=dark;muzzle.rotation.x=Math.PI/2;
  const nose=add(g,new THREE.SphereGeometry(.17,8,7),0,m.boss?4.18:2.42,1.35);nose.material=mat("#241c1b");
  for(const x of [-.48,.48]){const fang=shadow(add(g,new THREE.ConeGeometry(.12,.42,5),x,m.boss?3.55:1.9,1.02));fang.material=mat("#e8ddc6");}
  for(const x of [-.78,.78])for(const z of [-.65,.65]){const leg=shadow(add(g,new THREE.CapsuleGeometry(.22,.85,4,7),x,m.boss?1.25:.78,z));leg.material=bodyMat;leg.rotation.z=x*.12;}
 }
 if(s.kind==="slime"){
  const membrane=add(g,new THREE.TorusGeometry(1.25,.12,7,28),0,.8,.12);membrane.material=new THREE.MeshBasicMaterial({color:s.glow,transparent:true,opacity:.65});
  for(let i=0;i<5;i++){const bubble=add(g,new THREE.SphereGeometry(.12+(i%2)*.08,8,7),Math.sin(i*2.4)*.82,1.2+(i%3)*.42,.72);bubble.material=new THREE.MeshPhysicalMaterial({color:"#d8ffd0",roughness:.08,metalness:.05,transparent:true,opacity:.62});}
 }
 if(s.kind==="wraith"){
  const hood=shadow(add(g,new THREE.SphereGeometry(m.boss?1.45:.82,12,10,0,Math.PI*2,0,Math.PI*.68),0,m.boss?5.05:2.95,.12));hood.material=dark;
  const halo=add(g,new THREE.TorusGeometry(m.boss?2.35:1.3,.09,6,36),0,m.boss?5.1:3.1,-.45);halo.material=new THREE.MeshBasicMaterial({color:s.glow,transparent:true,opacity:.72});
 }
 if(s.kind==="golem"){
  for(let i=0;i<6;i++){const shard=shadow(add(g,new THREE.DodecahedronGeometry(.36+(i%2)*.12,0),Math.sin(i*2.4)*1.1,1.3+(i%3)*.9,.88));shard.material=dark;}
  const rune=add(g,new THREE.BoxGeometry(.16,1.05,.12),0,2.2,1.05);rune.material=mat(s.glow,.2,.1,s.glow);
 }
 if(s.kind==="fiend"){
  for(let i=0;i<7;i++){const spike=shadow(add(g,new THREE.ConeGeometry(.28,.95+(i%3)*.35,5),Math.sin(i*2.4)*.8,2.7+(i%4)*.72,-.72));spike.material=dark;spike.rotation.z=Math.sin(i*2.4)*.42;}
  const jaw=shadow(add(g,new THREE.BoxGeometry(.72,.22,.22),0,1.95,.78));jaw.material=mat("#e9b4a0");
 }

 let bossCore=null,bossCrown=null,bossSpikes=[];
 if(m.boss){
  const bossMetal=mat("#241b2e",.24,.82),coreMat=mat("#f0abfc",.18,.25,"#c026d3");
  const chestPlate=shadow(add(g,new THREE.BoxGeometry(3.35,2.25,.42),0,3.05,.92));chestPlate.material=bossMetal;
  bossCore=add(g,new THREE.OctahedronGeometry(.82,1),0,3.05,1.24);bossCore.material=coreMat;
  for(const x of [-1,1]){
   const pauldron=shadow(add(g,new THREE.DodecahedronGeometry(1.05,1),x*2.05,3.55,.05));pauldron.material=bossMetal;
   const spike=shadow(add(g,new THREE.ConeGeometry(.42,2.15,6),x*2.45,5.1,0));spike.material=mat("#d6b36a",.2,.8);spike.rotation.z=-x*.35;bossSpikes.push(spike);
  }
  bossCrown=shadow(add(g,new THREE.ConeGeometry(1.45,1.8,7),0,6.35,.12));bossCrown.material=bossMetal;
  const backHalo=add(g,new THREE.TorusGeometry(2.8,.12,6,32),0,4.25,-1.25);backHalo.material=mat(s.glow,.2,.1,s.glow);
 }
 const aura=add(g,new THREE.TorusGeometry(m.boss?4.3:1.7,.06,6,40),0,.1,0);aura.rotation.x=Math.PI/2;aura.material=new THREE.MeshBasicMaterial({color:s.glow,transparent:true,opacity:m.boss?.8:.38});
 let phaseAura=null;if(m.boss){phaseAura=add(g,new THREE.TorusGeometry(5.15,.16,7,48),0,.16,0);phaseAura.rotation.x=Math.PI/2;phaseAura.material=new THREE.MeshBasicMaterial({color:"#ff526d",transparent:true,opacity:.85});phaseAura.visible=false;}
 const targetRing=new THREE.Mesh(new THREE.RingGeometry(m.boss?4.8:m.elite?3.1:2.25,m.boss?5.05:m.elite?3.28:2.4,48),new THREE.MeshBasicMaterial({color:s.glow,transparent:true,opacity:.55,side:THREE.DoubleSide,depthWrite:false}));targetRing.rotation.x=-Math.PI/2;targetRing.position.y=.18;targetRing.visible=false;g.add(targetRing);
 const packAura=m.packRole==="alpha"?new THREE.Mesh(new THREE.TorusGeometry(m.boss?4.5:2.8,.075,6,40),new THREE.MeshBasicMaterial({color:"#fbbf24",transparent:true,opacity:.7,emissive:"#f59e0b",emissiveIntensity:.28,depthWrite:false})):null;if(packAura){packAura.rotation.x=Math.PI/2;packAura.position.y=.24;g.add(packAura);}
 g.userData={bodyMat,limbs,aura,phaseAura,phase:0,phaseEffectPlayed:0,lastAttackCooldown:0,lastAttackTick:Number(m.lastAttackTick)||-1,phaseSeed:index*.7,baseScale:m.boss?1.75:m.elite?1.28:1,kind:s.kind,wings,tail,wisps,body,bossCore,bossCrown,bossSpikes,targetRing,packAura,lastHp:Number(m.hp)||0,hitAt:-10};g.scale.setScalar(g.userData.baseScale);return g;
}
function createZoneScene(zoneKey){
 const z=ZONES[zoneKey]||ZONES.corruptedForest,g=new THREE.Group();g.position.set(z.center[0],0,z.center[1]);zoneGroups[zoneKey]=g;
 const ground=shadow(add(g,new THREE.CircleGeometry(76,64),0,.06,0));ground.rotation.x=-Math.PI/2;ground.material=textured(z.kind==="forest"||z.kind==="swamp"?"grass":z.kind==="ash"||z.kind==="dragon"?"dirt":"stone",.96);ground.material.color.set(z.ground);
 const ring=add(g,new THREE.TorusGeometry(76,.8,5,96),0,.35,0);ring.rotation.x=Math.PI/2;ring.material=mat(z.accent,.48,.1,z.accent);
 const path=shadow(add(g,new THREE.RingGeometry(76,88,64),0,.025,0));path.rotation.x=-Math.PI/2;path.material=textured("dirt",.98);
 // A clear, traversable approach and a monumental gate give every hunting field a recognizable arrival point.
 const approach=shadow(add(g,new THREE.BoxGeometry(8,.14,64),0,.12,-34));approach.material=textured("dirt",.92);
 const gateStone=mat(z.kind==="frozen"?"#a9c8d1":z.kind==="abyss"||z.kind==="demon"?"#49384f":z.kind==="dragon"||z.kind==="ash"?"#75604d":"#827d6b",.72,.18);
 const gateMetal=mat(z.accent,.28,.62,z.accent);
 for(const x of [-7.2,7.2]){
  const footing=shadow(add(g,new THREE.BoxGeometry(4,1.5,4),x,.8,-67));footing.material=gateStone;
  const pillar=shadow(add(g,new THREE.BoxGeometry(2.25,12,2.4),x,7,-67));pillar.material=gateStone;
  const capital=shadow(add(g,new THREE.BoxGeometry(3.5,1.1,3.5),x,13.2,-67));capital.material=gateMetal;
  const banner=shadow(add(g,new THREE.BoxGeometry(.16,4.8,.12),x*1.48,9.5,-67));banner.material=mat(z.accent,.72,.05,z.accent);
  const torch=add(g,new THREE.OctahedronGeometry(.58,1),x*1.42,5.4,-62);torch.material=new THREE.MeshBasicMaterial({color:z.accent});
 }
 const arch=shadow(add(g,new THREE.TorusGeometry(7.15,.72,9,40,Math.PI),0,12.2,-67));arch.material=gateMetal;
 const lintel=shadow(add(g,new THREE.BoxGeometry(17,1.15,2.8),0,12.4,-67));lintel.material=gateStone;
 const crest=add(g,new THREE.OctahedronGeometry(1.8,1),0,15,-67);crest.material=new THREE.MeshStandardMaterial({color:z.accent,metalness:.38,roughness:.2,emissive:z.accent,emissiveIntensity:.7});
 const gateSigil=add(g,new THREE.TorusGeometry(2.45,.14,7,36),0,15,-67);gateSigil.material=new THREE.MeshBasicMaterial({color:z.accent,transparent:true,opacity:.86});
 if(z.kind==="forest"){for(let i=0;i<32;i++){const a=i/32*Math.PI*2;makeTree(g,Math.cos(a)*(55+(i%3)*8),Math.sin(a)*(55+(i%3)*8),.9+(i%4)*.13,i%2);}for(let i=0;i<34;i++){const a=i*2.399,r=18+(i%7)*6;makeGrassPatch(g,Math.cos(a)*r,Math.sin(a)*r,.7+(i%3)*.25,i%2?"#71894c":"#536f3e");}for(let i=0;i<12;i++){const a=i*2.4,r=15+(i%4)*8;makeMushroom(g,Math.cos(a)*r,Math.sin(a)*r,.75+(i%3)*.2,i%2?"#c76c56":"#d3a04f");}}
 if(z.kind==="ash"||z.kind==="dragon"){for(let i=0;i<25;i++){const a=i*2.4,r=28+(i%5)*10;makeRock(g,Math.cos(a)*r,Math.sin(a)*r,1+(i%3)*.3,z.kind==="dragon"?"#79604c":"#78604e");}for(let i=0;i<8;i++){const a=i*2.4,r=22+(i%4)*9;makeDeadTree(g,Math.cos(a)*r,Math.sin(a)*r,.75+(i%3)*.22);}}
 if(z.kind==="ruins"){for(let i=0;i<12;i++){const a=i/12*Math.PI*2,x=Math.cos(a)*57,zz=Math.sin(a)*57;const pillar=shadow(add(g,new THREE.CylinderGeometry(1.4,1.9,13,7),x,6.5,zz));pillar.material=mat("#8d8778");const cap=add(g,new THREE.BoxGeometry(4,1,4),x,13.2,zz);cap.material=mat("#b4a78d");}}
 if(z.kind==="swamp"){for(let i=0;i<16;i++){const a=i*2.4,r=25+(i%4)*9;const stump=shadow(add(g,new THREE.CylinderGeometry(.5,1.3,7,6),Math.cos(a)*r,3.5,Math.sin(a)*r));stump.material=mat("#40352e");const pool=add(g,new THREE.CircleGeometry(4+(i%3),16),Math.cos(a)*r, .12,Math.sin(a)*r);pool.rotation.x=-Math.PI/2;pool.material=mat("#367f68",.25,0,"#145f4a");}}
 if(z.kind==="frozen"){for(let i=0;i<20;i++){const a=i*2.4,r=25+(i%4)*10;const ice=shadow(add(g,new THREE.ConeGeometry(2.2+(i%3),9+(i%4)*2,6),Math.cos(a)*r,5,Math.sin(a)*r));ice.material=mat("#a8dce8",.2,.15,"#5caac3");}}
 if(z.kind==="abyss"||z.kind==="demon"){for(let i=0;i<14;i++){const a=i*2.4,r=27+(i%4)*10;const spire=shadow(add(g,new THREE.ConeGeometry(2.3,10+(i%4)*3,5),Math.cos(a)*r,5,Math.sin(a)*r));spire.material=mat("#3d294d",.4,.2,z.accent);const crystal=add(g,new THREE.OctahedronGeometry(1.2,1),Math.cos(a)*r,11,Math.sin(a)*r);crystal.material=mat(z.accent,.18,.1,z.accent);}for(let i=0;i<9;i++){const a=i*2.4,r=18+(i%4)*11;makeCrystalCluster(g,Math.cos(a)*r,Math.sin(a)*r,.8+(i%3)*.2,z.accent);}}
 if(z.kind==="forest"){for(let i=0;i<13;i++){const a=i*2.4,r=18+(i%4)*8;const stem=shadow(add(g,new THREE.CylinderGeometry(.18,.24,1.4,7),Math.cos(a)*r,.7,Math.sin(a)*r));stem.material=mat("#e5d4a3");const cap=shadow(add(g,new THREE.SphereGeometry(.85+(i%3)*.2,9,7),Math.cos(a)*r,1.5,Math.sin(a)*r));cap.material=mat(i%2?"#bd5369":"#d28b59",.42,0,"#9a344c");}}
 if(z.kind==="ash"){for(let i=0;i<12;i++){const a=i*2.4,r=22+(i%4)*9;const bone=shadow(add(g,new THREE.CylinderGeometry(.22,.36,5+(i%3),6),Math.cos(a)*r,2.5,Math.sin(a)*r));bone.material=mat("#b9a58a");bone.rotation.z=Math.sin(a)*.45;}}
 if(z.kind==="ruins"){for(let i=0;i<5;i++){const a=i*1.26,r=34;const obelisk=shadow(add(g,new THREE.BoxGeometry(2.2,15,2.2),Math.cos(a)*r,7.5,Math.sin(a)*r));obelisk.material=mat("#9c927c");const rune=add(g,new THREE.OctahedronGeometry(1.05,1),Math.cos(a)*r,15.8,Math.sin(a)*r);rune.material=mat(z.accent,.2,.25,z.accent);}}
 if(z.kind==="demon"){for(let i=0;i<8;i++){const a=i*.78,r=18+i%3*9;const crack=add(g,new THREE.BoxGeometry(1.1,.12,16),Math.cos(a)*r,.16,Math.sin(a)*r);crack.rotation.y=a;crack.material=mat("#ff623f",.22,0,"#ed321f");}}
 if(z.kind==="frozen"){for(let i=0;i<12;i++){const a=i*2.1,r=18+(i%4)*8;const shard=shadow(add(g,new THREE.OctahedronGeometry(2.4+(i%3)*.5,1),Math.cos(a)*r,2.8,Math.sin(a)*r));shard.scale.y=2.3;shard.material=mat("#b9f1ff",.14,.28,"#64c9e8");}}
 if(z.kind==="swamp"){for(let i=0;i<18;i++){const a=i*2.4,r=16+(i%5)*8;for(let j=0;j<3;j++){const reed=shadow(add(g,new THREE.CylinderGeometry(.07,.12,3.8+j*.45,5),Math.cos(a)*r+j*.45,1.9,Math.sin(a)*r));reed.material=mat("#7d9251");reed.rotation.z=(j-1)*.2;}}for(let i=0;i<8;i++){const a=i*2.4,r=20+(i%4)*8;makeDeadTree(g,Math.cos(a)*r,Math.sin(a)*r,.8+(i%3)*.18);}}
 if(z.kind==="dragon"){for(let i=0;i<5;i++){const a=i*1.15,r=18+i%2*9;const rib=shadow(add(g,new THREE.TorusGeometry(7,.65,7,18,Math.PI),Math.cos(a)*r,4,Math.sin(a)*r));rib.material=mat("#b7a18a");rib.rotation.x=Math.PI/2;rib.rotation.z=a;const fang=shadow(add(g,new THREE.ConeGeometry(.8,4.5,6),Math.cos(a)*r,2.2,Math.sin(a)*r));fang.material=mat("#d2c2a6");}}
 // Small ground cover makes each hunting field read as a place, not a flat arena.
 if(z.kind!=="frozen"&&z.kind!=="abyss"&&z.kind!=="demon"){for(let i=0;i<30;i++){const a=i*2.399,r=12+(i%7)*7;makeGrassPatch(g,Math.cos(a)*r,Math.sin(a)*r,.42+(i%3)*.2,z.kind==="swamp"?"#536f46":z.kind==="ash"?"#82705b":"#667e4b");}}
 if(z.kind==="frozen"){for(let i=0;i<16;i++){const a=i*2.4,r=15+(i%5)*8;makeCrystalCluster(g,Math.cos(a)*r,Math.sin(a)*r,.7+(i%3)*.18,"#9dddea");}}
 const count=z.kind==="frozen"?120:z.kind==="ash"?95:72,positions=new Float32Array(count*3),velocities=new Float32Array(count*3);
 for(let i=0;i<count;i++){const seed=i+zoneKey.length*17;positions[i*3]=Math.sin(seed*12.989)*62;positions[i*3+1]=2+Math.abs(Math.sin(seed*7.31))*34;positions[i*3+2]=Math.cos(seed*9.173)*62;velocities[i*3]=Math.sin(seed*2.17)*.035;velocities[i*3+1]=z.kind==="frozen"?-.045:.025+Math.abs(Math.sin(seed))*.035;velocities[i*3+2]=Math.cos(seed*3.71)*.035;}
 const particleGeo=new THREE.BufferGeometry();particleGeo.setAttribute("position",new THREE.BufferAttribute(positions,3));
 const particleMat=new THREE.PointsMaterial({color:z.accent,size:z.kind==="frozen"?1.25:1.05,transparent:true,opacity:.55,depthWrite:false,blending:THREE.AdditiveBlending});
 const particles=new THREE.Points(particleGeo,particleMat);g.add(particles);biomeAtmospheres.push({particles,velocities,kind:z.kind,count});
 // Each biome receives a different crest silhouette above the same navigable gate frame.
 if(z.kind==="forest"){const crown=shadow(add(g,new THREE.ConeGeometry(2.1,4.8,7),0,17.5,-67));crown.material=mat("#7da85c",.6,.1);}
 else if(z.kind==="ash"){const skull=shadow(add(g,new THREE.SphereGeometry(1.75,10,8),0,16.4,-67));skull.material=mat("#c1a58a",.7,.08);for(const x of [-.8,.8]){const horn=add(g,new THREE.ConeGeometry(.45,2.3,6),x,17.5,-67);horn.material=gateStone;}}
 else if(z.kind==="ruins"){const rune=add(g,new THREE.BoxGeometry(.45,3.2,.3),0,15,-65.4);rune.material=new THREE.MeshBasicMaterial({color:"#fff0b0"});}
 else if(z.kind==="demon"){for(const x of [-1.4,1.4]){const horn=shadow(add(g,new THREE.ConeGeometry(.8,3.6,6),x,17,-67));horn.material=gateStone;horn.rotation.z=x*.18;}}
 else if(z.kind==="frozen"){const ice=shadow(add(g,new THREE.ConeGeometry(1.5,4.8,6),0,17.4,-67));ice.material=mat("#c4f3ff",.12,.25,"#6ed9ff");}
 else if(z.kind==="swamp"){const eye=add(g,new THREE.SphereGeometry(.55,10,8),0,15,-65.6);eye.material=new THREE.MeshBasicMaterial({color:"#b7ed79"});}
 else if(z.kind==="abyss"){const core=add(g,new THREE.IcosahedronGeometry(2.1,1),0,16,-67);core.material=new THREE.MeshStandardMaterial({color:"#c18bff",emissive:"#923cff",emissiveIntensity:1.2,metalness:.3,roughness:.18});}
 else if(z.kind==="dragon"){const bone=shadow(add(g,new THREE.ConeGeometry(1.9,4.5,5),0,17.2,-67));bone.material=mat("#d7c3a6",.72,.12);bone.rotation.z=Math.PI;}
 scene.add(g);
}
function createWorld(){
 scene=new THREE.Scene();scene.background=new THREE.Color("#17231f");scene.fog=new THREE.FogExp2("#17231f",.00072);
 const hemi=new THREE.HemisphereLight("#c6d8ed","#45392d",1.25);hemiLight=hemi;scene.add(hemi);
 const sun=new THREE.DirectionalLight("#ffe1b0",2.4);sunLight=sun;sun.position.set(220,320,200);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-320;sun.shadow.camera.right=320;sun.shadow.camera.top=320;sun.shadow.camera.bottom=-320;scene.add(sun);
 const fill=new THREE.DirectionalLight("#9dbbda",.55);fill.position.set(100,65,-130);scene.add(fill);
 const ground=shadow(add(scene,new THREE.PlaneGeometry(920,920),0,-.15,0));ground.rotation.x=-Math.PI/2;ground.material=textured("grass",1);
 const plaza=shadow(add(scene,new THREE.CylinderGeometry(82,86,1.2,64),0,.45,0));plaza.material=textured("cobble",.94);
 const inner=add(scene,new THREE.CylinderGeometry(62,64,.12,64),0,1.08,0);inner.material=textured("stone",.96);
 // Town green belt: layered trees, boulders and undergrowth frame the playable village.
 for(let i=0;i<42;i++){const a=i/42*Math.PI*2,r=104+(i%4)*7;makeTree(scene,Math.cos(a)*r,Math.sin(a)*r,.72+(i%5)*.12,i%2);}
 for(let i=0;i<30;i++){const a=i*2.399,r=94+(i%5)*8;const shrub=add(scene,new THREE.DodecahedronGeometry(1.6+(i%3)*.35,1),Math.cos(a)*r,.9,Math.sin(a)*r);shrub.material=mat(i%2?"#456b3e":"#6b7544");shrub.scale.y=.65;}
 const fountain=shadow(add(scene,new THREE.CylinderGeometry(5.5,6.5,2.4,20),0,2,0));fountain.material=mat("#7e918e",.32,.4);
 const water=add(scene,new THREE.CylinderGeometry(4.8,4.8,.16,24),0,3.28,0);water.material=mat("#4ab9ca",.2,.15,"#1d98b5");
 const spire=shadow(add(scene,new THREE.CylinderGeometry(.7,1.1,7,8),0,6.8,0));spire.material=mat("#c1b38f",.3,.4);
 const roads=Array.from({length:8},(_,i)=>i*Math.PI/4);
 for(const a of roads){const road=shadow(add(scene,new THREE.BoxGeometry(18,.22,118),Math.sin(a)*116,.16,-Math.cos(a)*116));road.rotation.y=-a;road.material=textured("dirt",.96);}
 for(const [id,p] of Object.entries({hall:[0,-43],restaurant:[-38,-23],infirmary:[38,-23],inn:[-38,28],tavern:[38,28],forge:[0,47],training:[-67,0],library:[67,0],academy:[0,75],warehouse:[-68,43],exchange:[68,43],bounty:[0,-78],bank:[-78,-43]})){
  const fake={width:2.4,height:2.2};const b=makeBuilding(id,fake,1);b.position.set(p[0],0,p[1]);scene.add(b);buildingMeshes.set(id,b);
 }
 for(const [id] of Object.entries(ZONES))createZoneScene(id);
 // Village outskirts: timber fencing, signposts, market stalls and benches provide scale.
 for(let i=0;i<14;i++){const a=i/14*Math.PI*2,r=82;makeFence(scene,Math.cos(a)*r,Math.sin(a)*r,12,-a,"#755238");}
 for(let i=0;i<12;i++){const a=i/12*Math.PI*2,r=88;makeLantern(scene,Math.cos(a)*r,Math.sin(a)*r,.82+(i%3)*.08);}
 for(const [x,z,rot] of [[-22,-8,0],[22,-8,Math.PI],[ -22,15,0],[22,15,Math.PI]]){const bench=new THREE.Group();bench.position.set(x,0,z);bench.rotation.y=rot;const wood=mat("#765039");const seat=shadow(add(bench,new THREE.BoxGeometry(5,.35,1.4),0,1.2,0));seat.material=wood;for(const px of [-1.8,1.8]){const leg=shadow(add(bench,new THREE.BoxGeometry(.35,1.2,.35),px,.6,0));leg.material=wood;}const back=shadow(add(bench,new THREE.BoxGeometry(5,1.5,.3),0,2,-.5));back.material=wood;scene.add(bench);}

 // Living village layer: market stalls, supply crates and residents with daily routines.
 makeMarketStall(scene,-28,-5,.18,"#a84e3d");
 makeMarketStall(scene,29,8,Math.PI-.18,"#547b63");
 makeMarketStall(scene,-6,34,Math.PI/2,"#8b6caa");
 [[-34,-18,"merchant"],[34,-18,"guard"],[-20,22,"villager"],[20,24,"villager"],[4,-31,"smith"],[-4,12,"guard"],[42,1,"merchant"]].forEach(([x,z,role],i)=>makeVillageActor(x,z,role,i));

}
function setup(container){
 mount=container;
 renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.8));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
 renderer.domElement.className="three-world-canvas";container.appendChild(renderer.domElement);
 container.style.position="relative";
 hudLayer=document.createElement("div");hudLayer.className="three-hud-layer";hudLayer.setAttribute("aria-hidden","true");container.appendChild(hudLayer);
 camera=new THREE.PerspectiveCamera(48,1,.5,2200);camera.position.set(0,112,138);
 controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.06;controls.maxPolarAngle=Math.PI/2-.06;controls.minDistance=24;controls.maxDistance=1100;controls.target.set(0,4,0);
 createWorld();resize();
 window.addEventListener("resize",resize);
 animate();
}
function resize(){
 if(!renderer||!mount)return;const w=Math.max(1,mount.clientWidth),h=Math.max(1,mount.clientHeight);
 if(w===lastSize.w&&h===lastSize.h)return;lastSize={w,h};renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
}
function positionForHunter(h,state=lastState){
 // Service actions are simulated on the village grid (40 logical units per tile).
 const villageServices=["heal","eat","sleep","relax","trade","store"];
 if(villageServices.includes(h.action)){
  return {x:(Number(h.x??480)-480)*.185,z:(Number(h.y??280)-280)*.185};
 }
 const zone=ZONES[state?.zoneId]||ZONES.corruptedForest;
 const base={x:zone.center[0]+(Number(h.x??300)-700)*.16,z:zone.center[1]+(Number(h.y??220)-220)*.16};
 // Once the party reaches melee range, render a deliberate front/back formation
 // around the shared target. The simulation coordinates remain authoritative.
 if(h.action!=="attack"||!h.target)return base;
 const target=(state?.monsters||[]).find(m=>m.id===h.target&&m.alive!==false);
 if(!target)return base;
 const targetIndex=(state?.monsters||[]).findIndex(m=>m.id===target.id);
 const center=positionForMonster(target,Math.max(0,targetIndex),state);
 const party=(state?.hunters||[]).filter(member=>member.action==="attack"&&member.target===h.target&&member.hp>0)
  .slice().sort((a,b)=>String(a.id).localeCompare(String(b.id)));
 if(party.length<2)return base;
 const slot=Math.max(0,party.findIndex(member=>member.id===h.id));
 const ranged=h.classId==="ranger"||h.classId==="wizard";
 const sameRole=party.filter(member=>(member.classId==="ranger"||member.classId==="wizard")===ranged);
 const roleSlot=Math.max(0,sameRole.findIndex(member=>member.id===h.id));
 const roleCount=Math.max(1,sameRole.length);
 const angle=(roleSlot/roleCount)*Math.PI*2+(ranged?Math.PI/roleCount:0);
 const radius=ranged?7.1:3.25;
 // A tiny deterministic slot offset prevents same-role models from overlapping.
 const stagger=(slot%2)*.35;
 return {x:center.x+Math.cos(angle)*(radius+stagger),z:center.z+Math.sin(angle)*(radius+stagger)};
}
function positionForMonster(m,index,state){
 const zone=ZONES[state.zoneId]||ZONES.corruptedForest;const x=(Number(m.x||700)-700)*.16+(index%4-1.5)*5;const z=(Number(m.y||220)-220)*.16+(Math.floor(index/4)-.5)*6;
 return {x:zone.center[0]+x,z:zone.center[1]+z};
}
function syncGroup(map,items,make,key,place,kind){
 const keep=new Set();
 for(let i=0;i<items.length;i++){const item=items[i];if(item.alive===false)continue;const id=key(item,i);keep.add(id);let g=map.get(id);
 if(kind==="hunter"&&g){
  const signature=JSON.stringify([item.equipment||{},item.equipmentAffixes||{},item.gearLevel||item.gear||0]);
  if(signature!==g.userData.equipmentSignature){scene.remove(g);g.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material.dispose();}});map.delete(id);g=null;}
 }
 if(!g){g=make(item,i);map.set(id,g);scene.add(g);}const p=place(item,i);
 // Simulation positions update in 500 ms steps. Ease rendered models toward their
 // latest target every frame so travel reads as continuous locomotion.
 const u=g.userData,t=clock.elapsedTime+u.phase;
 if(u.visualX===undefined){u.visualX=p.x;u.visualZ=p.z;u.lastTargetX=p.x;u.lastTargetZ=p.z;u.movingUntil=0;}
 if(Math.hypot(p.x-u.lastTargetX,p.z-u.lastTargetZ)>.015){u.movingUntil=t+.72;u.lastTargetX=p.x;u.lastTargetZ=p.z;}
 const blend=1-Math.exp(-13*renderDelta);
 u.visualX+=(p.x-u.visualX)*blend;u.visualZ+=(p.z-u.visualZ)*blend;
 g.position.x=u.visualX;g.position.z=u.visualZ;
 if(kind==="hunter"){
 const attack=item.action==="attack",evade=item.action==="evade",walk=item.action==="hunt"||evade||t<u.movingUntil,cycle=t*(evade?14:walk?10.5:2.2),pulse=Math.sin(cycle);
 if(Number(item.hp)<(u.lastHp??Number(item.hp)))u.hitAt=t;u.lastHp=Number(item.hp)||0;
 const hitAge=t-(u.hitAt??-10),hitPulse=hitAge>=0&&hitAge<.24?Math.sin(hitAge/.24*Math.PI):0;
 g.scale.setScalar((u.baseScale||1.28)*(1-hitPulse*.07));g.position.y=hitPulse*.18+(walk?Math.abs(Math.sin(cycle*2))*.13:Math.sin(t*2.1+u.phase)*.055);
 const classId=item.classId||"berserker";
 const target=(lastState?.monsters||[]).find(m=>m.id===item.target&&m.alive!==false),targetIndex=target?(lastState?.monsters||[]).findIndex(m=>m.id===target.id):-1,targetPosition=target?positionForMonster(target,Math.max(0,targetIndex),lastState):null;
 const facing=targetPosition?Math.atan2(targetPosition.x-p.x,targetPosition.z-p.z):null;
 g.rotation.y=facing!==null?facing+(attack?Math.sin(cycle*.5)*.055:0):walk?Math.sin(t*3+u.phase)*.08:Math.sin(t*.45+u.phase)*.012;
 g.rotation.z=(attack?-.055-Math.max(0,pulse)*.075:evade?-.18+Math.sin(cycle)*.05:walk?Math.sin(cycle)*.028:Math.sin(t*1.1+u.phase)*.008)+hitPulse*.12;
 u.leftArm.rotation.x=attack?(classId==="wizard"?-.65+Math.sin(cycle)*.42:classId==="ranger"?-.35+Math.sin(cycle)*.24:classId==="paladin"?-.25+Math.max(0,pulse)*.22:Math.sin(cycle)*.82):walk?Math.sin(cycle)*(evade?.68:.52):Math.sin(t*1.3+u.phase)*.055;
 u.rightArm.rotation.x=attack?(classId==="wizard"?-1.05+Math.sin(cycle)*.58:classId==="ranger"?-.95+Math.max(0,pulse)*.42:-1.25+Math.sin(cycle)*1.08):walk?Math.sin(cycle+Math.PI)*(evade?.68:.52):Math.sin(t*1.2+u.phase)*.055;
 u.rightArm.rotation.z=attack?(classId==="berserker"?-.65+Math.sin(cycle)*.3:classId==="darkknight"?-.52+Math.sin(cycle)*.4:classId==="wizard"?-.22:0):0;
 u.hands?.forEach((hand,j)=>{hand.rotation.x=attack?(j===0?-.12:.18)+Math.max(0,pulse)*.16:walk?Math.sin(cycle+j*Math.PI)*.12:Math.sin(t*1.2+j)*.018;hand.rotation.z=attack?(j===0?.08:-.08):0;});
 u.leftArm.rotation.z=attack&&classId==="darkknight"?.45+Math.sin(cycle)*.35:0;
 u.legs.forEach((leg,j)=>leg.rotation.x=walk?Math.sin(cycle+j*Math.PI)*(evade?.92:.78):attack?Math.sin(cycle*1.15+j*Math.PI)*.28:Math.sin(t*1.35+j*Math.PI)*.035);
 u.headPivot.rotation.x=attack?-.12+Math.sin(cycle)*.08:walk?Math.sin(cycle)*.045:Math.sin(t*.8+u.phase)*.018+hitPulse*.16;
 u.headPivot.rotation.y=attack?Math.sin(cycle*.5)*.12:Math.sin(t*.5+u.phase)*.035;
 if(u.shield)u.shield.rotation.z=attack?-Math.max(0,pulse)*.25:Math.sin(t*1.4)*.025;
 if(u.weapon&&classId==="ranger")u.weapon.rotation.z=attack?Math.sin(cycle)*.12:0;
 u.aura.rotation.z=t*.55;if(u.legendRing)u.legendRing.rotation.z=-t*.48;
 if(u.pet){u.pet.position.y=2.15+Math.sin(t*2.4)*.28;u.pet.rotation.y=t*1.4;}
 u.cape.rotation.x=-.25+Math.sin(t*(walk?5.2:2.2)+u.phase)*.17+(walk?.18:attack?.24:0);
 u.shoulders?.forEach((pad,j)=>pad.rotation.z=Math.sin(t*1.1+j)*.035);
 u.aura.material.opacity=.45+u.gearTier*.07;
 const service=["heal","eat","sleep","relax","trade","store"].includes(item.action),badge=u.activityBadge;
 if(badge){badge.visible=service;badge.position.y=6.25+Math.sin(t*2.8)*.16;badge.rotation.y=Math.sin(t*1.2)*.18;for(const [name,symbol] of Object.entries(u.activitySymbols||{}))symbol.visible=name===item.action;}
 if(item.action==="heal"){u.leftArm.rotation.x=-1.05+Math.sin(t*2)*.12;u.rightArm.rotation.x=-1.05-Math.sin(t*2)*.12;u.headPivot.rotation.x=-.08;u.aura.material.opacity=.68;}
 else if(item.action==="eat"){u.rightArm.rotation.x=-1.25+Math.sin(t*5)*.42;u.leftArm.rotation.x=-.32;u.headPivot.rotation.x=.18+Math.max(0,Math.sin(t*5))*.12;}
 else if(item.action==="sleep"){u.leftArm.rotation.x=.08;u.rightArm.rotation.x=.08;u.leftArm.rotation.z=-.12;u.rightArm.rotation.z=.12;u.headPivot.rotation.x=.32;u.legs.forEach((leg,j)=>leg.rotation.x=j===0?-.12:.12);g.rotation.z=Math.sin(t*1.1)*.018;}
 else if(item.action==="relax"){u.leftArm.rotation.x=-.8+Math.sin(t*1.8)*.18;u.rightArm.rotation.x=-.8-Math.sin(t*1.8)*.18;g.rotation.y+=Math.sin(t*1.7)*.025;}
 else if(item.action==="trade"||item.action==="store"){u.rightArm.rotation.x=-.95+Math.sin(t*3.2)*.28;u.leftArm.rotation.x=-.75-Math.sin(t*3.2)*.18;u.headPivot.rotation.x=-.12;}
 else if(item.action==="down"){u.leftArm.rotation.x=-.9;u.rightArm.rotation.x=-.9;u.headPivot.rotation.x=.65;u.legs.forEach((leg,j)=>leg.rotation.x=j===0?-.55:.25);g.rotation.z=.48;}
 const attacks=item.combatCounters?.attacks||0;
 if(attacks>u.lastAttacks){const target=(lastState?.monsters||[]).find(m=>m.id===item.target);spawnClassSkillEffect(item,target);u.lastAttacks=attacks;}
 const shieldTicks=item.shieldTicks||0;if(shieldTicks>u.lastShieldTicks)spawnClassSkillEffect({...item,classId:"paladin"},null);
 u.lastShieldTicks=shieldTicks;u.lastAction=item.action;
}else{
 const u=g.userData,now=clock.getElapsedTime(),t=now*.9+u.phase;
 if(Number(item.hp)<(u.lastHp??Number(item.hp)))u.hitAt=now;u.lastHp=Number(item.hp)||0;
 const hitAge=now-(u.hitAt??-10),hitPulse=hitAge>=0&&hitAge<.22?Math.sin(hitAge/.22*Math.PI):0;
 const focused=(lastState?.hunters||[]).some(h=>h.target===item.id&&(h.action==="hunt"||h.action==="attack"));
 if(u.targetRing){u.targetRing.visible=focused;u.targetRing.scale.setScalar(1+Math.sin(t*3.8+u.phaseSeed)*.045);u.targetRing.material.opacity=.42+Math.sin(t*3.8+u.phaseSeed)*.12;}
 const attacker=(lastState?.hunters||[]).find(h=>h.target===item.id),attackerIndex=attacker?(lastState?.hunters||[]).findIndex(h=>h.id===attacker.id):-1,attackerPosition=attacker?positionForHunter(attacker,lastState):null;
 if(attackerPosition)g.rotation.y=Math.atan2(attackerPosition.x-p.x,attackerPosition.z-p.z);
 const elapsed=now-(u.attackAt??-10),lunge=elapsed>=0&&elapsed<.28?Math.sin((elapsed/.28)*Math.PI):0;
 if(u.attackDir&&lunge>0){g.position.x=p.x+u.attackDir.x*lunge*2.8;g.position.z=p.z+u.attackDir.z*lunge*2.8;g.rotation.x=-lunge*.12;}else{g.position.x=p.x;g.position.z=p.z;g.rotation.x=0;}
 const attackCooldown=item.attackCooldown||0;
 if((item.elite||item.boss)&&attackCooldown>0&&u.lastAttackCooldown===0)spawnMonsterTelegraph(item);
 u.lastAttackCooldown=attackCooldown;
 if(Number.isFinite(item.lastAttackTick)&&item.lastAttackTick!==u.lastAttackTick){
  u.lastAttackTick=item.lastAttackTick;u.attackAt=now;
  const victim=(lastState?.hunters||[]).find(h=>h.id===item.lastAttackedHunterId)||attacker;
  if(victim){const dx=victim.x-p.x,dz=victim.y-p.z,len=Math.hypot(dx,dz)||1;u.attackDir={x:dx/len,z:dz/len};}
  if(item.boss||item.elite)spawnMonsterTelegraph(item);
 }
 if(item.boss){
  const ratio=Math.max(0,Number(item.hp||0)/Math.max(1,Number(item.maxHp||1))),phase=ratio<=.30?3:ratio<=.65?2:1;
  if(u.phase!==phase){u.phase=phase;if(phase>1&&u.phaseEffectPlayed<phase){spawnBossPhaseBurst({...item,phase});u.phaseEffectPlayed=phase;}}
  if(u.phaseAura){u.phaseAura.visible=phase>1;u.phaseAura.scale.setScalar(phase===3?1.28:1);u.phaseAura.material.color.set(phase===3?"#ff9d3d":"#ff526d");u.phaseAura.material.opacity=(phase===3?.72:.58)+Math.sin(t*(phase===3?6:4))*.2;}
  if(u.aura.material?.color)u.aura.material.color.set(phase===3?"#ff9d3d":phase===2?"#ff526d":"#f0abfc");
  if(u.bossCore?.material?.emissive)u.bossCore.material.emissive.set(phase===3?"#fff0a6":phase===2?"#ff3158":"#c026d3");
 }
 g.position.y=Math.sin(t*1.7)*(u.kind==="wraith"?.72:.3);u.aura.rotation.z=t*.12;
 u.limbs.forEach((limb,j)=>limb.rotation.x=Math.sin(t*1.8+j*Math.PI)*.3);
 const strike=elapsed>=0&&elapsed<.28?Math.sin(elapsed/.28*Math.PI):0;
 if(item.behaviorState==="pursue")g.rotation.z=-.055;
 else if(item.behaviorState==="retreat")g.rotation.z=.045;
 else if(item.behaviorState==="flee")g.rotation.z=.12;
 else if(item.behaviorState==="stalk"||item.behaviorState==="kite")g.rotation.z=Math.sin(t*2.1)*.025;
 else g.rotation.z=Math.sin(t*.7+u.phase)*.012;
 if(u.kind==="wolf"){g.rotation.x=-strike*.18;if(u.tail)u.tail.rotation.x=Math.sin(t*2.3)*.28+strike*.22;}
 else if(u.kind==="golem"){g.rotation.x=strike*.22;g.position.y+=strike*.12;}
 else if(u.kind==="dragon"){u.wings?.forEach((wing,j)=>wing.rotation.z+=(j===0?-1:1)*strike*.42);}
 else if(u.kind==="wraith"){u.wisps?.forEach(w=>w.scale.setScalar(1+strike*.35));}
 else if(u.kind==="slime"&&u.body){u.body.scale.y=.72+Math.sin(t*2.8)*.09+strike*.2;u.body.scale.x=1.35-Math.sin(t*2.8)*.07-strike*.12;}
 u.wings?.forEach((wing,j)=>{wing.rotation.z=(j===0?-1:1)*(.12+Math.sin(t*3.4)*.48);});
 if(u.tail)u.tail.rotation.x=Math.sin(t*2.3)*.28;
 u.wisps?.forEach((w,j)=>{w.rotation.y=t*(.8+j*.2);w.position.y=.2-j*.55+Math.sin(t*2+j)*.18;});
 if(u.kind==="slime"&&u.body){u.body.scale.y=.72+Math.sin(t*2.8)*.09;u.body.scale.x=1.35-Math.sin(t*2.8)*.07;}
 if(u.kind==="golem")g.rotation.z=Math.sin(t*.7)*.025;
 if(u.bossCore){u.bossCore.rotation.y=t*1.8;u.bossCore.rotation.x=t*.7;u.bossCore.scale.setScalar(1+Math.sin(t*3.2)*.13);u.bossSpikes?.forEach((spike,j)=>spike.rotation.z=-(j===0?-1:1)*(.28+Math.sin(t*1.5)*.08));}
 const sc=u.baseScale*(item.elite?1.18:1);g.scale.setScalar(sc*(1+hitPulse*.09));g.rotation.z=(u.kind==="golem"?Math.sin(t*.7)*.025:0)+hitPulse*.12;
}
 }
 for(const [id,g] of map)if(!keep.has(id)){scene.remove(g);map.delete(id);}
}
function spawnClassSkillEffect(hunter,target){
 const style=CLASS_STYLE[hunter.classId]||CLASS_STYLE.berserker,color=style.glow||"#f5d76e";
 const from=positionForHunter(hunter,lastState),targetIndex=(lastState?.monsters||[]).findIndex(m=>m.id===target?.id),to=target?positionForMonster(target,Math.max(0,targetIndex),lastState):from;
 const g=new THREE.Group();g.position.set(to.x,4.2,to.z);
 const glow=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.88,depthWrite:false});
 const dark=new THREE.MeshBasicMaterial({color:style.armor||color,transparent:true,opacity:.72,depthWrite:false});
 const ring=new THREE.Mesh(new THREE.TorusGeometry(1.1,.09,7,32),glow);ring.rotation.x=Math.PI/2;g.add(ring);
 if(hunter.classId==="berserker"){
  const arc=new THREE.Mesh(new THREE.TorusGeometry(2.15,.16,6,28,Math.PI*1.25),glow);arc.rotation.set(Math.PI/2,0,-.6);g.add(arc);
  for(let i=0;i<3;i++){const shard=new THREE.Mesh(new THREE.ConeGeometry(.22,1.3,5),dark);shard.position.set(Math.cos(i*2.1)*1.5,.2,Math.sin(i*2.1)*1.5);shard.rotation.z=Math.PI/2;g.add(shard);}
 }else if(hunter.classId==="ranger"){
  const arrow=new THREE.Mesh(new THREE.CylinderGeometry(.055,.055,3.6,6),glow);arrow.rotation.x=Math.PI/2;arrow.position.set(0,.25,0);g.add(arrow);
  const tip=new THREE.Mesh(new THREE.ConeGeometry(.22,.65,5),dark);tip.rotation.x=Math.PI/2;tip.position.z=1.9;g.add(tip);
 }else if(hunter.classId==="paladin"){
  const halo=new THREE.Mesh(new THREE.TorusGeometry(2.35,.12,7,40),glow);halo.rotation.x=Math.PI/2;halo.position.y=.1;g.add(halo);
  const pillar=new THREE.Mesh(new THREE.CylinderGeometry(.12,.85,3.8,12,1,true),glow);pillar.position.y=1.6;g.add(pillar);
 }else if(hunter.classId==="wizard"){
  const orb=new THREE.Mesh(new THREE.IcosahedronGeometry(.9,2),glow);orb.position.y=.7;g.add(orb);
  for(let i=0;i<3;i++){const orbit=new THREE.Mesh(new THREE.TorusGeometry(1.35+i*.35,.055,5,28),dark);orbit.rotation.set(i*.8,0,i*.65);g.add(orbit);}
 }else if(hunter.classId==="darkknight"){
  const core=new THREE.Mesh(new THREE.IcosahedronGeometry(1.05,1),dark);core.position.y=.5;g.add(core);
  for(let i=0;i<4;i++){const spike=new THREE.Mesh(new THREE.ConeGeometry(.2,1.45,5),glow);spike.position.set(Math.cos(i*Math.PI/2)*1.2,.2,Math.sin(i*Math.PI/2)*1.2);spike.rotation.z=Math.PI/2;g.add(spike);}
 }else{const fallback=new THREE.Mesh(new THREE.SphereGeometry(.8,12,10),glow);g.add(fallback);}
 const treeRank=Math.min(3,(hunter.treeSkills||[]).length);
 if(treeRank>0){
  const empowered=new THREE.Mesh(new THREE.TorusGeometry(1.55+treeRank*.34,.07+treeRank*.018,6,36),new THREE.MeshBasicMaterial({color:treeRank===3?"#fff0a6":color,transparent:true,opacity:.86,depthWrite:false}));
  empowered.rotation.x=Math.PI/2;empowered.position.y=.22+treeRank*.16;g.add(empowered);
  if(treeRank>=2){for(let i=0;i<treeRank*2;i++){const a=i*Math.PI*2/(treeRank*2),shard=new THREE.Mesh(new THREE.OctahedronGeometry(.16+treeRank*.035,1),dark);shard.position.set(Math.cos(a)*(1.8+treeRank*.24),.35+Math.sin(a*2)*.22,Math.sin(a)*(1.8+treeRank*.24));g.add(shard);}}
 }
 scene.add(g);
 combatEffects.push({kind:"skill",visual:g,life:.62,max:.62,from:new THREE.Vector3(from.x,4.2,from.z),to:new THREE.Vector3(to.x,4.2,to.z),classId:hunter.classId});
}
function spawnLootBurst(monster,index,state){
 const p=positionForMonster(monster,index,state),rare=!!(monster.elite||monster.boss),color=monster.boss?"#fbbf24":rare?"#c084fc":"#8fe3c2";
 const g=new THREE.Group();g.position.set(p.x,.7,p.z);
 const core=new THREE.Mesh(new THREE.OctahedronGeometry(monster.boss?.82:rare?.58:.38,1),new THREE.MeshStandardMaterial({color,metalness:.48,roughness:.2,emissive:color,emissiveIntensity:.75,transparent:true,opacity:.96}));
 core.position.y=1.2;g.add(core);
 for(let i=0;i<(rare?5:3);i++){const shard=new THREE.Mesh(new THREE.TetrahedronGeometry(rare?.22:.14,0),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9}));const a=i*Math.PI*2/(rare?5:3);shard.position.set(Math.cos(a)*(rare?1.15:.72),.7+Math.sin(a*.8)*.35,Math.sin(a)*(rare?1.15:.72));g.add(shard);}
 const halo=new THREE.Mesh(new THREE.TorusGeometry(rare?1.45:.9,.055,5,28),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.85}));halo.rotation.x=Math.PI/2;g.add(halo);
 scene.add(g);combatEffects.push({kind:"loot",visual:g,life:rare?3.2:2.2,max:rare?3.2:2.2,rare});
}
function spawnLootPickupFlow(monster,index,state){
 const drops=Array.isArray(monster.lastLoot)?monster.lastLoot:[];
 const hunter=(state.hunters||[]).find(h=>h.id===monster.lastKillerId);
 if(!hunter||!drops.length)return;
 const from=positionForMonster(monster,index,state),destination=positionForHunter(hunter,state);
 const palette={wood:"#b98a54",stone:"#a8b0b8",leather:"#b8794d",essence:"#8b7cff",herbs:"#79c66d",iron:"#9aa7b5",monsterCores:"#e879f9",rareEssence:"#f0abfc",ancientRelic:"#fbbf24",demonSigil:"#fb7185"};
 for(let i=0;i<Math.min(8,drops.length);i++){
  const drop=drops[i],color=palette[drop.item]||"#8fe3c2",g=new THREE.Group();
  const crystal=new THREE.Mesh(drop.item==="demonSigil"?new THREE.TorusKnotGeometry(.22,.07,24,6):drop.item==="ancientRelic"?new THREE.DodecahedronGeometry(.32,1):new THREE.OctahedronGeometry(.24,1),new THREE.MeshStandardMaterial({color,metalness:.42,roughness:.22,emissive:color,emissiveIntensity:.72,transparent:true,opacity:.96}));
  g.add(crystal);
  const halo=new THREE.Mesh(new THREE.TorusGeometry(.42,.035,5,20),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9}));halo.rotation.x=Math.PI/2;g.add(halo);
  g.position.set(from.x,1.3+(i%3)*.18,from.z);scene.add(g);
  combatEffects.push({kind:"lootPickup",visual:g,from:new THREE.Vector3(from.x,1.3+(i%3)*.18,from.z),to:new THREE.Vector3(destination.x,3.6,destination.z),life:.92+i*.045,max:.92+i*.045,index:i});
 }
}
function spawnSummonPortal(event,state){
 const boss=(state.monsters||[]).find(m=>m.id===event.bossId);
 if(!boss)return;
 const index=state.monsters.findIndex(m=>m.id===boss.id),p=positionForMonster(boss,Math.max(0,index),state);
 const color=event.color||"#c084fc",g=new THREE.Group();g.position.set(p.x,.16,p.z);
 const glow=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.92,side:THREE.DoubleSide,depthWrite:false});
 const outer=new THREE.Mesh(new THREE.TorusGeometry(4.4,.2,8,56),glow);outer.rotation.x=Math.PI/2;g.add(outer);
 const inner=new THREE.Mesh(new THREE.CircleGeometry(3.5,48),new THREE.MeshBasicMaterial({color:"#21132e",transparent:true,opacity:.68,side:THREE.DoubleSide,depthWrite:false}));inner.rotation.x=-Math.PI/2;inner.position.y=.025;g.add(inner);
 for(let i=0;i<8;i++){const shard=new THREE.Mesh(new THREE.ConeGeometry(.32,2.2,5),glow);const a=i*Math.PI/4;shard.position.set(Math.cos(a)*4.7,1.1,Math.sin(a)*4.7);shard.rotation.z=Math.PI;shard.rotation.y=-a;g.add(shard);}
 const pillar=new THREE.Mesh(new THREE.CylinderGeometry(.22,.8,9,10,1,true),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.3,side:THREE.DoubleSide,depthWrite:false}));pillar.position.y=4.5;g.add(pillar);
 scene.add(g);combatEffects.push({kind:"telegraph",visual:g,life:1.65,max:1.65});
}
function spawnBossPhaseBurst(monster){
 const index=(lastState?.monsters||[]).findIndex(m=>m.id===monster.id),p=positionForMonster(monster,Math.max(0,index),lastState),g=new THREE.Group();g.position.set(p.x,.28,p.z);
 const phase=Number(monster.phase)||2,color=phase===3?"#ff9d3d":"#ff526d",material=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.92,side:THREE.DoubleSide,depthWrite:false});
 const outer=new THREE.Mesh(new THREE.RingGeometry(phase===3?5.7:4.2,phase===3?6.05:4.55,64),material);outer.rotation.x=-Math.PI/2;g.add(outer);
 const inner=new THREE.Mesh(new THREE.RingGeometry(phase===3?3.4:2.7,phase===3?3.62:2.9,56),new THREE.MeshBasicMaterial({color:phase===3?"#fff0a6":"#fbbf24",transparent:true,opacity:.84,side:THREE.DoubleSide}));inner.rotation.x=-Math.PI/2;inner.position.y=.05;g.add(inner);
 const count=phase===3?20:12;
 for(let i=0;i<count;i++){const a=i*Math.PI*2/count,spike=new THREE.Mesh(new THREE.ConeGeometry(phase===3?.27:.22,phase===3?2.1:1.6,5),material);spike.position.set(Math.cos(a)*(phase===3?6.2:4.7),phase===3?1.45:1.1,Math.sin(a)*(phase===3?6.2:4.7));spike.rotation.z=Math.PI;spike.rotation.y=-a;g.add(spike);}
 if(phase===3){for(let i=0;i<8;i++){const ray=new THREE.Mesh(new THREE.BoxGeometry(.16,.08,12.5),new THREE.MeshBasicMaterial({color:"#fff0a6",transparent:true,opacity:.72}));ray.position.y=.12;ray.rotation.y=i*Math.PI/8;g.add(ray);}}
 scene.add(g);combatEffects.push({kind:"telegraph",visual:g,life:phase===3?1.35:1.05,max:phase===3?1.35:1.05});
}
function spawnMonsterTelegraph(monster){
 const index=(lastState?.monsters||[]).findIndex(m=>m.id===monster.id),p=positionForMonster(monster,Math.max(0,index),lastState),g=new THREE.Group();g.position.set(p.x,.22,p.z);
 const boss=!!monster.boss,phase=Number(monster.phase)||1;
 const color=phase===3?"#ff9d3d":phase===2?"#ff3f78":monster.trait==="poison"?"#7de35b":monster.trait==="frost"?"#7dd3fc":monster.trait==="curse"?"#c084fc":"#fb654f";
 const radius=boss?(phase===3?6.35:phase===2?5.75:5.25):2.1;
 const material=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.84,side:THREE.DoubleSide,depthWrite:false});
 const ring=new THREE.Mesh(new THREE.RingGeometry(radius,radius+(boss?.48:.32),boss?72:40),material);ring.rotation.x=-Math.PI/2;g.add(ring);
 const innerRadius=boss?(phase===3?4.1:3.25):1.45;
 const inner=new THREE.Mesh(new THREE.RingGeometry(innerRadius,innerRadius+(boss?.24:.13),boss?64:32),new THREE.MeshBasicMaterial({color:boss?(phase===3?"#fff0a6":"#fbbf24"):color,transparent:true,opacity:.68,side:THREE.DoubleSide}));inner.rotation.x=-Math.PI/2;inner.position.y=.04;g.add(inner);
 const marks=boss?(phase===3?24:phase===2?20:16):8;
 for(let i=0;i<marks;i++){const angle=i*Math.PI*2/marks,reach=radius+(boss?.62:.55),mark=new THREE.Mesh(new THREE.ConeGeometry(boss?.24:.16,boss?(phase===3?1.8:1.25):.8,4),material);mark.position.set(Math.cos(angle)*reach,.12,Math.sin(angle)*reach);mark.rotation.z=Math.PI/2;mark.rotation.y=-angle;g.add(mark);}
 if(boss){
  const spokes=new THREE.Group(),count=phase===3?8:phase===2?6:4;
  for(let i=0;i<count;i++){const blade=new THREE.Mesh(new THREE.BoxGeometry(.22,.08,radius*1.8),new THREE.MeshBasicMaterial({color:phase===3?"#fff0a6":"#ffd166",transparent:true,opacity:phase===3?.78:.62}));blade.position.y=.08;blade.rotation.y=i*Math.PI/count;spokes.add(blade);}
  g.add(spokes);
 }
 scene.add(g);combatEffects.push({kind:"telegraph",visual:g,life:boss?(phase===3?1.45:1.2):.72,max:boss?(phase===3?1.45:1.2):.72});
}
function spawnMonsterStrike(monster,hunter,state){
 const mi=(state.monsters||[]).findIndex(m=>m.id===monster.id),from=positionForMonster(monster,Math.max(0,mi),state),to=positionForHunter(hunter,state);
 const color=monster.trait==="poison"?"#8de35b":monster.trait==="frost"?"#7dd3fc":monster.trait==="curse"?"#c084fc":monster.boss?"#f973b8":"#fb765c";
 const a=new THREE.Vector3(from.x,3.1,from.z),b=new THREE.Vector3(to.x,2.6,to.z),curve=new THREE.QuadraticBezierCurve3(a,new THREE.Vector3((a.x+b.x)/2,5.5,(a.z+b.z)/2),b);
 const beam=new THREE.Mesh(new THREE.TubeGeometry(curve,16,.13,6,false),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9}));
 const impact=new THREE.Mesh(new THREE.SphereGeometry(.48,9,8),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9}));
 impact.position.copy(b);scene.add(beam,impact);
 combatEffects.push({kind:"monsterStrike",beam,impact,life:.32,max:.32});
 const visual=monsterMeshes.get(monster.id);
 if(visual){visual.userData.attackAt=clock.getElapsedTime();const dx=to.x-from.x,dz=to.z-from.z,len=Math.hypot(dx,dz)||1;visual.userData.attackDir={x:dx/len,z:dz/len};}
}
function spawnBossTelegraph(event,state){
 const zone=ZONES[state.zoneId]||ZONES.corruptedForest;
 const x=zone.center[0]+(Number(event.targetX||0)-700)*.16,z=zone.center[1]+(Number(event.targetY||0)-220)*.16;
 const radius=Math.max(4,(event.radius||80)*.16);
 const geometry=event.shape==="cone"?new THREE.CircleGeometry(radius,48,(event.angle||0)-(event.halfAngle||.6),(event.halfAngle||.6)*2):new THREE.RingGeometry(radius*.78,radius,48);
 const visual=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color:event.color||"#fb7185",transparent:true,opacity:.78,side:THREE.DoubleSide,depthWrite:false}));
 visual.rotation.x=-Math.PI/2;visual.position.set(x,.18,z);scene.add(visual);
 const core=new THREE.Mesh(new THREE.CircleGeometry(Math.max(1,radius*.76),40),new THREE.MeshBasicMaterial({color:event.color||"#fb7185",transparent:true,opacity:.12,side:THREE.DoubleSide,depthWrite:false}));
 core.rotation.x=-Math.PI/2;core.position.set(x,.12,z);scene.add(core);
 const group=new THREE.Group();group.add(visual,core);const life=Math.max(.8,Math.min(8,((event.resolveAtTick||state.tick+3)-state.tick)*.5));combatEffects.push({kind:"telegraph",visual:group,life,max:life});
}
function spawnCombatImpact(start,end,color,heavy=false){
 const from=new THREE.Vector3(start.x,5.2,start.z),to=new THREE.Vector3(end.x,heavy?5.8:3.8,end.z);
 const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([from,to]),new THREE.LineBasicMaterial({color,transparent:true,opacity:.95}));scene.add(line);
 const ring=new THREE.Mesh(new THREE.RingGeometry(.7,1.2,20),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9,side:THREE.DoubleSide}));ring.position.copy(to);ring.rotation.x=-Math.PI/2;scene.add(ring);
 const sparks=[];for(let i=0;i<(heavy?9:5);i++){const mesh=new THREE.Mesh(new THREE.OctahedronGeometry(.16,0),new THREE.MeshBasicMaterial({color,transparent:true}));mesh.position.copy(to);mesh.position.x+=(Math.random()-.5)*2;mesh.position.z+=(Math.random()-.5)*2;scene.add(mesh);sparks.push({mesh,v:new THREE.Vector3((Math.random()-.5)*12,4+Math.random()*8,(Math.random()-.5)*12)});}
 combatEffects.push({line,ring,sparks,life:heavy?.55:.34,max:heavy?.55:.34});
}
function updateCombatEffects(dt){
 for(let i=combatEffects.length-1;i>=0;i--){const e=combatEffects[i];e.life-=dt;const p=1-e.life/e.max;
  if(e.kind==="monsterStrike"){
   e.beam.material.opacity=Math.max(0,1-p);e.impact.material.opacity=Math.max(0,1-p);e.impact.scale.setScalar(.5+p*2);
   if(e.life<=0){scene.remove(e.beam,e.impact);e.beam.geometry.dispose();e.beam.material.dispose();e.impact.geometry.dispose();e.impact.material.dispose();combatEffects.splice(i,1);}
   continue;
  }
  if(e.kind==="skill"||e.kind==="telegraph"||e.kind==="loot"||e.kind==="lootPickup"){
   if(e.kind==="skill"){e.visual.position.lerpVectors(e.from,e.to,Math.min(1,p*1.35));e.visual.scale.setScalar(.55+p*1.45);e.visual.rotation.y+=dt*(e.classId==="wizard"?3.2:1.8);}
   else if(e.kind==="telegraph"){e.visual.scale.setScalar(.94+Math.sin(p*Math.PI*8)*.08+p*.16);e.visual.rotation.y+=dt*.12;}
   else if(e.kind==="lootPickup"){const eased=p*p*(3-2*p);e.visual.position.lerpVectors(e.from,e.to,eased);e.visual.position.y+=Math.sin(p*Math.PI)*2.1;e.visual.rotation.y+=dt*2.8;e.visual.scale.setScalar(1-p*.55);}
   else{e.visual.position.y=.7+Math.sin(p*Math.PI)*1.45;e.visual.rotation.y+=dt*(e.rare?1.8:.9);e.visual.scale.setScalar(e.rare?1+.12*Math.sin(p*Math.PI*5):1);}
   e.visual.traverse(o=>{if(o.material?.transparent)o.material.opacity=Math.max(0,(e.kind==="telegraph"?.82:e.kind==="loot"||e.kind==="lootPickup"?.96:.88)*(e.kind==="telegraph"?Math.min(1,(1-p)*5):1-p));});
   if(e.life<=0){scene.remove(e.visual);e.visual.traverse(o=>{o.geometry?.dispose();if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material?.dispose();});combatEffects.splice(i,1);}
   continue;
  }
  e.line.material.opacity=Math.max(0,1-p);e.ring.scale.setScalar(1+p*4);e.ring.material.opacity=Math.max(0,1-p);for(const q of e.sparks){q.mesh.position.addScaledVector(q.v,dt);q.v.y-=18*dt;q.mesh.material.opacity=Math.max(0,1-p);}if(e.life<=0){scene.remove(e.line,e.ring);e.line.geometry.dispose();e.line.material.dispose();e.ring.geometry.dispose();e.ring.material.dispose();for(const q of e.sparks){scene.remove(q.mesh);q.mesh.geometry.dispose();q.mesh.material.dispose();}combatEffects.splice(i,1);}
 }
}
function safeText(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function getHudNode(id,kind,boss){
 let node=hudNodes.get(id);
 if(!node){
  node=document.createElement("div");node.className="unit-hud "+kind+(boss?" boss":"");
  const name=document.createElement("div");name.className="unit-name";node.appendChild(name);
  const bar=document.createElement("div");bar.className="unit-hp";const fill=document.createElement("i");bar.appendChild(fill);node.appendChild(bar);
  const level=document.createElement("small");level.className="unit-level";node.appendChild(level);
  hudLayer?.appendChild(node);hudNodes.set(id,node);
 }
 return node;
}
function spawnDamageText(id,position,amount,kind){
 if(!hudLayer||!(amount>0))return;
 const el=document.createElement("div");el.className="damage-float "+kind;el.textContent="-"+Math.round(amount).toLocaleString("zh-TW");
 const p=new THREE.Vector3(position.x,position.y,position.z).project(camera);
 if(p.z<-1||p.z>1)return;
 el.style.left=((p.x*.5+.5)*lastSize.w)+"px";el.style.top=((-p.y*.5+.5)*lastSize.h)+"px";
 hudLayer.appendChild(el);window.setTimeout(()=>el.remove(),1050);
}
function syncUnitHud(state){
 if(!hudLayer||!camera)return;
 const keep=new Set();
 const units=[
  ...(state.hunters||[]).filter(h=>h.hp>0).map(h=>({item:h,id:"hunter:"+h.id,kind:"hunter",position:positionForHunter(h,state),label:h.name||"獵人",max:h.maxHp||h.hp||1})),
  ...(state.monsters||[]).filter(m=>m.alive!==false&&m.hp>0).map((m,i)=>({item:m,id:"monster:"+m.id,kind:m.boss?"boss":"monster",position:positionForMonster(m,i,state),label:m.type||"魔物",max:m.maxHp||m.hp||1}))
 ];
 for(const u of units){
  keep.add(u.id);const {item,id,kind,position,label,max}=u;
  const node=getHudNode(id,kind,kind==="boss"),ratio=Math.max(0,Math.min(1,(Number(item.hp)||0)/max));
  node.querySelector(".unit-name").textContent=label;
  node.querySelector(".unit-hp i").style.width=(ratio*100)+"%";
  node.querySelector(".unit-hp i").style.background=kind==="hunter"?"linear-gradient(90deg,#16a36b,#7ee0a4)":kind==="boss"?"linear-gradient(90deg,#9333ea,#f0abfc)":"linear-gradient(90deg,#b42332,#fb7185)";
  const actionLabels={idle:"待命",hunt:"移動中",attack:"戰鬥",heal:"治療",eat:"用餐",sleep:"休息",relax:"放鬆",trade:"出售",store:"存放",down:"倒地"};
  const classLabels={berserker:"狂戰士",ranger:"遊俠",paladin:"聖騎士",wizard:"法師",darkknight:"暗黑騎士"};
  node.querySelector(".unit-level").textContent=kind==="hunter"?"Lv."+Math.max(1,item.level||1)+" · "+(classLabels[item.classId]||"獵人")+" · "+(actionLabels[item.action]||"行動中"):(item.boss?"首領 · P"+(item.phase||1)+(item.phase>=3?" 終焉狂暴":item.phase===2?" 狂暴":"") :item.summoned?"首領召喚 · "+(item.summonPhase||1)+"階":" "+(item.elite?"精英魔物":"魔物"));
  const world=new THREE.Vector3(position.x,kind==="hunter"?5.5:item.boss?9:5,position.z).project(camera);
  const visible=world.z>=-1&&world.z<=1&&world.x>=-1.15&&world.x<=1.15&&world.y>=-1.15&&world.y<=1.15;
  node.style.display=visible?"flex":"none";
  if(visible){node.style.left=((world.x*.5+.5)*lastSize.w)+"px";node.style.top=((-world.y*.5+.5)*lastSize.h)+"px";}
  const hpKey=id,old=previousHp.get(hpKey);
  if(old!==undefined&&item.hp<old){
   spawnDamageText(hpKey,{x:position.x,y:kind==="hunter"?6:kind==="boss"?10:6,z:position.z},old-item.hp,kind);
   if(kind!=="hunter"){const attacker=(state.hunters||[]).find(h=>h.target===item.id&&h.action==="attack");const from=attacker?positionForHunter(attacker):{x:position.x-4,z:position.z+3};const color=CLASS_STYLE[attacker?.classId]?.glow||"#fde047";spawnCombatImpact(from,position,color,!!item.boss||!!item.elite);}
   else{
    const monster=(state.monsters||[]).find(m=>m.id===item.target&&m.alive!==false);
    if(monster)spawnMonsterStrike(monster,item,state);
    spawnCombatImpact({x:position.x-3,z:position.z+2},position,"#fb7185",false);
   }
  }
  previousHp.set(hpKey,item.hp);
 }
 for(const [id,node] of hudNodes)if(!keep.has(id)){node.remove();hudNodes.delete(id);previousHp.delete(id);}
}
function syncState(state){
 lastState=state;
 const latestSkill=(state.combatEvents||[]).at(-1);
 if(latestSkill?.eventId&&latestSkill.eventId!==lastMonsterSkillEventId){
  lastMonsterSkillEventId=latestSkill.eventId;
  if(latestSkill.eventType==="summon"){spawnSummonPortal(latestSkill,state);}
  if(latestSkill.eventType==="boss-telegraph"){spawnBossTelegraph(latestSkill,state);}
  if(latestSkill.eventType==="boss-impact"){
   const zone=ZONES[state.zoneId]||ZONES.corruptedForest;
   const point={x:zone.center[0]+(Number(latestSkill.targetX||0)-700)*.16,z:zone.center[1]+(Number(latestSkill.targetY||0)-220)*.16};
   spawnCombatImpact(point,point,latestSkill.color||"#fb7185",true);
  }
  const monster=(state.monsters||[]).find(m=>m.id===latestSkill.monsterId);
  const target=(state.hunters||[]).find(h=>h.id===latestSkill.anchorHunterId);
  if(monster&&target){
   const mi=state.monsters.findIndex(m=>m.id===monster.id);
   const from=positionForMonster(monster,Math.max(0,mi),state),to=positionForHunter(target,state);
   spawnCombatImpact(from,to,latestSkill.color||"#fb7185",latestSkill.kind==="area");
  }
 }
 const raid=state.expedition;
 if(raid?.eventId&&raid.eventId!==previousExpeditionEventId){
  previousExpeditionEventId=raid.eventId;
  const party=(raid.partyIds||[]).map(id=>state.hunters.find(h=>h.id===id)).filter(Boolean);
  const target=party.find(h=>h.hp>0)||party[0];
  const color=raid.eventType==="boss-special"?"#ff4f73":raid.eventType==="heal"?"#78f0b1":raid.eventType==="phase"?"#d8a4ff":"#ffc36b";
  const origin={x:raid.eventType==="boss-special"?0:24,y:0,z:raid.eventType==="boss-special"?0:18};
  const impact=target?{x:(target.x-440)*.12,y:0,z:(target.y-300)*.12}:{x:0,y:0,z:0};
  spawnCombatImpact(origin,impact,color,raid.eventType==="boss-special"||raid.eventType==="phase");
 }else if(!raid){previousExpeditionEventId=null;}

 if(lastZoneId===null){
  lastZoneId=state.zoneId;
  // First load opens on the currently selected hunting biome, where the live party
  // and monsters actually are, instead of rendering an empty village-only view.
  const center=ZONES[state.zoneId]?.center||[0,0],offset=new THREE.Vector3(center[0],0,center[1]);
  if(controls){camera.position.add(offset);controls.target.add(offset);}
 }else if(lastZoneId!==state.zoneId&&controls){
  const old=ZONES[lastZoneId]?.center||[0,0],next=ZONES[state.zoneId]?.center||[0,0];
  const delta=new THREE.Vector3(next[0]-old[0],0,next[1]-old[1]);camera.position.add(delta);controls.target.add(delta);lastZoneId=state.zoneId;
 }
 const placements=state.worldGrid?.placements||{};
 for(const [id,b] of Object.entries(placements)){
  const level=state.buildings?.[id]?.level||1;let g=buildingMeshes.get(id);
  if(!g||g.userData.level!==level||g.userData.footprintW!==(b.width||2)||g.userData.footprintD!==(b.height||2)){if(g){scene.remove(g);g.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material.dispose();}});}g=makeBuilding(id,b,level);buildingMeshes.set(id,g);scene.add(g);}
  const x=(b.x-12)*7.4,z=(b.y-7)*7.4;g.position.set(x,0,z);g.rotation.y=(b.x+b.y)%2?.08:0;
 }
 for(const [id,g] of buildingMeshes)if(!placements[id]&&!["fountain"].includes(id)){scene.remove(g);buildingMeshes.delete(id);}
 for(let i=0;i<(state.monsters||[]).length;i++){
  const monster=state.monsters[i],oldHp=previousMonsterHealth.get(monster.id);
  if(oldHp>0&&monster.hp<=0){spawnLootBurst(monster,i,state);spawnLootPickupFlow(monster,i,state);}
  previousMonsterHealth.set(monster.id,monster.hp);
 }
 syncGroup(hunterMeshes,state.hunters||[],makeHunter,h=>h.id,h=>positionForHunter(h,state),"hunter");
 syncGroup(monsterMeshes,state.monsters||[],(m,i)=>makeMonster(m,i),m=>m.id,(m,i)=>positionForMonster(m,i,state),"monster");
 syncUnitHud(state);
}

function updateVillageActors(t,state=lastState){
 for(const actor of villageActors){
  const u=actor.userData,phase=t*u.speed+u.phase;
  // Only visit facilities that exist in the current saved game. Residents return home
  // when their role has no active destination, and each stop has a visible work/rest beat.
  const stops=(u.route||[]).filter(id=>(state?.buildings?.[id]?.level||0)>0&&buildingMeshes.has(id));
  const route=[null,...stops,null];
  const pointFor=id=>{
   const building=buildingMeshes.get(id);
   if(!building)return {x:u.homeX,z:u.homeZ};
   const depth=building.userData.footprintD||2;
   return {x:building.position.x,z:building.position.z+depth*3.8/2+3.6};
  };
  const cycle=t/22+u.phase*.19,slot=Math.floor(cycle)%route.length,progress=cycle-Math.floor(cycle);
  const from=pointFor(route[slot]),to=pointFor(route[(slot+1)%route.length]);
  const travel=progress<.68,walkProgress=Math.min(1,progress/.68);
  const routeBlend=travel?walkProgress*walkProgress*(3-2*walkProgress):1;
  actor.position.x=from.x+(to.x-from.x)*routeBlend+Math.sin(phase*.8)*.22;
  actor.position.z=from.z+(to.z-from.z)*routeBlend+Math.cos(phase*.65)*.22;
  const dx=to.x-from.x,dz=to.z-from.z;
  if(travel&&Math.hypot(dx,dz)>.1)actor.rotation.y=Math.atan2(dx,dz);
  else if(!travel&&route[slot])actor.rotation.y=Math.PI;
  else actor.rotation.y=Math.sin(phase*.55)*.18;
  const working=!travel&&!!route[slot],walking=travel?Math.sin(walkProgress*Math.PI*6+phase)*.92:Math.sin(phase*2.2)*.1;
  u.legs.forEach((leg,i)=>leg.rotation.x=walking*(i===0?1:-1)*.34);
  u.arms.forEach((arm,i)=>{
   const idle=Math.sin(phase*1.4+i)*.08;
   const work=working?(u.role==="smith"&&i===0?-.9+Math.max(0,Math.sin(phase*4))*.85:u.role==="merchant"?-.42+Math.sin(phase*2.8+i)*.2:u.role==="guard"?.12+Math.sin(phase*1.2)*.06:-.28+Math.sin(phase*2.1+i)*.16):idle;
   arm.rotation.x=travel?walking*(i===0?-1:1)*.48:work;
   arm.rotation.z=working&&u.role==="merchant"?(i===0?-.18:.18):0;
  });
  if(u.tool)u.tool.rotation.z=-.35+Math.max(0,Math.sin(phase*4))*.55;
  actor.position.y=travel?Math.abs(Math.sin(walkProgress*Math.PI*6+phase))*.11:working&&u.role==="villager"?Math.abs(Math.sin(phase*2.4))*.055:Math.sin(phase*1.6)*.018;
 }
}
function animate(){
 if(raf)return;const frame=()=>{raf=requestAnimationFrame(frame);if(!renderer)return;resize();renderDelta=Math.min(clock.getDelta()||1/60,.05);if(lastState){syncState(lastState);const t=clock.elapsedTime;updateCombatEffects(renderDelta);
 const daylight=(Math.sin(t*.035-Math.PI/2)+1)*.5;
 if(sunLight)sunLight.intensity=1.05+daylight*1.4;
 if(hemiLight)hemiLight.intensity=.68+daylight*.52;
 updateVillageActors(t,lastState);
 renderer.toneMappingExposure=.92+daylight*.24;
 for(const field of biomeAtmospheres){const attr=field.particles.geometry.attributes.position,array=attr.array;for(let i=0;i<field.count;i++){const k=i*3;array[k]+=field.velocities[k];array[k+1]+=field.velocities[k+1];array[k+2]+=field.velocities[k+2];if(array[k+1]>37){array[k+1]=1;array[k]=Math.sin(i*12.989)*62;array[k+2]=Math.cos(i*9.173)*62;}if(array[k+1]<1){array[k+1]=36;array[k]=Math.sin(i*7.31)*62;array[k+2]=Math.cos(i*5.17)*62;}}attr.needsUpdate=true;}
 for(const g of hunterMeshes.values()){const u=g.userData;u.aura.rotation.z=t*.35;if(u.legendRing)u.legendRing.rotation.z=-t*.48;if(u.pet){u.pet.position.y=2.15+Math.sin(t*2.4)*.28;u.pet.rotation.y=t*1.4;}if(u.activityBadge?.visible){u.activityBadge.position.y=6.25+Math.sin(t*2.8)*.16;u.activityBadge.rotation.y=t*.42;}}
 for(const g of monsterMeshes.values()){g.rotation.y+=Math.sin(t*.6+g.userData.phase)*.0008;if(g.userData.packAura){g.userData.packAura.rotation.z=t*.34;g.userData.packAura.scale.setScalar(1+.06*Math.sin(t*2.4));}if(g.userData.bossCore){g.userData.bossCore.rotation.y=t*1.8;g.userData.bossCore.scale.setScalar(1+Math.sin(t*3.2)*.13);}}
 for(const [id,g] of Object.entries(zoneGroups)){g.rotation.y=Math.sin(t*.08+Object.keys(ZONES).indexOf(id))*.004;}}controls?.update();renderer.render(scene,camera);};frame();
}
export function renderWorld(container,state){
 if(!container)return;
 if(!renderer)setup(container);else if(mount!==container){mount=container;if(renderer.domElement.parentElement!==container)container.appendChild(renderer.domElement);lastSize={w:0,h:0};}
 syncState(state);resize();
}
export function get3DVisualProfile(){return {engine:"Three.js WebGL",projection:"perspective 3D",camera:"orbit + zoom + pan",zones:Object.keys(ZONES),classes:Object.keys(CLASS_STYLE),materials:"PBR with shadows and fog"};}
