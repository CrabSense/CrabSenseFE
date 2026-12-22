import { pitOpening } from "./deck.js";
import * as T from "three";
import { group, plate, batch, box, basic } from "./geometry.js";
import { rasPlan, angle } from "./plan.js";
import { buildStation } from "./tanks.js";
import { waterRuns } from "./routes.js";
import { drawRun, rackManifold } from "./pipes.js";

import { fitRack } from "./rack.js";
import { fitLine } from "./lines.js";
import { initialState, tick } from "./original/simulation.mjs";

function waterState(nodes,routes,columns) {
  const s=initialState(columns);
  const has=(type,device)=>nodes.some(n=>n.type===type && n.equipment.some(e=>e.type===device));
  s.rail=false;
  const loop=["SOURCE_TANK","CULTURE","FILTER","BIOFILTER","SKIMMER","SETTLING_TANK","CORAL_TANK"];
  s.loop=loop.every((type,i)=>routes.some(({start,end})=>
    start.node.type===type && end.node.type===loop[(i+1)%loop.length]));
  s.connected=routes.some(r=>r.end.node.type==="FILTER");
  s.pump=has("SOURCE_TANK","PUMP");
  s.liftPump=has("SETTLING_TANK","PUMP");
  s.skimmer=has("SKIMMER","SKIMMER_PUMP");
  s.skimmerValve=has("SKIMMER","VALVE");
  s.valveTravel=Number(s.skimmerValve);
  s.skimmerFlow=Number(s.skimmer && s.skimmerValve);
  s.foam=Number(s.skimmer);
  s.air=has("BIOFILTER","AIR_PUMP");
  s.airLift=Number(s.air);
  s.scheduled=s.sensor=has("FILTER","DRUM_MOTOR") && has("FILTER","WASH_PUMP");
  return s;
}

function label(parent,p,index) {
  if(p.node.type==="FILTER") {
    parent=group(parent);
    parent.rotation.y=Math.PI;
  }
  const text=String(index+1).padStart(2,"0")+"  "+p.node.name;
  const name=text.length>29?text.slice(0,28)+"…":text;
  const width=Math.min(p.width-28,Math.max(330,name.length*29));
  const y=p.frame?553:p.node.type==="WASTE_PIT"?48:53;
  const card=plate(parent,name,0,y,p.depth/2+8,width,76,"#133d52");
  card.rotation.x=-.42;
}

function highlight(parent,p) {
  const outline=group(parent,0,5/p.scale,0);
  const ink=basic(0x00ac92);
  for(const s of [-1,1]){
    box(outline,ink,s*(p.width/2+22),0,0,17,6,p.depth+60);
    box(outline,ink,0,0,s*(p.depth/2+22),p.width+60,6,17);
  }
  outline.visible=false;
  return outline;
}

function stationBounds(p,unit) {
  const height=Math.max(p.height,175)*p.scale*unit;
  const size=new T.Vector3(p.width*p.scale*unit,height,p.depth*p.scale*unit);
  if(p.rotated) [size.x,size.z]=[size.z,size.x];
  return new T.Box3().setFromCenterAndSize(new T.Vector3(p.x*unit,height/2,p.z*unit),size);
}

// Dynamic models are attached beneath a single removable node. Updates to a
// diagram must never recreate the camera, the crabs, or an active rail scan.
export function buildRas(parent,diagram,layout,unit) {
  const room={width:layout.deck.width/unit,depth:layout.deck.depth/unit};
  const {stations,routes,rackRuns}=rasPlan(diagram,layout.racks,room);
  const openings=stations.filter(p=>p.node.type==='WASTE_PIT').map(pitOpening);
  const root=group(parent);
  root.name="RAS";
  root.scale.setScalar(unit);
  const state=waterState(diagram.nodes,routes,rackRuns.length?Math.max(...rackRuns.map(p=>p.frame.columns)):undefined);
  const updates=[], connections=[];
  const animate=fn=>updates.push(fn);
  const simulate=fn=>animate(()=>fn(state));
  for(const p of stations) {
    const model=group(root,p.x,0,p.z);
    model.userData.componentId=p.node.id;
    model.name=p.node.name;
    model.rotation.y=angle(p)*Math.PI/180;
    model.scale.setScalar(p.scale);
    if(p.frame) p.model=model;
    else buildStation(model,p,simulate,routes);
    p.outline=highlight(model,p);
    label(model,p,diagram.nodes.indexOf(p.node));
    p.bounds=stationBounds(p,unit);
  }
  for(const p of rackRuns) {
    const model=p.model??group(root,p.x,0,p.z);
    model.rotation.y=angle(p)*Math.PI/180;
    if(!fitRack(model,p,routes,layout,simulate)) {
      for(const place of stations.filter(q=>q.frame && (q===p || p.sections?.some(s=>s.row===q.row)))) {
        rackManifold(place.model,place,diagram,layout.racks.boxes);
      }
    }
  }
  routes.forEach((route,i)=>{
    const g=group(root);
    const {flow}=route;
    g.name=route.start.node.name+" → "+route.end.node.name;
    g.userData.flowId=flow.id;
    const bounds=new T.Box3();
    let pipe;
    if(route.native) pipe=fitLine(g,route,simulate,openings);
    else if(!route.part || route.external) for(const run of waterRuns(route,stations,room,i)) {
      drawRun(g,run,animate);
      for(const point of run.points) bounds.expandByPoint(new T.Vector3(...point).multiplyScalar(unit));
    }
    connections.push({g:pipe??g,flow,bounds,part:route.part});
  });
  batch(root);
  let last;
  function update(time) {
    if(last!==undefined) tick(state,Math.min(.2,time-last));
    last=time;
    for(const fn of updates) fn(time);
  }
  update(0);

  // Include every placed rack even if the RAS diagram has no culture node.
  // This view does not select a station or change pipe visibility.
  function overview() {
    const bounds = new T.Box3();
    for (const p of stations) bounds.union(p.bounds);
    for (const { bounds: path } of connections) bounds.union(path);
    for (const p of layout.racks.places) {
      bounds.union(stationBounds({ ...p, scale: 1, width: p.frame.length,
        depth: p.frame.depth, height: p.frame.height }, unit));
    }
    const direction = new T.Vector3(.28, .92, 1);
    const first = layout.racks.places[0];
    if (first) direction.applyAxisAngle(new T.Vector3(0,1,0), angle(first) * Math.PI/180);
    return { bounds, direction };
  }

  function focus(selection) {
    const flow=diagram.flows.find(f=>f.id===selection?.flowId);
    const nodeId=selection?.nodeId;
    const bounds=new T.Box3();
    for(const {g,flow:f,bounds:b,part} of connections) {
      g.visible=!flow || flow===f;
      if(part) part.visible=g.visible;
      if(flow===f) bounds.union(b);
    }
    const selected=stations.find(p=>p.node.id===nodeId);
    for(const p of stations) {
      const id=p.node.id;
      if(p.stand) p.stand.visible=id!==nodeId && (!flow || (flow.from!==id && flow.to!==id));
      p.outline.visible=flow ? id===flow.from || id===flow.to : id===nodeId;
      if(p.outline.visible || (!selected && !flow)) bounds.union(p.bounds);
    }
    if(bounds.isEmpty()) for(const p of stations) bounds.union(p.bounds);
    const target=selected ?? (flow?null:stations.find(p=>p.frame)??stations.find(p=>!p.frame));
    const direction=flow?new T.Vector3(.02,1,.18):new T.Vector3(
      selected?.frame ? .12 : .45, selected ? .95 : 1.32, 1);
    if(target) direction.applyAxisAngle(new T.Vector3(0,1,0),(angle(target)+(target.node.type==='FILTER'?180:0))*Math.PI/180);
    return {bounds,direction};
  }
  return {root, openings, focus, overview, scaled:stations.some(p=>p.scale<1), update:updates.length?update:null};
}
