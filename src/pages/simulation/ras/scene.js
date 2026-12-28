import { pitOpening } from "./deck.js";
import * as T from "three";
import { group, plate, ball, batch, box, basic } from "./geometry.js";
import { rasPlan, angle } from "./plan.js";
import { buildStation } from "./tanks.js";
import { waterRuns } from "./routes.js";
import { drawRun, rackManifold } from "./pipes.js";

import { fitRack, rackTaps } from "./rack.js";
import { fitLine } from "./lines.js";
import { initialState, tick } from "./original/simulation.mjs";
import { initialReadings, groupSignal } from "./equipmentStatus.js";
import { applyMachineStates, branchState, pipeFlow } from "./controllerMotion.js";

function waterState(nodes,routes,columns) {
  const s=initialState(columns);
  const has=(type,device)=>nodes.some(n=>n.type===type && n.equipment.some(e=>e.type===device));
  s.rail=false;
  const loop=["SOURCE_TANK","CULTURE","FILTER","BIOFILTER","SKIMMER","SETTLING_TANK","CORAL_TANK"];
  const links=loop.map((type,i)=>routes.some(({start,end})=>
    start.node.type===type && end.node.type===loop[(i+1)%loop.length]));
  s.loop=links.every(Boolean);
  const [feed,connected,clean,bio,settling,lift,recovery]=links;
  s.paths={feed,clean,bio,settling,lift,recovery};
  s.connected=connected;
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
  const devices = p.node.equipment.filter(item => item.controllerGroup);
  if (devices.some(item => item.controllerDeviceId)) {
    const lamp = ball(card, basic(0xfbbf24), 0, 56, 4, 18);
    lamp.name = "ras-output-indicator";
    p.signal = readings => {
      const signal = groupSignal(devices, readings);
      lamp.userData.output = signal;
      lamp.material.color.setHex(signal === "on" ? 0x16ec93 : signal === "off" ? 0x637386 : 0xfbbf24);
    };
  }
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
  const {stations,routes,rackRuns,parallel}=rasPlan(diagram,layout.racks,room);
  const openings=stations.filter(p=>p.node.type==='WASTE_PIT').map(pitOpening);
  const root=group(parent);
  root.name="RAS";
  root.scale.setScalar(unit);
  const taps=rackTaps(rackRuns,layout.racks.boxes);
  const state=waterState(diagram.nodes,routes,taps?.total);
  const machines = diagram.nodes.flatMap(n => n.equipment).filter(e => e.controllerGroup);
  const initial = initialReadings(diagram);
  if (taps && (initial || taps.counts.some(Boolean)) && rackRuns.every(p=>p.frame.tiers===taps.counts.length)) {
    state.storage.taps=taps;
    for (const [i,active] of taps.active.entries()) if(!active) state.storage.boxes[i]=0;
  }
  applyMachineStates(state, machines, initial, {});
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
      const counts=run.shared ? undefined : (route.start.frame ? route.start : route.end).counts;
      drawRun(g,run,animate,()=>pipeFlow(state, route.start.node.type, run,counts),!!initial);
      for(const point of run.points) bounds.expandByPoint(new T.Vector3(...point).multiplyScalar(unit));
    }
    connections.push({g:pipe??g,flow,bounds,part:route.part});
  });
  batch(root);
  // Only publish transitions. Motion runs at the scene frame rate, while
  // React only needs a new value when a branch starts or stops.
  let onFlowChange, previous;
  const branches = new Map(routes.map(r => [r.flow.id, r]));
  function publishFlows() {
    if (!onFlowChange) return;
    let next;
    for (const [id, route] of branches) {
      const activity = branchState(state, route.start.node.type, route.end.node.type);
      if (previous?.get(id) !== activity) {
        next ??= new Map(previous);
        next.set(id, activity);
      }
    }
    if (next) {
      previous = next;
      onFlowChange(next);
    }
  }
  function watchFlows(listener) {
    onFlowChange = listener;
    previous = null;
    publishFlows();
    return () => { onFlowChange = null; };
  }
  let last;
  function update(time) {
    if(last!==undefined) tick(state,Math.min(.2,time-last));
    last=time;
    for(const fn of updates) fn(time);
    publishFlows();
  }
  function applyReadings(readings, steps) {
    applyMachineStates(state, machines, readings, steps);
    for (const p of stations) p.signal?.(readings);
    // Refresh visible static details even when reduced motion is enabled.
    for (const fn of updates) fn(last ?? 0);
    publishFlows();
  }
  for (const p of stations) p.signal?.(initial);
  update(0);

  // Look down the shared aisle from the treatment row, independently of
  // which rack the API returned first.
  const aisleView = () => new T.Vector3(-.2,.57,-1);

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
    const direction = parallel ? aisleView() : new T.Vector3(.28, .92, 1);
    const first = layout.racks.places[0];
    if (first && !parallel) direction.applyAxisAngle(new T.Vector3(0,1,0), angle(first) * Math.PI/180);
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
    if(parallel && !selected && !flow) return {bounds,direction:aisleView()};
    const target=selected ?? (flow?null:stations.find(p=>p.frame)??stations.find(p=>!p.frame));
    const direction=flow?new T.Vector3(.02,1,.18):new T.Vector3(
      selected?.frame ? .12 : .45, selected ? .95 : 1.32, 1);
    if(target) direction.applyAxisAngle(new T.Vector3(0,1,0),(angle(target)+(target.node.type==='FILTER'?180:0))*Math.PI/180);
    return {bounds,direction};
  }
  return {root, applyReadings, watchFlows, openings, focus, overview, scaled:stations.some(p=>p.scale<1), update:updates.length?update:null};
}
