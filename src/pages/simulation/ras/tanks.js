// Adapter for the assemblies in CrabSenseRAS3D/public. Their modelling units,
// device mounting points and animation callbacks stay local to each station.
import { group, box, cyl, metal, steel, mm, cm, tag } from "./geometry.js";
import { pumpOutlet, liftRoute, tub, sumpTank } from "./original/layout.mjs";
import { pit } from "./original/waste.mjs";
import { treatment } from "./original/treatment.js";
import { buildDrum } from "./original/drum.js";
import { buildWaste } from "./original/waste-view.js";
import { buildSkimmer } from "./original/skimmer.js";
import { machines, sourceStand } from "./original/machines.js";
import { hasLift, slots } from "./plan.js";
import { compactDevice, fitEquipment } from "./equipment.js";
import { equipmentTypes } from "../../ras/circulationText.js";

function standalone(g,p) {
  box(g,steel,0,13,0,p.width-42,25,p.depth-44,7)
  if(p.node.type==='CULTURE') {
    for(const x of [-228,228]) cyl(g,steel,x,245,-50,16,451)
    for(const y of [179,334,464]) cyl(g,metal,0,y,-50,18,498,"x")
  } else if(equipmentTypes.has(p.node.type) && p.node.type!=="OTHER") {
    const part=group(g,0,26,-57)
    part.scale.setScalar(1.74)
    compactDevice(part,p.node.type)
  }
}

export function buildStation(g,p,animate,routes) {
  const {type,equipment}=p.node;
  const remaining=equipment.slice();
  function take(kind) {
    const i=remaining.findIndex(e=>e.type===kind);
    return i<0 ? null : remaining.splice(i,1)[0];
  }
  const incoming=routes.find(r=>r.end===p && r.native==="waste");
  const discharge=routes.find(r=>r.start===p && r.native==="skimmer-link");
  const local=group(g);
  local.scale.setScalar(1/mm);
  const spec=slots[type]??tub;
  const devices={};
  function make(id,x=spec.x,y=0,z=spec.z) {
    const part=group(local,x-spec.x,y,z-spec.z);
    part.name=id;
    tag(part,devices[id]);
    return part;
  }
  if(type==="FILTER") {
    const wash=take("WASH_PUMP"), motor=take("DRUM_MOTOR");
    const drum=buildDrum({make,animate,wash,motor,yaw:0});
    p.inletTube=drum.inletTube;
    tag(drum.service,wash);
    tag(drum.mount,motor);
    drum.show("body",routes.some(r=>r.start===p && r.end.node.type==="BIOFILTER"));
  } else if(type==="WASTE_PIT") {
    const waste=buildWaste({make:()=>group(local,pit.x*cm,0,pit.z*cm),animate,connected:!!incoming});
    waste.show(true,false);
    if(incoming) incoming.part=waste.shell;
  } else if(equipmentTypes.has(type) || type==="CULTURE") {
    standalone(g,p);
  } else {
    if(type==="BIOFILTER") devices.air=take("AIR_PUMP");
    if(hasLift(p.node)) {
      const lift=spec===sumpTank;
      devices[lift?"liftPump":"pump"]=take("PUMP");
      const [x,y,z]=lift?liftRoute[0]:pumpOutlet;
      p.pump=[(x-spec.x)/mm,y/mm,(z-spec.z)/mm];
    }
    const vessel=group(local);
    const {showLayers}=treatment({make,animate,only:spec.id,source:vessel,skimmer:vessel,
      air:devices.air,caption:"",returnX:p.returnX});
    showLayers?.(false);
    if(type==="SOURCE_TANK") p.stand=sourceStand(vessel);
    machines({make,animate,...devices});
    if(type==="SKIMMER") {
      const pump=take("SKIMMER_PUMP"), valve=take("VALVE");
      const dc9=buildSkimmer(local,vessel,animate,pump,valve,!!discharge);
      tag(dc9.parts.pump,pump);
      tag(dc9.parts.valve,valve);
      if(discharge) discharge.part=dc9.flow;
    }
  }
  fitEquipment(g,remaining,p.width-120,p.depth/2-109,
    type==="FILTER"?520:type==="WASTE_PIT"?32:["CORAL_TANK","BIOFILTER"].includes(type)?435:30);
}
