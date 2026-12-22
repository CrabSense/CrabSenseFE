import { addChannel } from "./deck.js";
import { group, mm } from "./geometry.js";
import { waterLines } from "./original/waterlines.js";
import { cleanRoute, bioInlet, returnRoute } from "./original/layout.mjs";
import { angle } from "./plan.js";

// Register the original pipe assembly to its start station. The original Y,
// sockets and PVC sections stay in their own coordinate system. Only the
// spans crossing the aisle change length to reach the real rack.
export function fitLine(parent,route,animate,openings) {
  const {start:p,end:q,native}=route;
  if(native==="waste") return;
  const turn=angle(p)+(p.node.type==="FILTER"?180:0);
  const line=group(parent,p.x,0,p.z);
  line.rotation.y=turn*Math.PI/180;
  line.scale.setScalar(p.scale/mm);
  const origin=group(line,-p.spec.x,0,-p.spec.z);
  const sign=turn%360>=180?-1:1;
  const x=(q.x-p.x)*mm*sign/p.scale, z=(q.z-p.z)*mm*sign/p.scale;
  const dx=(p.rotated?-z:x)+p.spec.x-q.spec.x;
  const dz=(p.rotated?x:z)+p.spec.z-q.spec.z;
  let clean, inlet, recovery;
  if(native==="drum-clean") {
    clean=cleanRoute.map(([a,b,c],i)=>[a+(i===7?dx:0),b,c+(i>=4?dz:0)]);
    inlet=[bioInlet[0]+dx,bioInlet[1],bioInlet[2]+dz];
  }
  if(native==="return") {
    const first=returnRoute[0], last=returnRoute.at(-1);
    const x0=p.returnX==null ? first[0] : p.spec.x+p.returnX;
    const x1=q.returnX==null ? last[0]+dx : x0;
    recovery=[[x0,first[1],first[2]],[x1,last[1],last[2]+dz]];
  }
  if(clean) addChannel(origin,p,turn,[clean[2],clean[5]],openings);
  const pipes=group(origin);
  waterLines({make:()=>pipes,animate,only:native,clean,inlet,recovery});
  return pipes;
}
