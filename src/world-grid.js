export const GRID_WIDTH=25,GRID_HEIGHT=15;
const key=(x,y)=>`${x},${y}`;
export function createWorldGrid(){return {width:GRID_WIDTH,height:GRID_HEIGHT,blocked:[],placements:{hall:{x:5,y:5},restaurant:{x:9,y:4},infirmary:{x:9,y:8},inn:{x:5,y:9}}};}
export function canPlaceBuilding(grid,x,y,w=2,h=2,ignoreId=null){if(x<0||y<0||x+w>grid.width||y+h>grid.height)return false;for(const [id,p] of Object.entries(grid.placements||{})){if(id===ignoreId)continue;const pw=p.width||2,ph=p.height||2;if(x<p.x+pw&&x+w>p.x&&y<p.y+ph&&y+h>p.y)return false;}return true;}
export function placeBuilding(grid,id,x,y){if(!canPlaceBuilding(grid,x,y,2,2,id))return {ok:false,reason:"此位置無法建造，請避開其他建築與地圖邊界。"};grid.placements[id]={x,y,width:2,height:2};return {ok:true};}
export function findBuildingApproach(grid,id,start=[0,0]){const p=grid.placements?.[id];if(!p)return null;const goals=[];for(let x=p.x-1;x<=p.x+2;x++){goals.push([x,p.y-1],[x,p.y+2]);}for(let y=p.y;y<p.y+2;y++)goals.push([p.x-1,y],[p.x+2,y]);const goal=goals.find(([x,y])=>x>=0&&y>=0&&x<grid.width&&y<grid.height);if(!goal)return null;const path=[[...start],goal];return {path};}
