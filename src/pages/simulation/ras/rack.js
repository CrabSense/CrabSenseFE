import * as T from "three";
import { group, tag, box, transparent, aqua } from "./geometry.js";
import { rackSpec, rackPos, rackFloor, socket27, binOutlets, feedHoles, standpipe27, mm, tub, drumPos } from "./original/layout.mjs";
import { boxSurface, BOX_FLOOR } from "./original/levels.mjs";
import { rowFeed } from "./original/rack-cover.js";
import { fitBottomSockets, connectFeedTees, connectDrumTees } from "./original/rack-socket.js";
import { rackSupply } from "./original/rack-supply.js";
import { rackReturn } from "./original/rack-return.js";
import { feedPreview } from "./original/feed-pipe.js";
import { fitEquipment } from "./equipment.js";
import { at } from "./plan.js";

// Retain the six-slot grille from farm.js using the same STL as the farm.
function outletGrille(vertices) {
  const pos=new T.BufferAttribute(vertices,3);
  const cap=[];
  const port=binOutlets[0], [dx,dy,dz]=socket27.scale
  const yAt=i=>(pos.getY(i)*rackSpec.binHeight+rackSpec.binY-socket27.top)/dy
  const xAt=(i,p)=>(pos.getX(i)*rackSpec.binWidth-p.x)/dx
  const zAt=(i,p)=>(pos.getZ(i)*rackSpec.binDepth-p.z)/dz
  const inside=(i,p,r)=>Math.hypot(xAt(i,p),zAt(i,p))<r
  for(let i=6438*3;i<pos.count;i+=3){
    const face=[i,i+1,i+2]
    if(face.every(j=>yAt(j)>=-10.01&&yAt(j)<=51.01&&inside(j,port,13.55))){
      if(face.every(j=>yAt(j)>49.99)){
        // The CAD screen is wound towards the bore. Reverse it so the
        // visible upper face is at +86, clear of the end of the pipe.
        for(const j of [i+2,i+1,i]){
          const x=xAt(j,port),z=zAt(j,port),r=Math.hypot(x,z)
          // Seat the original slots on the 23.6 mm bore of the Ø27 pipe.
          const radius=r>13?standpipe27.outside/2:r>12?standpipe27.inside/2:3.2
          cap.push(x*radius/r,standpipe27.top+Math.round(yAt(j))-51,z*radius/r)
        }
      }
    }
  }
  const grille=new T.BufferGeometry()
  grille.setAttribute('position',new T.Float32BufferAttribute(cap,3))
  grille.computeVertexNormals()
  return grille;
}

function mountedAt(p,q,spec,offset) {
  if(q.spec!==spec || q.scale!==1) return false;
  const [x,,z]=at(p,(spec.x-rackPos.x+offset)/mm,0,0);
  return Math.hypot(x-q.x,z-q.z)<.01;
}

// Give every fitted box one water volume, also on opposing racks. Both
// racks draw from the same supply, even when they have separate risers.
export function rackTaps(runs, boxes) {
  const total=runs.reduce((sum,p)=>sum+p.frame.columns,0);
  if (!total) return;
  const active=Array(rackSpec.rows*total).fill(false);
  const counts=Array(rackSpec.rows).fill(0);
  let offset=0;
  for(const p of runs) {
    p.taps=counts.map((_,i)=>Array.from({length:p.frame.columns},(_,j)=>i*total+offset+j));
    p.counts=counts.map(()=>0);
    for(const section of p.sections??[{row:p.row,columns:p.frame.columns}]){
      for(const {row,box} of boxes) if(row.id===section.row.id){
        const i=box.tierNumber-1, index=i*total+offset+box.columnNumber-1;
        if(i>=0 && i<rackSpec.rows && !active[index]){
          active[index]=true;
          p.counts[i]++;
          counts[i]++;
        }
      }
      offset+=section.columns;
    }
    p.present=p.taps.map(indices=>indices.map(index=>active[index]));
  }
  return {total,active,counts};
}

// Original rack fittings calculate their tee centres in world coordinates.
// Assemble in their own frame first, then move the whole group with the row.
export function fitRack(model,p,routes,layout,animate) {
  const {tiers,columns}=p.frame;
  if(tiers!==rackSpec.rows) return false;
  const sections=p.sections??[{row:p.row,columns,offset:0}];
  const positions=[];
  for(const section of sections) {
    for(let i=0;i<section.columns;i++){
      positions.push(section.offset*mm+(i-(section.columns-1)/2)*rackSpec.pitch);
    }
  }
  // Move both end assemblies out by the same amount. Never stretch a tee,
  // valve, sleeve or Y to fit a different number of columns.
  const offset=positions.at(-1)-feedHoles.centers.at(-1);
  const inputs=routes.filter(r=>r.end===p), outputs=routes.filter(r=>r.start===p);
  const [feed]=inputs, [drain]=outputs;
  if((!feed&&!drain) || inputs.length>1 || outputs.length>1) return false;

  const items=p.primary?p.node.equipment.slice():[];
  function take(type,tier) {
    const i=items.findIndex(e=>e.type===type && Number(e.code?.match(/_T(\d+)$/i)?.[1]??tier+1)===tier+1);
    return i<0?null:items.splice(i,1)[0];
  }
  const grille=drain && outletGrille(layout.vertices??new Float32Array());
  for(const route of [feed,drain]) {
    if(!route) continue;
    const source=route===feed;
    // In the original rack the inlet is at +X and the drain is at -X.
    const side=source ? (p.valveSide??1) : -(p.valveSide??-1);
    const direct=side===1 && (source ? mountedAt(p,feed.start,tub,offset) && !!feed.start.pump
      : mountedAt(p,drain.end,drumPos,-offset));
    const scene=new T.Group();
    const rack=group(scene,rackPos.x,0,rackPos.z);
    const shelves=[];
    for(let tier=0;tier<tiers;tier++){
      const shelf=group(rack,0,rackFloor+tier*rackSpec.rise,0);
      // The two runs can be mirrored independently. Keep both connected to
      // the same real boxes and the same per-box volume and flow indices.
      const indices=side<0 ? [...p.taps[tier]].reverse() : p.taps[tier];
      const present=side<0 ? [...p.present[tier]].reverse() : p.present[tier];
      if(source){
        const device=take("INLET_VALVE",tier);
        const holes=positions.filter((_,i)=>present[i]);
        const supply=rowFeed(shelf,tier,animate,!!device,holes,offset);
        tag(supply.valve,device);
        shelves.push({shelf,present,...supply});
        feedPreview(shelf,tier,animate,present,positions,indices).visible=true;
        for(let i=0;i<columns;i++) {
          if(!present[i]) continue;
          const x=positions[i];
          const water=box(shelf,aqua,x,0,0,.84*rackSpec.binWidth,1,.806*rackSpec.binDepth);
          const surface=box(shelf,transparent(0xa5efff,.26),x,0,0,.84*rackSpec.binWidth,.005,.806*rackSpec.binDepth);
          animate(s=>{
            surface.position.y=boxSurface(s,indices[i]);
            water.scale.y=Math.max(.0001,surface.position.y-BOX_FLOOR);
            water.position.y=BOX_FLOOR+water.scale.y/2;
          });
        }
      }else{
        const device=take("DRAIN_VALVE",tier);
        const sockets=fitBottomSockets(shelf,tier,animate,grille,!!device,positions,indices,p.valveSide);
        tag(sockets.drainValve.valve,device);
        // Continue the horizontal line through empty slots, with no drop,
        // standpipe or water jet at those positions.
        for(let i=0;i<columns;i++) if(!present[i]) {
          sockets.standpipes.children[i].visible=false;
          for(const first of [sockets.first,sockets.firstDrain]){
            const socket=first.parent.children[i];
            for(const child of socket.children) if(!child.name.startsWith("tee-")) child.visible=false;
          }
        }
        shelves.push({shelf,present,indices,sockets});
      }
    }
    // For a shared or moved treatment bank, only the spans beyond these
    // original tees are rerouted. Taps and valves stay on their shelves.
    function position(tee) {
      const point=rack.worldToLocal(tee.getWorldPosition(new T.Vector3()));
      point.x*=side;
      return point.multiplyScalar(1/mm).toArray();
    }
    let flow;
    if(source){
      const pipes=connectFeedTees(rack,shelves);
      if(!direct){
        pipes.extension.visible=false;
        p.feedPoint=position(shelves.at(-1).feedFitting);
      }
      flow=rackSupply(scene,{shelves,...pipes,positions,offset});
    }else{
      const {risers,drops}=connectDrumTees(rack,shelves,offset);
      if(!direct){
        drops.visible=false;
        p.returnPoints=shelves[0].sockets.drumTees.map(position);
      }
      flow=rackReturn(scene,{shelves,offset,wasteRisers:risers,wasteDrops:drops},route.end.inletTube);
    }
    flow.show(true,direct);
    animate(flow.update);
    scene.name=source?"rack-supply":"rack-return";
    scene.scale.set(side/mm,1/mm,1/mm);
    scene.position.copy(rack.position).multiply(scene.scale).negate();
    route.part=scene;
    route.external=!direct;
    model.add(scene);
  }
  fitEquipment(model,items,p.width*.7,0,302);
  return true;
}
