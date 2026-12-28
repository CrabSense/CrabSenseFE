import { mm, linkX, tub, coralTank, fitting, returnRoute } from "./original/layout.mjs";
import { at, collectorReach } from "./plan.js";
import { rack } from "../../../lib/rowFrame.js";
import { bin } from "../../../lib/boxPositions.js";

// Candidate orthogonal runs around footprints. All coordinates are in the
// room's frame, including endpoints on rotated and opposing racks.
function obstacle(p, margin) {
  const w = (p.rotated ? p.depth : p.width)*p.scale/2 + margin;
  const d = (p.rotated ? p.width : p.depth)*p.scale/2 + margin;
  return {left:p.x-w, right:p.x+w, top:p.z-d, bottom:p.z+d};
}

function crosses([x,,z],[a,,b],o) {
  return Math.min(x,a)<o.right && Math.max(x,a)>o.left &&
    Math.min(z,b)<o.bottom && Math.max(z,b)>o.top;
}

export function elbows(start, end, stations, room, radius, lane) {
  const [x,y,z] = start, [a,,b] = end;
  const obstacles = stations.map(p => obstacle(p,radius+2));
  const routes = [[[x,y,b]], [[a,y,z]]];
  const gap = radius + 4 + lane*(radius*2+10);
  const xs = new Set([room.width/2-gap, -room.width/2+gap]);
  const zs = new Set([room.depth/2-gap, -room.depth/2+gap]);
  for (const o of obstacles) {
    xs.add(o.left-gap/2);
    xs.add(o.right+gap/2);
    zs.add(o.top-gap/2);
    zs.add(o.bottom+gap/2);
  }
  for(const u of xs) if(Math.abs(u)+radius<room.width/2) routes.push([[u,y,z],[u,y,b]]);
  for(const v of zs) if(Math.abs(v)+radius<room.depth/2) routes.push([[x,y,v],[a,y,v]]);
  let best, cost = Infinity;
  for (const route of routes) {
    const points = [start,...route,[a,y,b]];
    let score = 0;
    for (let i=1; i<points.length; i++) {
      const prev=points[i-1], next=points[i];
      const length=Math.abs(prev[0]-next[0])+Math.abs(prev[2]-next[2]);
      if(length<.01) continue;
      score+=length+40;
      for(const o of obstacles) if(crosses(prev,next,o)) score+=100000;
    }
    if(score<cost) { best=points; cost=score; }
  }
  return [...best,end];
}

const feedSocket=p=>p.feedPoint??[(p.valveSide??1)*(p.width/2+72),p.height-rack.aboveLast+bin.height-22.7,247-bin.depth/2];
const nearEnd=p=>p.z-p.width/2;

// One header across the two near ends. Both branches enter their top
// fittings along +Z, even with different shelf heights or row lengths.
function parallelSupply(add, [left,right], source, row) {
  const pump=at(source,...source.pump);
  const a=at(left,...feedSocket(left)), b=at(right,...feedSocket(right));
  const y=Math.max(a[1],b[1]);
  const z=Math.min(a[2],b[2])-120;
  const tee=[Math.max(pump[0],a[0]),y,z];
  const mouth=row===left ? a : b;
  const branch=[tee];
  if(mouth[0]!==tee[0]) branch.push([mouth[0],y,z]);
  if(mouth[1]!==y) branch.push([mouth[0],mouth[1],z]);
  add([...branch,mouth],34);
  if(row===left) {
    add([pump,[pump[0],y,pump[2]],[pump[0],y,z],tee],34).shared=true;
  }
}

function parallelReturn(add, [left,right], row, start, drum) {
  const inlet=at(drum,-390,67,0);
  const y=inlet[1], x=inlet[0]-125*drum.scale;
  const z=Math.min(nearEnd(left),nearEnd(right))-collectorReach;
  const tee=[Math.min(x,right.x+76),y,z];
  // Both Y collectors meet the same transverse header at the RAS end.
  if(start[2]!==z || start[0]!==tee[0] || start[1]!==y)
    add([start,[start[0],y,start[2]],[start[0],y,z],tee],60);
  if(row===right) {
    add([tee,[x,y,z],[x,y,inlet[2]],inlet],60).shared=true;
  }
}

// Ports are in each component's original coordinates. Return multiple runs
// for physical branches of a single logical connection (e.g. the Drum Y).
export function waterRuns({start:p, end:q, diameter, pair}, stations, room, index=0) {
  const from=p.node.type, to=q.node.type;
  const waste=to==="WASTE_PIT" || to==="DRAIN_TANK";
  const discharge=from==="FILTER" && waste;
  const returning=from==="CULTURE";
  const kind=waste?"waste":returning?"return":"clean";
  const runs=[];
  const scale=Math.min(p.scale,q.scale);
  function add(points,d,localScale=scale) {
    const run={points,diameter:d,scale:localScale,kind};
    runs.push(run);
    return run;
  }
  const via=(a,b,d)=>elbows(a,b,stations,room,d*scale/2,index%3);
  const start=[], end=[];
  const feed=feedSocket(q);
  const sameLine=!!p.rotated===!!q.rotated && Math.abs((p.rotated?p.x-q.x:p.z-q.z))<.01;
  if(pair && p.pump && from==="SOURCE_TANK" && q.frame) {
    parallelSupply(add,pair,p,q);
    return runs;
  }
  if(p.pump && q.frame && sameLine && !!p.opposite===!!q.opposite) {
    const [x,,z]=p.pump;
    const y=q.height-rack.aboveLast+bin.height-22.7;
    const mouth=at(q,...feed);
    const elbow=at(p,x,y/p.scale,z);
    add([at(p,...p.pump),elbow,mouth],diameter);
    return runs;
  }
  if(p.frame) {
    const drainSide=p.valveSide??-1;
    if(p.returnPoints) {
      const y=to==="FILTER"?67*q.scale:67;
      const junction=at(p,drainSide*(p.width/2+collectorReach),y,-76);
      for(const [i,point] of p.returnPoints.entries()){
        const [x,,z]=point;
        add([at(p,...point),at(p,x,y,z),junction],34,1).branch=i===0?"overflow":"drain";
      }
      start.push(junction);
    } else start.push(at(p,drainSide*(p.width/2+146),67,-76));
    if(pair && to==="FILTER") {
      parallelReturn(add,pair,p,start[0],q);
      return runs;
    }
    if(to==="FILTER" && sameLine && !!p.opposite!==q.opposite && drainSide===-1) {
      add([start[0],at(q,-390,67,0)],diameter);
      return runs;
    }
  } else if(discharge) {
    start.push(at(p,-420,270,45),at(p,-510,270,45));
  } else if(from==="FILTER") {
    const joint=at(p,528,57.5,0);
    for(const z of [-130,130]) add([at(p,420,57.5,z),at(p,462,57.5,z),joint],60,p.scale);
    start.push(joint);
  } else if(from==="CORAL_TANK" && to==="SOURCE_TANK") {
    const coralOffset=(p.returnX??(linkX-coralTank.x))/mm, sourceOffset=(q.returnX??(linkX-tub.x))/mm;
    const y=fitting.axisY/mm;
    add([at(p,coralOffset,y,(returnRoute[0][2]-coralTank.z)/mm),
      at(q,sourceOffset,y,(returnRoute.at(-1)[2]-tub.z)/mm)],90);
    return runs;
  } else if(p.pump) {
    const [x,,z]=p.pump;
    const y=q.frame ? (q.height-rack.aboveLast+bin.height-22.7)/p.scale : 535;
    start.push(at(p,...p.pump),at(p,x,y,z),at(p,p.width/2+82,y,z));
  } else {
    const h=Math.min(119,p.height*.49);
    start.push(at(p,from==="BIOFILTER"?455:p.width/2,h,0),at(p,p.width/2+78,h,0));
  }
  if(q.frame) {
    end.push(at(q,feed[0]+80*(q.valveSide??1),feed[1],feed[2]),at(q,...feed));
  } else if(to==="FILTER") {
    end.push(at(q,-515,67,0),at(q,-390,67,0));
  } else if(to==="WASTE_PIT") {
    end.push(at(q,0,270,-94),at(q,0,32,-94));
  } else if(p.pump && to==="CORAL_TANK") {
    end.push(at(q,-q.width/2-74,535,0),at(q,-280,535,0),at(q,-280,319,0));
  } else {
    const h=Math.min(119,q.height*.49);
    end.push(at(q,-q.width/2-82,h,0),at(q,to==="BIOFILTER"?-455:-q.width/2,h,0));
  }

  // Land horizontal connections at the height of the destination socket.
  const a=start.at(-1), b=end[0];
  add([...start,...via(a,b,diameter),...end],diameter);
  if(from==="SKIMMER" && to==="SETTLING_TANK" && p.node.equipment.some(e=>e.type==="VALVE")) {
    const outlet=at(p,90,515,161), exit=at(p,521,515,161);
    add([outlet,...via(exit,at(q,-530,515,161),46),at(q,-295,515,161),at(q,-295,320,161)],46);
  }
  return runs;
}
