const PALETTE = {
  grass: ["#587348", "#627d50", "#506b43", "#6c8655"],
  grassEdge: "#354b35", soil: "#8a7652", soilLight: "#b29a6a",
  water: "#416f78", waterLight: "#79a6a0", shadow: "rgba(12,18,13,.42)"
};

const BUILDING_POSITIONS = {
  hall:[5,5], exchange:[8,5], bounty:[11,5], restaurant:[5,2], tavern:[2,3],
  inn:[8,2], infirmary:[11,2], training:[3,9], academy:[6,10], forge:[9,9],
  weaponShop:[12,9], armorShop:[15,9], accessoryShop:[18,9], potionShop:[21,9],
  refinery:[15,5], processing:[18,5], alchemist:[21,5], bank:[3,12],
  courage:[7,12], fountain:[11,12], library:[16,12]
};

const BUILDING_STYLE = {
  hall:["#a85d48","#d9bb83"], exchange:["#75684f","#d7bd88"], bounty:["#95603e","#d8bd8c"],
  restaurant:["#a65c45","#d8b77d"], tavern:["#754b3d","#c89c68"], inn:["#666c8c","#c9bb91"],
  infirmary:["#73886c","#d8d1b2"], training:["#76634a","#bca276"], academy:["#5b6384","#d4c49c"],
  forge:["#5e5852","#bc7651"], weaponShop:["#805a47","#d5b17d"], armorShop:["#65717a","#c7b99b"],
  accessoryShop:["#79658c","#d7c69a"], potionShop:["#647d68","#c8d6ad"], refinery:["#6d6254","#c5a77a"],
  processing:["#82694c","#d2b887"], alchemist:["#5e756b","#c6d0a0"], bank:["#8b784e","#ddc98e"],
  courage:["#7d574b","#d7b87e"], fountain:["#668b8c","#c6ddd0"], library:["#5d6481","#d5c9a2"]
};

const LABELS = {
  hall:"主城",exchange:"交易所",bounty:"委託所",restaurant:"餐廳",tavern:"酒館",inn:"旅館",
  infirmary:"治療所",training:"修煉場",academy:"學院",forge:"強化所",weaponShop:"武器店",
  armorShop:"防具店",accessoryShop:"飾品店",potionShop:"藥水店",refinery:"精煉廠",
  processing:"加工坊",alchemist:"煉金工房",bank:"銀行",courage:"勇氣碑",fountain:"生命之泉",library:"圖書館"
};

const CLASS_COLORS = {
  berserker:"#c65a48", ranger:"#78a85a", paladin:"#d5b66b", wizard:"#8b79c8", darkknight:"#8b718f"
};

export function projectIso(gx, gy, lift = 0) {
  return { x: 480 + (gx - 12) * 28 - (gy - 7) * 28, y: 270 + (gx - 12) * 14 + (gy - 7) * 14 - lift };
}

function polygon(ctx, points, fill, stroke) {
  ctx.beginPath(); ctx.moveTo(points[0][0], points[0][1]);
  for (let i=1;i<points.length;i++) ctx.lineTo(points[i][0],points[i][1]);
  ctx.closePath(); ctx.fillStyle=fill; ctx.fill();
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke();}
}
function diamond(ctx,x,y,rx,ry,fill,stroke) {
  polygon(ctx,[[x,y-ry],[x+rx,y],[x,y+ry],[x-rx,y]],fill,stroke);
}
function px(ctx,x,y,w,h,color) {
  ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
}
function label(ctx,value,x,y,color="#f0e5c7",size=9) {
  ctx.font=`bold ${size}px "Courier New", monospace`;ctx.textAlign="center";
  ctx.fillStyle="#171b16";ctx.fillText(value,x+1,y+1);ctx.fillStyle=color;ctx.fillText(value,x,y);
}
function drawTile(ctx,gx,gy,kind,seed) {
  const p=projectIso(gx,gy), variation=(seed*7+gx*11+gy*13)%4;
  const base=kind==="water"?["#315c68","#386975","#416f78","#355f6b"][variation]:PALETTE.grass[variation];
  diamond(ctx,p.x,p.y,14,7,base,kind==="water"?"#527f85":"#40583d");
  if(kind==="water"){
    if((gx+gy)%3===0){px(ctx,p.x-5,p.y-1,7,1,PALETTE.waterLight);px(ctx,p.x+3,p.y+2,4,1,"#8ab5ad");}
  } else if((seed+gx*3+gy)%7===0){
    px(ctx,p.x-3,p.y-1,2,2,"#9aa66a");px(ctx,p.x+3,p.y+1,2,1,"#b2a06c");
  }
}
function drawTree(ctx,x,y,scale=1) {
  px(ctx,x-3*scale,y-1*scale,6*scale,13*scale,"#59422f");
  diamond(ctx,x,y-12*scale,11*scale,7*scale,"#294b35","#1e392b");
  diamond(ctx,x-2*scale,y-18*scale,9*scale,6*scale,"#3d6942");
  diamond(ctx,x+2*scale,y-23*scale,6*scale,4*scale,"#62834b");
  px(ctx,x-5*scale,y-20*scale,3*scale,2*scale,"#76915a");
}
function drawBuilding(ctx,id,level,x,y) {
  const [roof,wall]=BUILDING_STYLE[id]||BUILDING_STYLE.hall;
  const h=level?1:0;
  diamond(ctx,x,y+7,24,12,"#354734","#27392c");
  // Isometric walls: front, right and roof are separate planes.
  polygon(ctx,[[x-17,y-13],[x,y-4],[x,y+23],[x-17,y+13]],"#79664e","#453e34");
  polygon(ctx,[[x,y-4],[x+17,y-13],[x+17,y+13],[x,y+23]],wall,"#51483a");
  polygon(ctx,[[x-20,y-14],[x,y-25],[x+20,y-14],[x,y-3]],roof,"#3e3932");
  polygon(ctx,[[x-20,y-14],[x,y-25],[x,y-17],[x-14,y-8]],"#b37b55");
  polygon(ctx,[[x,y-25],[x+20,y-14],[x+14,y-8],[x,y-17]],roof);
  px(ctx,x-3,y+8,6,13,"#45372d");
  px(ctx,x-13,y+1,5,5,"#8fb6a5");px(ctx,x+7,y+1,5,5,"#8fb6a5");
  if(id==="hall"){px(ctx,x-2,y-32,4,9,"#d8c18a");px(ctx,x-1,y-35,2,3,"#f1d58e");}
  if(id==="fountain"){diamond(ctx,x,y+2,12,6,"#6da3a2","#c3ded0");px(ctx,x-2,y-10,4,8,"#9bd1c1");}
  if(id==="courage"){px(ctx,x-2,y-25,4,20,"#c4a56d");px(ctx,x-9,y-27,18,4,"#d5bd84");}
  label(ctx,LABELS[id]||id,x,y+39,level?"#f1e6c8":"#9e9b86",8);
  label(ctx,level?`Lv.${level}`:"未建",x,y-34,level?"#f4d58a":"#b9a99a",8);
}
function drawHunter(ctx,hunter,selected,frame) {
  const p=projectIso(hunter.x/40,hunter.y/40);
  const x=Math.round(p.x),y=Math.round(p.y),color=CLASS_COLORS[hunter.classId]||"#c8c1a8";
  const bob=(hunter.action==="hunt"||hunter.action==="attack")?Math.sin(frame/4+x)*1.8:0;
  diamond(ctx,x,y+8,8,3,"rgba(0,0,0,.38)");
  px(ctx,x-4,y-9+bob,8,13,color);px(ctx,x-4,y-16+bob,8,7,"#e4bd94");
  px(ctx,x-5,y-18+bob,10,3,"#40362e");
  px(ctx,x-7,y-5+bob,3,8,"#d7c8a4");px(ctx,x+4,y-5+bob,3,8,"#d7c8a4");
  if(hunter.classId==="ranger")px(ctx,x+6,y-8+bob,2,15,"#9a7044");
  if(hunter.classId==="wizard"){px(ctx,x+6,y-12+bob,3,3,"#b9a0e9");px(ctx,x+7,y-9+bob,2,10,"#8d79c4");}
  if(hunter.classId==="darkknight")px(ctx,x-6,y-18+bob,12,3,"#49354d");
  if(selected){diamond(ctx,x,y+5,11,5,"rgba(238,202,111,.16)","#f3d47b");label(ctx,hunter.name,x,y-25+bob,"#ffe7a1",9);}
  if(hunter.hp/hunter.maxHp<.4){px(ctx,x-7,y-23,14,2,"#482725");px(ctx,x-7,y-23,14*hunter.hp/hunter.maxHp,2,"#d65e52");}
}
function drawMonster(ctx,monster,frame) {
  const p=projectIso(monster.x/40,monster.y/40),x=Math.round(p.x),y=Math.round(p.y);
  const slime=monster.type.includes("史萊姆"),bounce=Math.sin(frame/6+x)*2;
  diamond(ctx,x,y+7,13,5,"rgba(0,0,0,.35)");
  if(slime){diamond(ctx,x,y-1+bounce,12,9,"#79a66b","#3f6543");diamond(ctx,x,y-5+bounce,8,6,"#9bc67c");}
  else {px(ctx,x-9,y-9+bounce,18,17,"#745044");px(ctx,x-6,y-15+bounce,12,8,"#966451");px(ctx,x-12,y-10+bounce,5,5,"#604338");}
  px(ctx,x-5,y-3+bounce,3,3,"#f5e7c2");px(ctx,x+3,y-3+bounce,3,3,"#f5e7c2");
  px(ctx,x-4,y-2+bounce,2,2,"#302c27");px(ctx,x+4,y-2+bounce,2,2,"#302c27");
  px(ctx,x-13,y-20,26,3,"#392827");px(ctx,x-13,y-20,26*monster.hp/monster.maxHp,3,"#cf6253");
}
function drawPath(ctx,a,b) {
  const p=projectIso(a[0],a[1]),q=projectIso(b[0],b[1]);
  ctx.strokeStyle="#8b7957";ctx.lineWidth=13;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.stroke();
  ctx.strokeStyle="#b39b6a";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(p.x,p.y-2);ctx.lineTo(q.x,q.y-2);ctx.stroke();
}

export class WorldRenderer {
  constructor(canvas){this.canvas=canvas;this.ctx=canvas.getContext("2d");this.frame=0;this.hitRegions=[];}
  render(state){
    const c=this.ctx;this.frame++;this.hitRegions=[];c.clearRect(0,0,960,540);
    const gradient=c.createLinearGradient(0,0,0,540);gradient.addColorStop(0,"#293f32");gradient.addColorStop(1,"#1d3029");
    c.fillStyle=gradient;c.fillRect(0,0,960,540);
    // Diamond tile field, with a river at the far eastern edge.
    for(let gy=0;gy<15;gy++)for(let gx=0;gx<25;gx++){
      const water=(gx>21&&gy>2&&gy<12)||(gx===22&&gy===2);
      drawTile(c,gx,gy,water?"water":"grass",gx*17+gy*31);
    }
    drawPath(c,[1,6],[21,6]);drawPath(c,[5,2],[5,12]);drawPath(c,[2,10],[20,10]);
    // Forest silhouettes frame the settlement and hunting frontier.
    for(let i=0;i<34;i++){
      const gx=1+(i*7)%22,gy=(i*11)%15;
      if((gx<3||gx>19||gy<2||gy>12)&&!(gx>21&&gy>2&&gy<12)){
        const p=projectIso(gx,gy);drawTree(c,p.x,p.y-8,.7+(i%3)*.13);
      }
    }
    // Sort world objects by their projected depth so lower objects overlap naturally.
    const objects=[];
    for(const [id,[gx,gy]] of Object.entries(state.worldGrid?.placements || BUILDING_POSITIONS)){
      const level=state.buildings[id]?.level||0,p=projectIso(gx,gy);
      objects.push({depth:gx+gy,draw:()=>drawBuilding(c,id,level,p.x,p.y)});
      this.hitRegions.push({type:"building",id,x:p.x-27,y:p.y-42,w:54,h:88});
    }
    for(const monster of state.monsters)if(monster.alive){
      objects.push({depth:monster.x/40+monster.y/40,draw:()=>drawMonster(c,monster,this.frame)});
    }
    for(const hunter of state.hunters){
      const p=projectIso(hunter.x/40,hunter.y/40);
      objects.push({depth:hunter.x/40+hunter.y/40+.15,draw:()=>drawHunter(c,hunter,hunter.id===state.selectedHunterId,this.frame)});
      this.hitRegions.push({type:"hunter",id:hunter.id,x:p.x-12,y:p.y-25,w:24,h:40});
    }
    this.hitRegions.sort((a,b)=>(a.y+a.h)-(b.y+b.h));
    objects.sort((a,b)=>a.depth-b.depth);for(const object of objects)object.draw();
    const gate=projectIso(21,6);px(c,gate.x-3,gate.y-20,6,24,"#806a4c");px(c,gate.x+8,gate.y-20,6,24,"#806a4c");
    label(c,"狩獵區域",gate.x+15,gate.y-31,"#ead7a7",10);
    const camp=projectIso(18,12);px(c,camp.x-9,camp.y-1,18,4,"#725039");px(c,camp.x-2,camp.y-17,4,17,"#f0a85c");px(c,camp.x-7,camp.y-20,14,7,"#e27645");
    label(c,"遠征營火",camp.x,camp.y+19,"#d0bd98",8);
  }
  hitTest(x,y){return [...this.hitRegions].reverse().find(r=>x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h)||null;}
}
