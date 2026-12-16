export const WORLD_WIDTH = 25;
export const WORLD_HEIGHT = 15;
export const BUILDING_FOOTPRINT = { width: 2, height: 2 };
export const DEFAULT_BUILDING_TILES = {
  hall:[5,5], exchange:[8,5], bounty:[11,5], restaurant:[5,2], tavern:[2,3],
  inn:[8,2], infirmary:[11,2], training:[3,9], academy:[6,10], forge:[9,9],
  weaponShop:[12,9], armorShop:[15,9], accessoryShop:[18,9], potionShop:[21,9],
  refinery:[15,5], processing:[18,5], alchemist:[21,5], bank:[3,12],
  courage:[7,12], fountain:[11,12], library:[16,12]
};
const key=(x,y)=>`${x},${y}`;
const inside=(x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x<WORLD_WIDTH&&y<WORLD_HEIGHT;
const neighbors=([x,y])=>[[x+1,y],[x-1,y],[x,y+1],[x,y-1]];
export function createWorldGrid(placements=DEFAULT_BUILDING_TILES){
  return {width:WORLD_WIDTH,height:WORLD_HEIGHT,placements:Object.fromEntries(Object.entries(placements).map(([id,p])=>[id,[...p]])),blocked:[]};
}
export function getBuildingCells(id, origin){
  const [x,y]=origin, cells=[];
  for(let dy=0;dy<BUILDING_FOOTPRINT.height;dy++)for(let dx=0;dx<BUILDING_FOOTPRINT.width;dx++)cells.push([x+dx-1,y+dy-1]);
  return cells;
}
export function canPlaceBuilding(grid,id,origin){
  if(!grid||!Array.isArray(origin)||origin.length!==2)return {ok:false,reason:"座標格式錯誤。"};
  const cells=getBuildingCells(id,origin);
  if(!cells.every(([x,y])=>inside(x,y)))return {ok:false,reason:"建築超出村莊邊界。"};
  if(cells.some(([x,y])=>x>=22&&y>=2&&y<=12))return {ok:false,reason:"此地形為河流，無法建造。"};
  const occupied=new Set();
  for(const [otherId,pos] of Object.entries(grid.placements||{})){
    if(otherId===id)continue;
    for(const [x,y] of getBuildingCells(otherId,pos))occupied.add(key(x,y));
  }
  if(cells.some(([x,y])=>occupied.has(key(x,y))))return {ok:false,reason:"建築占地重疊，請選擇其他地磚。"};
  return {ok:true,cells};
}
export function placeBuilding(grid,id,origin){
  const result=canPlaceBuilding(grid,id,origin);
  if(!result.ok)return result;
  grid.placements[id]=[...origin];
  return {ok:true,position:[...origin],cells:result.cells};
}
export function isWalkable(grid,x,y){
  if(!inside(x,y)|| (x>=22&&y>=2&&y<=12))return false;
  for(const [id,pos] of Object.entries(grid.placements||{})){
    if(getBuildingCells(id,pos).some(([cx,cy])=>cx===x&&cy===y))return false;
  }
  return !(grid.blocked||[]).some(([bx,by])=>bx===x&&by===y);
}
export function findPath(grid,start,goal){
  if(!Array.isArray(start)||!Array.isArray(goal)||!inside(...start)||!inside(...goal))return null;
  if(!isWalkable(grid,...goal))return null;
  const startKey=key(...start),goalKey=key(...goal),queue=[[...start]],cameFrom=new Map([[startKey,null]]);
  while(queue.length){
    const current=queue.shift(),currentKey=key(...current);
    if(currentKey===goalKey)break;
    for(const next of neighbors(current)){
      const nextKey=key(...next);
      if(!cameFrom.has(nextKey)&&(nextKey===startKey||isWalkable(grid,...next))){
        cameFrom.set(nextKey,current);queue.push(next);
      }
    }
  }
  if(!cameFrom.has(goalKey))return null;
  const path=[];let cursor=goal;
  while(cursor){path.push(cursor);cursor=cameFrom.get(key(...cursor));}
  return path.reverse();
}
export function findBuildingApproach(grid,id,from){
  const origin=grid.placements?.[id];
  if(!origin)return null;
  const candidates=[];
  for(const [x,y] of getBuildingCells(id,origin))for(const [nx,ny] of neighbors([x,y]))if(isWalkable(grid,nx,ny))candidates.push([nx,ny]);
  const unique=[...new Map(candidates.map(p=>[key(...p),p])).values()];
  return unique.map(tile=>({tile,path:findPath(grid,from,tile)})).filter(item=>item.path).sort((a,b)=>a.path.length-b.path.length)[0]||null;
}
