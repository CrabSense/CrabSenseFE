import * as T from "three";
import { rack } from "../../../lib/rowFrame.js";
import { bin } from "../../../lib/boxPositions.js";
import { basic, box, cyl, graphite, mesh, metal, mounted, rod, steel, transparent, tubePath, up, V } from "./geometry.js";
import { fitEquipment, valve } from "./equipment.js";

const palette = {
  clean: [0x047e95, 0x20cadd],
  return: [0x184ca2, 0x609eff],
  waste: [0xa35214, 0xffae38],
};

// Water arrows travel along the same rounded path as the pipe. Their speed
// illustrates direction only. This view never sends a command to hardware.
export function drawRun(parent, {points,diameter,scale,kind}, animate) {
  const distinct=points.filter((point,i)=>!i || point.some((v,j)=>Math.abs(v-points[i-1][j])>.001));
  if(distinct.length<2) return;
  const radius=diameter*scale/2;
  const curve=tubePath(distinct,radius);
  const length=curve.getLength();
  const [rim,water]=palette[kind];
  const segments=Math.max(16,distinct.length*9,Math.min(300,Math.ceil(length/radius)));
  const wall=mesh(parent,new T.TubeGeometry(curve,segments,radius,12,false),transparent(rim,.44));
  wall.renderOrder=3;
  wall.userData.diameter=diameter;
  const core=transparent(water,.78);
  core.side=T.FrontSide;
  mesh(parent,new T.TubeGeometry(curve,segments,radius*.78,12,false),core).renderOrder=2;
  const count=Math.max(1,Math.min(16,Math.round(length/(430*scale))));
  const arrow=new T.InstancedMesh(new T.ConeGeometry(radius*1.26,Math.min(length*.55,radius*3.9),12),
    basic(0xf2ffff),count);
  parent.add(arrow);
  arrow.frustumCulled=false;
  const dummy=new T.Object3D();
  const samples=curve.getSpacedPoints(segments);
  animate(time=>{
    for(let i=0;i<count;i++){
      const t=((i+.44+time*.58)%count)/count;
      const pos=t*segments;
      const k=Math.floor(pos);
      dummy.position.lerpVectors(samples[k],samples[k+1],pos-k);
      dummy.quaternion.setFromUnitVectors(up,V().subVectors(samples[k+1],samples[k]).normalize());
      dummy.updateMatrix();
      arrow.setMatrixAt(i,dummy.matrix);
    }
    arrow.instanceMatrix.needsUpdate=true;
  });
}

const feedZ=247-bin.depth/2;
const overflowZ=177-bin.depth/2;
const drainZ=82-bin.depth/2;
export const feedHeight=p=>p.height-rack.aboveLast+bin.height-22.7;

// Use the actual shelf count and the two offsets measured on the box STL.
// Fit spigots only where a box exists, including partially populated rows.
export function rackManifold(g,p,diagram,boxes) {
  const {node,frame}=p;
  const supply=diagram.flows.some(f=>f.to===node.id);
  const drains=diagram.flows.some(f=>f.from===node.id);
  const items=p.primary?node.equipment.slice():[];
  const left=-frame.length/2-72, right=-left;
  const xMax=frame.length/2-rack.side;
  const feed=basic(0x1399bb), out=basic(0x4180d0);
  const taps=boxes.filter(b=>b.row.id===p.row.id);
  function gate(type,tier,x,y,z) {
    const index=items.findIndex(e=>e.type===type && Number(e.code?.match(/_T(\d+)$/i)?.[1]??tier)===tier);
    if(index<0) return;
    const device=mounted(g,items.splice(index,1)[0]);
    device.position.set(x,y,z);
    valve(device,type==="INLET_VALVE"?27:34);
  }

  for(let n=1;n<=frame.tiers;n++){
    const base=rack.firstShelf+(n-1)*rack.rise;
    const y=base+bin.height-22.7;
    gate("INLET_VALVE",n,xMax+74,y,feedZ);
    gate("DRAIN_VALVE",n,-xMax-74,base-72,drainZ);
    if(supply) {
      rod(g,feed,[right,y,feedZ],[-xMax,y,feedZ],13.5);
      cyl(g,graphite,-xMax,y,feedZ,17,24,"x");
      cyl(g,steel,right,y,feedZ,20,50);
    }
    if(drains) for(const [z,h] of [[overflowZ,base-52],[drainZ,base-72]]) {
      rod(g,out,[left,h,z],[xMax,h,z],17);
      cyl(g,steel,left,h,z,21,55);
    }
    if(!drains && !supply) continue;
    for(const b of taps.filter(b=>b.box.tierNumber===n)){
      const x=(b.box.columnNumber-(frame.columns+1)/2)*(bin.width+rack.gap);
      if(supply) cyl(g,metal,x,y-12,feedZ,4.5,7);
      if(drains) for(const [dx,z,h,r] of [[-110.5,overflowZ,52,13.5],[0,drainZ,72,17]]){
        cyl(g,out,x+dx,base-h/2+10,z,r,h+20);
        cyl(g,steel,x+dx,base-8,z,r+3,41);
        cyl(g,metal,x+dx,base-h,z,20,54,"x");
      }
    }
  }
  if(supply && frame.tiers>1) {
    rod(g,feed,[right,rack.firstShelf+bin.height-22.7,feedZ],[right,feedHeight(p),feedZ],17);
  }
  if(drains) for(const [z,h] of [[overflowZ,52],[drainZ,72]]) {
    const top=frame.height-rack.aboveLast-h;
    rod(g,out,[left,67,z],[left,top+25,z],17);
    cyl(g,graphite,left,top+27,z,21,22);
    rod(g,out,[left,67,z],[left-74,67,-76],17);
    cyl(g,metal,left-74,67,-76,28,34,"x");
  }
  if(items.length) {
    box(g,steel,0,295,0,frame.length*.7,15,190);
    fitEquipment(g,items,frame.length*.7,0,302);
  }
}
