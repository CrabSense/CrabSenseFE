import { deck, mm, cm, rackPos, rackSpec, drumPos, tub, tanks, bioTank,
  skimmerTank, sumpTank, coralTank, fitting } from "./original/layout.mjs";
import { pit } from "./original/waste.mjs";
import { bounds, walkway } from "../floorPlan.js";

// Positions are in millimetres from the centre of the room. +Z faces the user.
export const angle = p => (p.rotated ? 90 : 0) + (p.opposite ? 180 : 0);
export function at(p, x, y, z) {
  const s = (p.opposite ? -1 : 1) * p.scale;
  return [p.x + (p.rotated ? z : x)*s, y*p.scale, p.z + (p.rotated ? -x : z)*s];
}

// Older rooms have no saved footprint. Find an unused wall strip without
// moving a rack or reducing its aisle. The floor plan always takes priority.
function availableStrip(room, places) {
  const w = room.width, d = room.depth;
  const occupied = places.flatMap(p => {
    const item = { ...p.frame, x:p.x, z:p.z, width:p.frame.length, angle:angle(p) };
    return [bounds(item), walkway(item)];
  });
  const back = Math.min(d/2, ...occupied.map(r => r.top)) + d/2;
  const front = d/2 - Math.max(-d/2, ...occupied.map(r => r.bottom));
  const left = Math.min(w/2, ...occupied.map(r => r.left)) + w/2;
  const right = w/2 - Math.max(-w/2, ...occupied.map(r => r.right));
  const options = [back, front, left, right].map((space, i) => {
    const rotated = i >= 2, width = (rotated ? d : w) - 80;
    const depth = Math.min(space-40, 1150);
    const offset = (i%2 ? 1 : -1) * ((rotated ? w : d)/2-depth/2-20);
    return { width, depth, rotated, opposite:false, x:rotated ? offset : 0, z:rotated ? 0 : offset };
  });
  const score = p => Math.min(p.width, 8000) * p.depth;
  return options.sort((a,b) => score(b)-score(a))[0];
}

function footprint(node) {
  switch (node.type) {
    case "WASTE_PIT": return [440,380,85];
    case "FILTER": return [840,520,520];
    case "CULTURE": return [620,360,510];
    case "BIOFILTER": return [1050,765,node.equipment.some(e => e.type==="AIR_PUMP") ? 940 : 470];
    case "SKIMMER": return [910,760,880];
    case "SOURCE_TANK": return [1050,906,846];
    case "SETTLING_TANK": case "CORAL_TANK": case "DRAIN_TANK":
      return [910,760,410];
    default: return [600,420,420];
  }
}

// Keep the original slots even when the corresponding component is absent.
// The rack in the farm is the measured CAD size, so offset its two neighbours
// by the difference in half-width. The four treatment tanks retain their pitch.
export const slots = {
  FILTER:drumPos, SOURCE_TANK:tub, WASTE_PIT: {
    x:drumPos.x-pit.x*cm, z:drumPos.z-pit.z*cm
  }, CULTURE:rackPos, BIOFILTER:bioTank, SKIMMER:skimmerTank,
  SETTLING_TANK:sumpTank, CORAL_TANK:coralTank,
};

// One shared set of risers and valves for co-linear racks. Keep the actual
// rack centres, including the clear gap between the two sets of uprights.
function alignedRun(places) {
  if(places.length<2) return places[0];
  const first=places[0];
  const along=p=>(first.rotated?-p.z:p.x)*(first.opposite?-1:1);
  const across=p=>first.rotated?p.x:p.z;
  if(places.some(p=>angle(p)!==angle(first) || Math.abs(across(p)-across(first))>.01 ||
    p.frame.tiers!==first.frame.tiers || p.node!==first.node)) return;
  const sections=[...places].sort((a,b)=>along(a)-along(b));
  const left=along(sections[0])-sections[0].frame.length/2;
  const right=along(sections.at(-1))+sections.at(-1).frame.length/2;
  const middle=(left+right)/2;
  const [x,,z]=at({...first,scale:1},middle-along(first),0,0);
  const columns=sections.reduce((n,p)=>n+p.frame.columns,0);
  const frame={...first.frame,columns,length:right-left,capacity:first.frame.tiers*columns};
  return {...first,x,z,frame,width:frame.length,
    sections:sections.map(p=>({row:p.row,columns:p.frame.columns,offset:along(p)-middle}))};
}

function placeFixtures(nodes, racks, room, rack, bank) {
  const seen=new Set();
  let extra=0;
  const parts=nodes.map(node=>{
    const [width,depth,height]=footprint(node);
    const spec=seen.has(node.type)?null:slots[node.type];
    seen.add(node.type);
    return {node,width,depth,height,spec,extra:spec?null:extra++};
  });
  const span=deck.width/mm, reach=deck.depth/mm;
  const pitch=(skimmerTank.x-bioTank.x)/mm;
  let origin, scale, side=0, front=0;
  if(rack) {
    const {rotated,opposite,frame}=rack;
    const sign=opposite?-1:1;
    const x=(rotated?-rack.z:rack.x)*sign, z=(rotated?rack.x:rack.z)*sign;
    const w=(rotated?room.depth:room.width)/2, d=(rotated?room.width:room.depth)/2;
    const half=frame.length/2, base=(rackSpec.postX+rackSpec.postSize/2)/mm;
    const left=(rackPos.x-drumPos.x)/mm-base;
    const right=(tub.x-rackPos.x)/mm-base;
    // Keep space for the two risers even in a narrow room.
    const gap=Math.min(250,(w-Math.abs(x)-half)*.52);
    scale=Math.min(1,(w+x-half-gap)/(left+950-gap),
      (w-x-half-gap)/(right+545-gap),(w-Math.abs(x))/(2150+extra*pitch),
      (d+z)/565,(d-z-frame.depth/2)/1250);
    scale=Math.max(.01,scale);
    side=half+gap-(base+gap)*scale;
    front=Math.min((bioTank.z-rackPos.z)/mm,d-z-405*scale);
    origin={...rack,scale:1};
  } else {
    const zone=racks.ras ?? (racks.places.length?availableStrip(room,racks.places):{x:0,z:0,...room});
    scale=Math.max(.01,Math.min(1,zone.width/(span+2*extra*pitch),zone.depth/reach));
    origin={...zone,scale:1};
  }
  return parts.map(p=>{
    const isFront=!p.spec || tanks.includes(p.spec);
    const spec=p.spec??{x:coralTank.x+(p.extra+1)*pitch*mm,z:bioTank.z};
    const base=isFront&&bank?bank:origin;
    const s=isFront&&bank?Math.min(1,bank.width/(4300+2*extra*pitch),bank.depth/850):scale;
    let x=spec.x/mm*s, z=spec.z/mm*s;
    if(isFront&&bank) z=0;
    else if(rack){
      x-=rackPos.x/mm*s;
      if(!isFront) x+=spec===tub?side:-side;
      z=isFront?front:(spec.z-rackPos.z)/mm*s;
    }
    const [cx,,cz]=at({...base,scale:1},x,0,z);
    const reversed=spec===drumPos;
    return {...p,x:cx,z:cz,scale:s,rotated:!!base.rotated,
      opposite:reversed?!base.opposite:!!base.opposite};
  });
}

export function hasLift(node) {
  return ["SOURCE_TANK","SETTLING_TANK","DRAIN_TANK"].includes(node.type) &&
    node.equipment.some(e=>e.type==="PUMP");
}

// Reuse the original sockets and bends when both ends share the old frame.
// A saved, independently rotated RAS bank can require a custom connecting run.
const standard = {
  "FILTER:BIOFILTER":"drum-clean",
  "BIOFILTER:SKIMMER":"bio-link",
  "SKIMMER:SETTLING_TANK":"skimmer-link",
  "SETTLING_TANK:CORAL_TANK":"riser",
  "CORAL_TANK:SOURCE_TANK":"return",
  "FILTER:WASTE_PIT":"waste",
};
function connection(start,end) {
  if(!start.spec || !end.spec || start.scale!==end.scale) return;
  const name=standard[start.node.type+":"+end.node.type];
  if(!name || (name==="riser" && !hasLift(start.node))) return;
  return name;
}

function diameterFor(from,to) {
  if(from==="CULTURE" || ["WASTE_PIT","DRAIN_TANK","FILTER"].includes(to)) return 60;
  return to==="CULTURE" ? 34 : 90;
}

// Centre both bulkheads on the overlap of the facing walls. Keep the
// original flange and enough material between the bore and the corner.
function alignReturn(p,q) {
  if(angle(p)!==angle(q)) return;
  const shift=(p.rotated?p.z-q.z:q.x-p.x)*(p.opposite?-1:1)*mm;
  const usable=t=>(t.spec.width/2-fitting.flangeRadius-t.spec.rimWidth)*t.scale;
  const lo=Math.max(-usable(p),shift-usable(q));
  const hi=Math.min(usable(p),shift+usable(q));
  if(lo>hi) return;
  const axis=(lo+hi)/2;
  p.returnX=axis/p.scale;
  q.returnX=(axis-shift)/q.scale;
}

export function rasPlan(diagram, racks, room) {
  const culture = diagram.nodes.filter(n => n.type === "CULTURE");
  const stations = [];
  // The API currently has one culture node per circuit, no row foreign key.
  // Share that node across placed racks. Never create boxes or duplicate valves.
  if (culture.length) racks.places.forEach((place,i) => {
    const node = culture[i%culture.length];
    stations.push({...place, node, scale:1, width:place.frame.length, depth:place.frame.depth,
      height:place.frame.height, primary:i < culture.length});
  });
  const fixtures = diagram.nodes.filter(n => !stations.some(p => p.node === n));
  const run=alignedRun(stations.length?stations:racks.places);
  // The original preset reserves a strip, not a bounding box for the entire
  // farm. A manually positioned bank still takes its saved location and yaw.
  const bank=run && !racks.rasPreset && racks.ras;
  if (fixtures.length) stations.push(...placeFixtures(fixtures,racks,room,run,bank));
  const rackRuns=run?.node?[run]:stations.filter(p=>p.frame);
  const endpoints=[...rackRuns,...stations.filter(p=>!p.frame)];
  const routes = [];
  for (const flow of diagram.flows) {
    const from = endpoints.filter(p => p.node.id === flow.from);
    const to = endpoints.filter(p => p.node.id === flow.to);
    for(let i=0; i<Math.max(from.length,to.length); i++) {
      const start=from[i%from.length], end=to[i%to.length];
      if(start.spec===coralTank && end.spec===tub) alignReturn(start,end);
      const diameter=diameterFor(start.node.type,end.node.type);
      if(!hasLift(start.node)) start.outlet=Math.max(start.outlet ?? 0,diameter);
      if(!hasLift(start.node) || end.node.type!=="CORAL_TANK")
        end.inlet=Math.max(end.inlet ?? 0,diameter);
      const native=(!bank ||
        (tanks.includes(start.spec)===tanks.includes(end.spec))) ? connection(start,end) : null;
      routes.push({flow,start,end,diameter,native});
    }
  }
  return {stations, routes, rackRuns};
}
