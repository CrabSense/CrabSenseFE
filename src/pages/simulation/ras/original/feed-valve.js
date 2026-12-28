import * as T from 'three'
import { feedValve27, drainValve34, feedStub27, feedFittings, feedRiserAxisX, rackSlots, socket27, tee34 } from './layout.mjs'
import { mountFeedFitting } from './reducing-tee.js'
import { group, mesh, box, cyl, paint, metal, graphite } from './geometry.js'

const pvc=paint(0x8997a6,.04,.36), rim=paint(0x667687,.06,.34)
const handleRed=paint(0xe92226,.06,.28), grip=paint(0xb7131a,.06,.41)

// Revolve a closed radial section in millimetres along the X axis. Snap
// the seam so axial rays see neither a crack nor a film across the bore.
function lathe(profile){
  const points=profile.map(([x,r])=>new T.Vector2(r,x))
  const geometry=new T.LatheGeometry(points,64).rotateZ(-Math.PI/2)
  const vertices=geometry.attributes.position.array
  for(let i=0;i<vertices.length;i++)if(Math.abs(vertices[i])<1e-10)vertices[i]=0
  return geometry
}

// Trim the ball at the two port edges, then join them with a bored cylinder.
function sphereArc(radius,throat){
  const angle=Math.acos(throat/radius)
  return Array.from({length:33},(_,i)=>{
    const t=angle*(i/16-1)
    return [radius*Math.sin(t),radius*Math.cos(t)]
  })
}
// Shade the bore more deeply as it recedes from the open end.
function shadedBore(geometry,material,radius,face,socketDepth,brightness=1){
  const positions=geometry.attributes.position
  const colors=new Float32Array(positions.count*3)
  for(let i=0;i<positions.count;i++){
    const r=Math.hypot(positions.getY(i),positions.getZ(i))
    const depth=face-Math.abs(positions.getX(i))
    const shade=r<=radius+.01?Math.max(.04,brightness*(1-depth/socketDepth)):1
    colors.fill(shade,3*i,3*i+3)
  }
  geometry.setAttribute('color',new T.BufferAttribute(colors,3))
  const result=material.clone()
  result.vertexColors=true
  return result
}

function valveParts(spec){
  const half=spec.length/2, seat=half-spec.depth, bore=spec.bore/2
  const throat=spec.throat/2, k=spec.bore/27, ballRadius=17.8*k
  const arc=sphereArc(ballRadius,throat)
  const ball=lathe([...arc,arc[0]])
  const halfBody=[
    [0,23*k],[13*k,23*k],[15*k,22.6*k],[18*k,20.5*k],[20*k,bore+4.5],[23*k,bore+4.1],
    [seat,bore+4.8],[half-1,bore+4.8],[half-.25,bore+4.5],[half,bore+3.9],
    [half,bore+.5],[half-.55,bore],[seat,bore],[seat,throat]
  ]
  const body=lathe([
    ...halfBody,...sphereArc(ballRadius+.3,throat).reverse(),
    ...halfBody.map(([x,r])=>[-x,r]).reverse()
  ])
  const shell=shadedBore(body,pvc,bore,half,spec.depth)
  const collar=lathe([
    [-6,17.4],[-6,20],[-4.8,21],[4.8,21],[6,20],[6,17.4],[-6,17.4]
  ])
  return {spec,body,shell,collar,k,seat,ball}
}

const feed=valveParts(feedValve27), drain=valveParts(drainValve34)
const bore=feedValve27.bore/2, throat=feedValve27.throat/2
const end=feedStub27.length
const stub=lathe([[0,bore],[end,bore],[end,throat],[0,throat],[0,bore]])
const bluePVC=shadedBore(stub,paint(rackSlots[0].color,.04,.32),throat,end,feedValve27.depth,.32)

function fitValve(run,tier,animate,kind,parts,scale,installed){
  const {spec,body,shell,collar,k,seat,ball}=parts
  const valve=group(run,spec.centerX??0)
  valve.scale.set(...scale)
  if(!installed){
    valve.name=kind+'-straight'
    cyl(valve,pvc,0,0,0,spec.bore/2,seat*2,'x').name='valve-bypass'
    return {valve}
  }
  valve.name=kind+'-valve-'+spec.bore
  valve.userData.tier=tier
  mesh(valve,body,shell).name='valve-sockets'
  for(const sign of [-1,1]){
    const union=group(valve,sign*seat)
    union.scale.setScalar(k)
    mesh(union,collar,rim)
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8
      box(union,rim,0,21*Math.cos(a),21*Math.sin(a),10,2.6,3.3,.7).rotation.x=a
    }
  }
  // Mirroring a branch changes its X direction. The spindle always points up (+Y).
  cyl(valve,pvc,0,23*k,0,12.2*k,14*k)
  cyl(valve,rim,0,30*k,0,13*k,3*k)
  cyl(valve,graphite,0,32*k,0,8.5*k,2.2*k)
  const spindle=group(valve)
  spindle.name=kind+'-spindle'
  mesh(spindle,ball,metal).name='valve-ball'
  cyl(spindle,graphite,0,26*k,0,5.5*k,17*k)
  // The open grip and ball bore share the pipe's local X axis.
  const handle=group(spindle,0,spec.handleY,0)
  handle.name=kind+'-handle'
  handle.userData={kind,tier}
  cyl(handle,handleRed,0,-1,0,11,14)
  const wing=spec.handleLength/2
  for(const sign of [-1,1]){
    box(handle,handleRed,sign*(wing+6)/2,0,0,wing-6,10,14,1.7)
    for(let j=0;j<4;j++)box(handle,grip,sign*(wing-4-j*3.2),5,0,1.4,1,10,.4)
  }
  cyl(handle,grip,0,6,0,6.7,1.2)
  cyl(handle,metal,0,6.9,0,4.2,1.4,'y',1,6)
  box(handle,graphite,0,7.65,0,5,.2,.74)
  animate(s=>{
    const valves=kind==='feed'?s.feedValves:s.drainValves
    spindle.rotation.y=(1-valves[tier].opening)*Math.PI/2
  })
  return {valve,handle}
}

export function fitFeedValve(run,tier,animate,installed=true){
  const {valve,handle}=fitValve(run,tier,animate,'feed',feed,[socket27.scale[0],1/bore,1/bore],installed)
  mesh(valve,stub,bluePVC,feed.seat).name='feed-stub-27'
  const feedFitting=mountFeedFitting(valve,tee34,feedFittings[tier],feedRiserAxisX)
  return {valve,handle,feedFitting}
}

export function fitDrainValve(branch,tier,animate,installed=true){
  return fitValve(branch,tier,animate,'drain',drain,[1,1,1],installed)
}
