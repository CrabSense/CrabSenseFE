import test from "node:test";
import assert from "node:assert/strict";
import { readDiagram } from "../src/pages/simulation/ras/diagram.js";
import { rasPlan, at } from "../src/pages/simulation/ras/plan.js";
import { waterRuns } from "../src/pages/simulation/ras/routes.js";
import { planRacks } from "../src/pages/simulation/rackPlan.js";
import { applyFloorPlan, activeRacks, preset, serializePlan } from "../src/pages/simulation/floorPlan.js";
import { rackPos, bioTank, mm } from "../src/pages/simulation/ras/original/layout.mjs";

const room={width:6600,depth:4500,height:3000};
const row={farmingAreaId:"a",tierCount:3,columnCount:5,id:"row1"};
const racks={places:[]};
const node=(id,type,equipment=[])=>({id,type,displayLabel:id,nodeCode:"custom-"+id,
  equipment:equipment.map((type,i)=>({id:id+"-"+i,type,name:type,rasComponentId:id}))});
const flow=(fromComponentId,toComponentId)=>({id:fromComponentId+"-"+toComponentId,fromComponentId,toComponentId});
const read=(nodes,flows=[])=>readDiagram({areaId:"a",nodes,flows},"a");

test("only real, same-area nodes, devices and connected flow IDs reach the viewer",()=>{
  const sample={nodes:[node("drum","FILTER",["WASH_PUMP"])],flows:[]};
  const empty={areaId:"a",nodes:[],flows:[],simulationTemplate:sample};
  assert.deepEqual(readDiagram(empty,"a").nodes,[]);
  assert.throws(()=>readDiagram(empty,"b"));
  const first=node("n1","biofilter",["AIR_PUMP","AIR_PUMP"]);
  const second=node("n2","BIOFILTER");
  second.equipment.push(first.equipment[0]);
  const diagram=read([first,second],[flow("n2","n1"),flow("n1","invalid"),flow("n1","n1")]);
  assert.equal(diagram.skipped,2);
  assert.equal(diagram.nodes[0].type,"BIOFILTER");
  assert.equal(diagram.nodes[0].equipment.length,2);
  assert.equal(diagram.nodes[1].equipment.length,0);
  const plan=rasPlan(diagram,racks,room);
  assert.deepEqual(plan.routes.map(r=>[r.start.node.id,r.end.node.id]),[["n2","n1"]]);
  assert.equal(rasPlan(read([first,second]),racks,room).routes.length,0);
});

test("rotating a saved footprint rotates the two Drum ports, Y, waste and biofilter entry together",()=>{
  const diagram=read([node("d","FILTER"),node("b","BIOFILTER",["AIR_PUMP"]),node("w","WASTE_PIT")],
    [flow("d","b"),flow("d","w")]);
  for(const rotated of [false,true]) for(const opposite of [false,true]){
    const ras={x:310,z:185,width:3800,depth:880,rotated,opposite};
    const {stations,routes}=rasPlan(diagram,{...racks,ras},room);
    const runs=waterRuns(routes[0],stations,room);
    const {start:drum,end:bio}=routes[0];
    assert.deepEqual(runs.map(r=>r.diameter),[60,60,90]);
    assert.deepEqual(runs[0].points[0],at(drum,420,57.5,-130));
    assert.deepEqual(runs[1].points[0],at(drum,420,57.5,130));
    assert.deepEqual(runs[0].points.at(-1),runs[2].points[0]);
    assert.deepEqual(runs[1].points.at(-1),runs[2].points[0]);
    assert.deepEqual(runs[2].points.at(-1),at(bio,-455,119,0));
    assert.equal(bio.inlet,90);
    assert.equal(bio.outlet,undefined);
    const [dirty]=waterRuns(routes[1],stations,room);
    assert.equal(dirty.kind,"waste");
    assert.deepEqual(dirty.points[0],at(drum,-420,270,45));
    assert.deepEqual(dirty.points.at(-1),at(routes[1].end,0,32,-94));
    for(const p of stations) {
      assert.ok(p.scale>0 && p.scale<=1);
      for(const side of [-1,1]){
        const [x,,z]=at(p,p.width*side/2,0,p.depth*side/2);
        assert.ok(Math.abs(x-ras.x)<=(rotated?ras.depth:ras.width)/2);
        assert.ok(Math.abs(z-ras.z)<=(rotated?ras.width:ras.depth)/2);
      }
    }
  }
});

test("one culture node serves both opposing racks without cloning devices or boxes",()=>{
  const rows=[row,{...row,id:"row2",columnCount:3,tierCount:2}];
  const automatic=planRacks(rows,"a",room.width,room.depth,room.height);
  const floor=applyFloorPlan(automatic,room,activeRacks(rows,"a"));
  const diagram=read([node("a","SOURCE_TANK",["PUMP"]),node("c","CULTURE",["INLET_VALVE"]),node("d","FILTER")],
    [flow("a","c"),flow("c","d")]);
  const {stations,routes}=rasPlan(diagram,floor,room);
  assert.equal(stations.filter(p=>p.primary).length,1);
  assert.equal(stations.filter(p=>p.frame).length,2);
  assert.equal(routes.length,4);
  for(const route of routes){
    const [run]=waterRuns(route,stations,room);
    const p=route.end.frame?route.end:route.start;
    assert.equal(p.rotated,true);
    if(route.end.frame){
      assert.equal(run.diameter,34);
      assert.deepEqual(run.points.at(-1),at(p,p.width/2+72,p.height-140.5,247-411.07232/2));
    } else {
      assert.deepEqual(run.points[0],at(p,-p.width/2-146,67,-76));
    }
  }
  assert.equal(rasPlan(diagram,racks,room).stations.some(p=>p.frame),false);
});

test("the DC9 outlet is installed only for a recorded valve and link to settling",()=>{
  for(const device of [[],["VALVE"]]){
    const {routes,stations}=rasPlan(read([node("s","SKIMMER",device),node("l","SETTLING_TANK",["PUMP"]),
      node("c","CORAL_TANK")],[flow("s","l"),flow("l","c")]),racks,room);
    const runs=waterRuns(routes[0],stations,room);
    assert.deepEqual(runs.map(r=>r.diameter),device.length?[90,46]:[90]);
    assert.equal(routes[1].start.outlet,undefined);
    assert.equal(routes[1].end.inlet,undefined);
  }
});

test("two horizontal 3 by 3 racks share the original full-size plant and one pair of risers",()=>{
  const room={width:25000,depth:12000,height:5000};
  const rows=["A","B"].map(id=>({...row,id,columnCount:3}));
  const active=activeRacks(rows,"a");
  const saved=serializePlan(preset(room,active,"horizontal"));
  const floor=applyFloorPlan({},room,active,saved);
  const diagram=read([node("src","SOURCE_TANK",["PUMP"]),node("boxes","CULTURE"),node("drum","FILTER"),
    node("bio","BIOFILTER"),node("skim","SKIMMER"),node("settle","SETTLING_TANK",["PUMP"]),
    node("coral","CORAL_TANK"),node("pit","WASTE_PIT")],
    [flow("src","boxes"),flow("boxes","drum"),flow("drum","bio"),flow("bio","skim"),
      flow("skim","settle"),flow("settle","coral"),flow("coral","src"),flow("drum","pit")]);
  const {stations,rackRuns,routes}=rasPlan(diagram,floor,room);
  const item=id=>stations.find(s=>s.node.id===id);
  assert.ok(stations.every(p=>p.scale===1));
  assert.equal(stations.filter(p=>p.frame).length,2);
  assert.equal(rackRuns.length,1);
  const [run]=rackRuns;
  assert.equal(run.frame.columns,6);
  assert.deepEqual(run.sections.map(s=>s.offset),[-699,699]);
  assert.ok(Math.abs(item("drum").x+run.width/2+810)<.01);
  assert.ok(Math.abs(item("src").x-run.width/2-650)<.01);
  assert.ok(Math.abs(item("bio").z-run.z-(bioTank.z-rackPos.z)/mm)<.01);
  assert.equal(routes.length,8);
  const [back]=waterRuns(routes[6],stations,room);
  assert.equal(back.diameter,90);
  assert.equal(back.points.length,2);
  const [from,to]=back.points;
  assert.ok(Math.abs(from[0]-to[0])<.001);
  assert.equal(from[1],to[1]);
  assert.ok(Math.abs(from[0]-item("coral").x)<350 && Math.abs(to[0]-item("src").x)<350);
  assert.deepEqual(routes.slice(2).map(r=>r.native),["drum-clean","bio-link","skimmer-link","riser","return","waste"]);
  // Moving the RAS bank explicitly still overrides the automatic preset.
  const bank=saved.items.find(i=>i.id==="ras");
  bank.x+=1100;
  const moved=rasPlan(diagram,applyFloorPlan({},room,active,saved),room);
  assert.ok(Math.abs(moved.stations.find(s=>s.node.id==="bio").z-(bank.z-room.depth/2))<.01);
});

test("the old assembly straddles the real rack and sparse data leaves the missing stations empty",()=>{
  const nodes=[node("d","FILTER"),node("r","CULTURE"),node("s","SOURCE_TANK"),
    node("b","BIOFILTER"),node("k","SKIMMER"),node("l","SETTLING_TANK",["PUMP"]),
    node("c","CORAL_TANK"),node("w","WASTE_PIT")];
  const flows=[flow("d","b"),flow("b","k"),flow("k","l"),flow("l","c"),flow("c","s"),flow("d","w")];
  const rack=planRacks([row],"a",room.width,room.depth,room.height).places[0];
  for(const rotated of [false,true]) for(const opposite of [false,true]) {
    const layout={places:[{...rack,x:0,z:0,rotated,opposite}]};
    const {stations,routes}=rasPlan(read(nodes,flows),layout,{width:7000,depth:7000});
    const byId=Object.fromEntries(stations.map(p=>[p.node.id,p]));
    const pos=p=>[(rotated?-p.z:p.x)*(opposite?-1:1),(rotated?p.x:p.z)*(opposite?-1:1)];
    assert.ok(pos(byId.d)[0]<-rack.frame.length/2);
    assert.ok(pos(byId.s)[0]>rack.frame.length/2);
    assert.equal(byId.d.opposite,!opposite);
    assert.ok(pos(byId.w)[0]<pos(byId.d)[0]);
    const bank=["b","k","l","c"].map(id=>pos(byId[id]));
    for(let i=1;i<4;i++) {
      assert.ok(bank[i][0]>bank[i-1][0]);
      assert.equal(bank[i][1],bank[0][1]);
    }
    assert.ok(bank[0][1]>1500);
    assert.deepEqual(routes.map(r=>r.native),["drum-clean","bio-link","skimmer-link","riser","return","waste"]);
    const partial=rasPlan(read([nodes[6],nodes[0],nodes[3]]),layout,{width:7000,depth:7000});
    assert.equal(partial.stations.length,3);
    for(const p of partial.stations) assert.deepEqual(pos(p),pos(byId[p.node.id]));
    assert.equal(partial.routes.length,0);
  }
});
