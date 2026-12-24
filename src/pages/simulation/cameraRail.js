// Adapted from CrabSenseRAS3D/public/rail-view.js and geometry.js.
// The original slide and camera accessories use 2 scene units per metre.
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { gantryFor, railModelPosition } from "./railDimensions.js";

let model;
export async function loadRailModel(signal) {
  if (model) return model;
  const res = await fetch(new URL("./part03-hnc.bin", import.meta.url), { signal });
  if (!res.ok) throw new Error("Không tải được mẫu thanh ray.");
  const bytes = await res.arrayBuffer();
  if (bytes.byteLength !== 389232) throw new Error("Mẫu Part03_HNC không đúng định dạng.");
  model = new T.BufferAttribute(new Float32Array(bytes), 3);
  return model;
}

const V = (x,y,z) => new T.Vector3(x,y,z)
const tau = Math.PI * 2
const shapes = new Map(), colors = new Map()
function cached(key, factory) {
  if (!shapes.has(key)) shapes.set(key, factory())
  return shapes.get(key)
}
function paint(color, metalness = 0, roughness = 0.48) {
  if (color.isMaterial) return color
  const key = [color,metalness,roughness].join()
  if (!colors.has(key)) colors.set(key,new T.MeshStandardMaterial({color, metalness, roughness}))
  return colors.get(key)
}
const basic = color => new T.MeshBasicMaterial({color})
const metal = paint(0xafc3cc,.56,.34)
const steel = paint(0x657f92,.62,.38)
const graphite = paint(0x233546,.15,.46)
const ink = paint(0x101d2b,.1,.55)
const white = paint(0xf4f8fb,.1,.38)
const led = basic(0x26ffb7)

function group(parent,x=0,y=0,z=0) {
  const g = new T.Group()
  parent.add(g)
  g.position.set(x,y,z)
  return g
}
function mesh(g, geo, color, x=0,y=0,z=0) {
  const mat = paint(color)
  const obj = new T.Mesh(geo,mat)
  obj.position.set(x,y,z)
  obj.castShadow = !mat.transparent && !mat.isMeshBasicMaterial
  obj.receiveShadow = !mat.transparent
  g.add(obj)
  return obj
}
function box(g,c,x,y,z,w,h,d,r=0) {
  if (r) return mesh(g,cached(['rounded',w,h,d,r].join(),()=>new RoundedBoxGeometry(w,h,d,2,r)),c,x,y,z)
  const b = mesh(g,cached('cube',()=>new T.BoxGeometry()),c,x,y,z)
  b.scale.set(w,h,d)
  return b
}
function cyl(g,c,x,y,z,r,h,axis='y',top=1,segments=32) {
  const obj = mesh(g,cached([segments,top].join(':'),()=>new T.CylinderGeometry(top,1,1,segments)),c,x,y,z)
  obj.scale.set(r,h,r)
  if(axis==='x') obj.rotation.z=-Math.PI/2
  if(axis==='z') obj.rotation.x=Math.PI/2
  return obj
}
function texture(w,h,draw) {
  const canvas=document.createElement('canvas')
  canvas.width=w
  canvas.height=h
  draw(canvas.getContext('2d'),w,h)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}

const alloy=paint(0xbacbd3,.44,.31),brass=paint(0xe6a45a,.49,.33)
const nylon=paint(0xf3b875,.12,.4),rubber=paint(0x182332,.15,.45)
const wheelRadius=.0225,lead=.016

// part03-hnc.bin contains the original STL triangles, in order, with only
// the 9 Float32 coordinates of each facet. The last solid is the X slide.
function extrusions(root,bridge,src,g){
  const frame=[],beam=[],cap=[]
  for(let i=0;i<src.count;i++){
    const x=src.getX(i),y=src.getY(i),z=src.getZ(i)
    // Stretch the free spans only, keeping each T-slot and both gussets.
    // Rotate the frame 180° so the braces point out into the aisle.
    const u=x<410?g.halfWidth-x*g.dx:-g.halfWidth+(820-x)*g.dx
    if(i<10262*3){
      frame.push(u,y>849?g.top:y*g.dy,g.front-z*g.dz)
    }else{
      const v=(y-370)*g.dy,w=(220-z)*g.dz
      beam.push(Math.sign(u)*g.postX,v,w)
      cap.push(Math.sign(u)*(g.screwX+.063),v,w)
    }
  }
  function add(parent,points,name,y=0,z=0){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
    geo.computeVertexNormals()
    mesh(parent,geo,alloy,0,y,z).name=name
    const lines=new T.LineSegments(new T.EdgesGeometry(geo,34),
      new T.LineBasicMaterial({color:0x274059,transparent:true,opacity:.32}))
    lines.position.set(0,y,z)
    parent.add(lines)
  }
  add(root,frame,'Part03_HNC')
  add(bridge,beam,'rail-slide')
  add(root,cap,'rail-header',g.top+10*g.dy,g.postZ)
}

function wire(parent,color,points,r=.003){
  const path=new T.CatmullRomCurve3(points.map(v=>V(...v)))
  mesh(parent,new T.TubeGeometry(path,26,r,7,false),color)
}

function bolt(parent,x,y,z,r=.008){
  cyl(parent,metal,x,y,z,r,.009,'z',1,12)
  cyl(parent,ink,x,y,z+.0049,r*.51,.001,'z',1,6)
}

// The V wheels and screw couplers have visible witness marks for rotation.
function roller(parent,x,y,z){
  const wheel=group(parent,x,y,z)
  cyl(wheel,rubber,0,0,0,wheelRadius,.038,'z')
  for(const sign of [-1,1])cyl(wheel,ink,0,0,sign*.015,wheelRadius+.002,.008,'z')
  cyl(wheel,steel,0,0,.021,.014,.006,'z')
  bolt(wheel,0,0,.026)
  box(wheel,brass,0,.0175,.0198,.0045,.006,.002)
  return wheel
}

function liftDrive(root,bridge,side,thread,g){
  const x=side*g.screwX,z=g.beamZ,vertical=side*g.postX
  const bottom=169.6*g.dy,high=g.top+.02
  const axis=group(root,x,0,z)
  for(const y of [bottom,high]){
    box(root,nylon,x-side*.025,y,z-.049,.128,.019,.172,.005)
    cyl(root,graphite,x,y+.016,z,.029,.015)
    cyl(root,metal,x,y+.026,z,.019,.009)
    for(const dx of [-.019,.019])cyl(root,steel,x+dx,y+.011,z-.072,.005,.005,'y',1,6)
  }
  // Lower stepper, support feet and a flexible shaft coupling.
  box(root,graphite,x,bottom-.062,z,.091,.097,.091,.006)
  for(const offset of [-.114,-.023])box(root,metal,x,bottom+offset,z,.094,.016,.094,.004)
  cyl(axis,steel,0,bottom+.055,0,.020,.055)
  for(let i=0;i<5;i++)cyl(axis,metal,0,bottom+.037+i*.009,0,.021,.005)
  bolt(axis,0,bottom+.071,.018,.004)
  cyl(axis,thread,0,(bottom+high)/2+.048,0,.009,(high-bottom)-.036,'y',1,20)
  cyl(axis,steel,0,high+.035,0,.011,.016,'y',1,6)
  box(axis,brass,0,high+.043,0,.015,.003,.004)

  const shoe=group(bridge,vertical,0,0)
  box(shoe,graphite,0,0,-.048,.103,.15,.013,.007)
  const rollers=[]
  for(const a of [-1,1])for(const b of [-1,1]){
    const wheel=roller(shoe,.043*a,.043*b,-.085)
    rollers.push({wheel,sign:a})
    bolt(shoe,.043*a,.043*b,-.038)
  }
  box(shoe,nylon,side*.031,0,-.008,.145,.073,.069,.006)
  for(const sign of [-1,1]){
    bolt(shoe,-side*.023,sign*.018,.029)
    cyl(shoe,brass,x-vertical,sign*.039,0,.022,.013)
  }
  return height=>{
    const travel=height-g.bottom
    axis.rotation.y=-tau*travel/lead
    for(const {wheel,sign} of rollers)wheel.rotation.z=sign*travel/wheelRadius
  }
}

function sensorHead(bridge,g){
  const head=group(bridge)
  head.name='rail-carriage'
  const wheels=[]
  for(const side of [-1,1])for(const sign of [-1,1]){
    const wheel=roller(head,side*.064,sign*(wheelRadius+9.6*g.dy),0)
    wheels.push({wheel,sign})
    bolt(head,side*.064,sign*.042,.054,.01)
  }
  box(head,metal,0,0,.038,.184,.129,.018,.009)
  box(head,graphite,0,0,-.031,.179,.13,.019,.006)
  // X-axis drive and idler belt.
  cyl(head,steel,0,0,.051,.038,.013,'z')
  cyl(head,ink,0,0,.061,.024,.014,'z')
  cyl(head,metal,0,0,.07,.009,.008,'z',1,8)
  box(head,graphite,0,0,-.082,.09,.09,.096,.008)
  for(const d of [-.123,-.054])box(head,steel,0,0,d,.092,.092,.015,.004)
  for(const x of [-.09,.09])box(head,nylon,x,.077,-.066,.022,.111,.127,.007)
  box(head,nylon,0,.131,-.052,.265,.021,.164,.008)
  box(head,white,0,.155,-.049,.248,.027,.142,.005)
  const board=texture(512,256,(ctx,w,h)=>{
    ctx.fillStyle='#e9ece8'
    ctx.fillRect(0,0,w,h)
    for(const [i,c] of ['#d75849','#3677b6','#d75849','#3677b6'].entries()){
      ctx.fillStyle=c;ctx.fillRect(9,[7,36,217,246][i],w-18,3)
    }
    ctx.fillStyle='#3e5360'
    for(let i=0;i<34;i++)for(let j=0;j<14;j++){
      if(j===6||j===7)continue
      ctx.fillRect(16+i*14.4,16+j*16.8,5,5)
    }
  })
  const pcb=mesh(head,new T.PlaneGeometry(.245,.14),new T.MeshBasicMaterial({map:board}),0,.169,-.049)
  pcb.rotation.x=-Math.PI/2
  box(head,0x17476b,.025,.175,-.047,.096,.013,.064,.002)
  box(head,ink,.026,.185,-.047,.041,.009,.038,.002)
  box(head,steel,.074,.187,-.047,.023,.014,.03)
  for(let i=0;i<7;i++)for(const d of [-1,1])box(head,brass,-.014+i*.012,.187,-.047+d*.027,.005,.015,.005)
  const status=cyl(head,led,-.064,.179,-.014,.007,.021)
  const cables=[0xbb3c29,0x2c6177,0xe89e29,0x293243,0x097c6b]
  cables.forEach((c,i)=>{
    const x=-.095+i*.019
    wire(head,c,[[x,.17,-.095],[x-.031,.219+i*.002,-.079],[x-.055,.2,-.013],[x-.048,.12,.049],[x*.67,.049,.034]],.0026)
  })
  wire(head,ink,[[.078,.19,-.047],[.16,.209,-.032],[.165,.13,-.075],[.133,.081,-.109],[.084,.082,-.124]],.005)
  // The virtual eye is at the front glass, looking along local -Z.
  const eye=group(head,0,g.railOffset,g.lensZ-g.beamZ)
  eye.name='rail-optical-center'
  eye.rotation.x=g.lensPitch
  box(eye,graphite,0,0,.101,.261,.093,.047,.009)
  box(eye,0x116754,0,0,.074,.239,.081,.009,.005)
  for(const x of [-.088,0,.088]){
    const r=x?.032:.036
    cyl(eye,ink,x,0,.043,r,.066,'z')
    for(let j=0;j<4;j++)cyl(eye,rubber,x,0,.014+j*.012,r+.002,.007,'z')
    cyl(eye,steel,x,0,.008,r-.004,.01,'z')
    cyl(eye,ink,x,0,.005,r-.007,.008,'z')
    cyl(eye,x?basic(0xffefd2):paint(0x095077,.32,.09),x,0,.002,r-.012,.004,'z')
    if(!x){
      cyl(eye,ink,0,0,-.0006,.016,.003,'z')
      cyl(eye,basic(0x92e3ff),-.005,.008,-.0023,.004,.001,'z')
    }
  }
  for(const x of [-.092,.092])box(head,nylon,x,.081,-.111,.024,.09,.046,.005)
  return {eye,head,update(x,running){
    head.position.x=x
    for(const {wheel,sign} of wheels)wheel.rotation.z=-sign*x/wheelRadius
    status.material=running?led:brass
  }}
}

function mount(root,g,vertices){
  const bridge=group(root,0,g.bottom,g.beamZ)
  bridge.name='rail-lift'
  extrusions(root,bridge,vertices,g)
  const helix=texture(128,128,(ctx,w,h)=>{
    ctx.fillStyle='#aabbc6'
    ctx.fillRect(0,0,w,h)
    for(let i=-1;i<2;i++){
      ctx.strokeStyle='#3f5366';ctx.lineWidth=37
      ctx.beginPath();ctx.moveTo(0,h*i);ctx.lineTo(w,h*(i+1));ctx.stroke()
      ctx.strokeStyle='#f4ffff';ctx.lineWidth=16
      ctx.beginPath();ctx.moveTo(0,h*i+32);ctx.lineTo(w,h*(i+1)+32);ctx.stroke()
    }
  })
  helix.wrapS=helix.wrapT=T.RepeatWrapping
  helix.repeat.y=(g.top+.02-169.6*g.dy-.036)/lead
  const thread=new T.MeshStandardMaterial({map:helix,metalness:.4,roughness:.37})
  const drives=[-1,1].map(s=>liftDrive(root,bridge,s,thread,g))
  const camera=sensorHead(bridge,g)
  // Twin timing belt runs along the back of the rail and two end pulleys.
  for(const s of [-1,1]){
    box(bridge,ink,0,s*.015,-.026,2*g.postX-.198,.005,.011)
    const x=s*(g.postX-.099)
    cyl(bridge,graphite,x,0,-.026,.015,.018,'z')
    box(bridge,steel,x,0,.007,.053,.058,.011,.003)
    bolt(bridge,x,0,.017)
  }

  function pose({ x, z }, running) {
    const position = railModelPosition(g, { x, z });
    bridge.position.y = position.y;
    drives.forEach(turn => turn(bridge.position.y));
    camera.update(position.x, running);
  }
  pose({ x: 0, z: 0 }, false);
  return { pose, eye: camera.eye, setPositionKnown(known) { bridge.visible = known; } };
}

export function buildRails(scene, places, vertices, perMeter) {
  if (!vertices) return null;
  const rails = group(scene);
  rails.name = "Camera rails";
  const cameras = new Map();
  for (const place of places) {
    if (!place.rail) continue;
    const g = gantryFor(place);
    const root = group(rails, place.x * perMeter/1000, .002, place.z * perMeter/1000);
    root.rotation.y = g.angle;
    root.scale.setScalar(perMeter / 2);
    root.name = place.rail.code;
    const mountPoint = group(root, g.x, 0, g.z);
    const camera = mount(mountPoint, g, vertices);
    if (place.rail.operationMode !== "Simulation") camera.setPositionKnown(false);
    cameras.set(place.rail.id, camera);
  }
  return { group: rails, cameras };
}
