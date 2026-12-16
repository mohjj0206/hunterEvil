import test from "node:test";
import assert from "node:assert/strict";
import { createWorldGrid, canPlaceBuilding, placeBuilding, isWalkable, findPath, findBuildingApproach, DEFAULT_BUILDING_TILES } from "../src/world-grid.js";

test("default village placements fit within the map without overlapping",()=>{
  const grid=createWorldGrid();
  for(const [id,pos] of Object.entries(DEFAULT_BUILDING_TILES)){
    const result=canPlaceBuilding(grid,id,pos);
    assert.equal(result.ok,true,`${id}: ${result.reason}`);
  }
  const occupied=new Set();
  for(const [id,pos] of Object.entries(grid.placements))for(let y=pos[1];y<pos[1]+2;y++)for(let x=pos[0];x<pos[0]+2;x++){
    const k=`${x},${y}`;assert.equal(occupied.has(k),false,`overlap at ${k}`);occupied.add(k);
  }
});

test("building placement rejects river, map edge and occupied tiles",()=>{
  const grid=createWorldGrid();
  assert.equal(canPlaceBuilding(grid,"new",[22,4]).ok,false);
  assert.equal(canPlaceBuilding(grid,"new",[24,14]).ok,false);
  assert.equal(canPlaceBuilding(grid,"new",[5,5]).ok,false);
  assert.equal(placeBuilding(grid,"new",[1,1]).ok,true);
  assert.deepEqual(grid.placements.new,[1,1]);
});

test("pathfinding returns a walkable route and avoids building footprints",()=>{
  const grid=createWorldGrid();
  const path=findPath(grid,[0,0],[10,0]);
  assert.ok(path);
  assert.deepEqual(path[0],[0,0]);
  assert.deepEqual(path.at(-1),[10,0]);
  assert.ok(path.every(([x,y])=>isWalkable(grid,x,y)|| (x===0&&y===0)));
  assert.equal(findPath(grid,[0,0],[5,5]),null);
});

test("hunter can find a reachable adjacent tile beside a service building",()=>{
  const grid=createWorldGrid();
  const approach=findBuildingApproach(grid,"restaurant",[0,0]);
  assert.ok(approach);
  assert.ok(approach.path.length>1);
  assert.equal(isWalkable(grid,...approach.tile),true);
  assert.equal(findBuildingApproach(grid,"missing",[0,0]),null);
});

test("moving a building updates occupancy and keeps the old footprint clear",()=>{
  const grid=createWorldGrid();
  const before=grid.placements.library;
  const moved=placeBuilding(grid,"library",[0,12]);
  assert.equal(moved.ok,true);
  assert.notDeepEqual(grid.placements.library,before);
  assert.equal(isWalkable(grid,before[0],before[1]),true);
  assert.equal(isWalkable(grid,0,12),false);
});
