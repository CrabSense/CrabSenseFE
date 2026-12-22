// CrabSenseRAS3D/public/farm.js floor, split around the actual pit and channel
// positions rather than the demo's fixed deck. Lengths use original scene units.
import * as T from "three";
import { mesh, box, transparent, metal, steel, mm } from "./geometry.js";
import { fitting, trench } from "./original/layout.mjs";
import { pit } from "./original/waste.mjs";

export function pitOpening(p) {
  const k=p.scale*10;
  return {x:p.x,z:p.z,width:k*(p.rotated?pit.depth:pit.width),depth:k*(p.rotated?pit.width:pit.depth)};
}

export function addChannel(root,p,turn,risers,openings) {
  const [[a,,b],[c,,d]]=risers;
  const x=(a+c)/2, width=trench.width+Math.abs(c-a);
  const front=Math.max(b,d)+.21, back=Math.min(b,d)-.21;
  const mid=(front+back)/2, bottom=trench.bottom;
  const floor=new T.Group();
  floor.name='trench-cover';
  const k=p.scale/mm;
  // Geometry under 'root' is already registered to the original layout.
  const offset=new T.Vector3(x-p.spec.x,0,mid-p.spec.z)
    .applyAxisAngle(new T.Vector3(0,1,0),turn*Math.PI/180).multiplyScalar(k);
  openings.push({x:p.x+offset.x,z:p.z+offset.z,
    width:(p.rotated?front-back:width)*k,depth:(p.rotated?width:front-back)*k});
  root.add(floor);
  const left=x-width/2,right=x+width/2;
  box(floor,steel,x,bottom,mid,width,.04,front-back)
  // Bore the cover at the two vertical runs so it can span the full channel.
  const h=(front-back)/2, w2=width/2
  const cover=new T.Shape()
  cover.moveTo(-w2,-h)
  cover.lineTo(w2,-h)
  cover.lineTo(w2,h)
  cover.lineTo(-w2,h)
  cover.closePath()
  const opening=fitting.diameter/2+.012
  for(const [sx,,z] of risers){
    const hole=new T.Path()
    hole.absarc(sx-x,mid-z,opening,0,2*Math.PI)
    cover.holes.push(hole)
    mesh(floor,new T.TorusGeometry(opening+.006,.009,8,48),steel,sx,.002,z).rotation.x=Math.PI/2
  }
  const lid=new T.ExtrudeGeometry(cover,{depth:.036,bevelEnabled:false,curveSegments:24})
  mesh(floor,lid.rotateX(-Math.PI/2),transparent(0xaee6f1,.23),x,-.034,mid).renderOrder=6
  for(const z of [back,front]) box(floor,metal,x,-.014,z,width,.032,.024)
  for(const side of [left,right]){
    box(floor,metal,side,-.015,mid,.041,.035,front-back)
    box(floor,steel,side,bottom/2,mid,.018,-bottom,front-back)
  }
}

// Re-cut only the floor when an API change adds or removes a connection.
export function cutFloor(parent,w,d,paint,tile,units) {
  const floor=new T.Group();
  parent.add(floor);
  function panel(l,r,b,f,holes) {
    const i=holes.findIndex(o=>o.x+o.width/2>l && o.x-o.width/2<r &&
      o.z+o.depth/2>b && o.z-o.depth/2<f);
    if(i<0) return slab(l,r,b,f);
    const {x,z,width,depth}=holes[i];
    const x0=Math.max(l,x-width/2),x1=Math.min(r,x+width/2);
    const z0=Math.max(b,z-depth/2),z1=Math.min(f,z+depth/2);
    const rest=holes.slice(i+1);
    panel(l,r,b,z0,rest);
    panel(l,r,z1,f,rest);
    panel(l,x0,z0,z1,rest);
    panel(x1,r,z0,z1,rest);
  }
  function slab(l,r,b,f){
    if(r-l<.006||f-b<.006)return
    const px=(l+r)/2,pz=(b+f)/2
    mesh(floor,new T.BoxGeometry(r-l-.006,.176,f-b-.006),paint.steel,px,-.189,pz)
    mesh(floor,new T.BoxGeometry(r-l,.178,f-b),paint.edge,px,-.091,pz)
    const geo=new T.PlaneGeometry(r-l,f-b).rotateX(-Math.PI/2)
    const {position,uv}=geo.attributes
    for(let i=0;i<position.count;i++) uv.setXY(i,.5+(px+position.getX(i))/w,.5-(pz+position.getZ(i))/d)
    mesh(floor,geo,tile,px,.002,pz)
  }
  let previous;
  function sync(openings=[]) {
    const key=JSON.stringify(openings);
    if(key===previous) return;
    previous=key;
    for(const m of floor.children) m.geometry.dispose();
    floor.clear();
    panel(-w/2,w/2,-d/2,d/2,openings.map(o=>({
      x:o.x*units,z:o.z*units,width:o.width*units,depth:o.depth*units
    })));
  }
  sync();
  return sync;
}
