import * as T from 'three'
import { group, mesh } from './geometry.js'

// The origin lies at the centre of the run. Each profile goes from
// the outside saddle to the lip and back along the shaded inner wall.
function teeProfiles(tee){
  const h=tee.height, stop=h-tee.branchDepth, end=tee.length/2, seat=end-tee.runDepth
  const b=tee.branch/2, d=tee.run/2, neck=b+1.5, barrel=d+1.5
  const small=tee.branchThroat/2, large=tee.runThroat/2
  // Keep the collar outside the saddle even for an equal Ø34 branch.
  const run=[
    [neck,barrel],[Math.max(neck+.5,seat-2),barrel],[Math.max(neck+3,seat+.5),d+3.5],[end-.5,d+3.5],
    [end-.15,d+3.35],[end,d+3],[end,d+.4],[end-.4,d,.62],
    [seat,d,.42],[seat,large,.48],[small,large,.36]
  ]
  const branch=b===d ? run.map(([x,y,shade])=>[y,x,shade]) : [
    [neck,barrel],[neck,stop-2.5],[b+3,stop-.5],[b+3,h-.5],
    [b+2.85,h-.15],[b+2.5,h],[b+.35,h],[b,h-.35,.58],
    [b,stop,.44],[small,stop,.42],[small,large,.36]
  ]
  return {branch,run,neck,barrel,small,large}
}

// Sweep one half, open along Z=0 for the inspection view. At the junction,
// the two cylinders share the curve x²+z²=r², y²+z²=R² on BOTH walls.
// This leaves a real hole from the branch into the run without end caps.
function halfTee({branch,run,leftRun=run,neck,barrel,small,large}){
  const vertices=[], colors=[], indices=[]
  const quadrant=24, rest=40
  function sweep(profile,steps,point,reverse){
    // Separate bands keep the edges of each socket shoulder sharp.
    for(let j=0;j<profile.length-1;j++){
      for(let i=0;i<=steps;i++){
        const a=vertices.length/3
        for(const k of [j,j+1]){
          const [x,y,shade=1]=profile[k]
          vertices.push(...point(x,y,i,k))
          colors.push(shade,shade,shade)
        }
        if(!i)continue
        if(reverse)indices.push(a-2,a-1,a, a,a-1,a+1)
        else indices.push(a-2,a,a-1, a,a+1,a-1)
      }
    }
  }
  for(const side of [-1,1]){
    sweep(branch,quadrant,(x,y,i,k)=>{
      const angle=Math.PI/2*i/quadrant
      const z=-x*Math.sin(angle)
      const join=k===0||k===branch.length-1
      return [i===quadrant?0:side*x*Math.cos(angle),join?Math.sqrt(y*y-z*z):y,z]
    },side<0)
    const arm=side<0?leftRun:run
    sweep(arm,quadrant+rest,(x,y,i,k)=>{
      const inside=k>=arm.length-4
      const ratio=inside?small/large:neck/barrel
      const angle=Math.PI/2*i/quadrant
      const start=Math.asin(ratio)
      const arc=i<=quadrant?Math.asin(ratio*Math.sin(angle))
        :start+(Math.PI-start)*(i-quadrant)/rest
      if(k===0||k===arm.length-1)x=i<quadrant?x*Math.cos(angle):0
      // The two mirrored halves must meet exactly. sin(PI) leaves a
      // microscopic gap on the underside, right on the drain centreline.
      if(i===quadrant+rest)return [side*x,-y,0]
      if(i===quadrant&&ratio===1)return [side*x,0,-y]
      return [side*x,y*Math.cos(arc),-y*Math.sin(arc)]
    },side>0)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

const pvc=new T.MeshStandardMaterial({color:0x9ba9bb,roughness:.32,vertexColors:true})

// Reuse the same hollow fitting on the supply and overflow lines.
const shapes=new WeakMap()
function teeShape(tee){
  if(!shapes.has(tee)){
    const profiles=teeProfiles(tee)
    shapes.set(tee,{...profiles,half:halfTee(profiles)})
  }
  return shapes.get(tee)
}

function addHalves(body,half){
  mesh(body,half,pvc)
  const front=mesh(body,half,pvc)
  front.name='tee-front'
  front.scale.z=-1
}

export function mountTee(parent,tee,x,y){
  const body=group(parent,x,y,0)
  body.name='tee-'+tee.run+'-'+tee.branch
  addHalves(body,teeShape(tee).half)
  return body
}

// The straight path runs from Ø27 on the left to Ø34 on the right.
// Keep a full-size saddle for the Ø34 leg, reducing only the left socket.
function horizontalTee(spec){
  const {branch}=teeProfiles(spec)
  const full=teeProfiles({...spec,branch:spec.run,branchThroat:spec.runThroat})
  const leftRun=[
    full.run[0],full.run[1],
    ...branch.slice(1,-1).map(([radius,x,shade])=>[x,radius,shade]),
    [full.neck+.5,full.large,.4],full.run.at(-1)
  ]
  return halfTee({...full,leftRun})
}

// Sweep a hollow bend from the -X socket. The section tapers only
// when the two diameters differ. Keep both socket depths unchanged.
function elbowGeometry(spec,turn=Math.PI/2){
  const {branch,run,neck,barrel,small,large}=teeProfiles(spec)
  const tangent=spec.length/2-spec.runDepth-1
  const radius=tangent/Math.tan(turn/2)
  const steps=40, sides=96, vertices=[], colors=[], indices=[]
  function ring(x,y,angle,r,shade=1){
    const base=vertices.length/3
    for(let i=0;i<sides;i++){
      const phi=2*Math.PI*i/sides
      const radial=r*Math.cos(phi)
      vertices.push(x-Math.sin(angle)*radial,y+Math.cos(angle)*radial,r*Math.sin(phi))
      colors.push(shade,shade,shade)
      if(!base)continue
      const a=base+i,b=base+(i+1)%sides
      indices.push(a-sides,a,b-sides, a,b,b-sides)
    }
  }
  function bend(start,end,inside){
    for(let i=0;i<=steps;i++){
      const t=inside?i/steps:1-i/steps
      const angle=t*turn
      const r=T.MathUtils.lerp(start,end,t*t*(3-2*t))
      ring(radius*Math.sin(angle)-tangent,radius*(1-Math.cos(angle)),angle,r,inside?.36:1)
    }
  }
  // Both full-size sockets meet the curve at the first collar bevel.
  ring(-tangent,0,0,neck)
  for(const [r,d,shade] of branch.slice(small===large?2:1,-1))ring(-d,0,0,r,shade)
  bend(small,large,true)
  for(const [d,r,shade] of run.slice(2,-1).reverse())
    ring(d*Math.cos(turn),d*Math.sin(turn),turn,r,shade)
  bend(neck,barrel,false)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function equalBendGeometry({bore,throat,depth,reach,angle}){
  return elbowGeometry({
    branch:bore, branchThroat:throat, branchDepth:depth, height:reach,
    run:bore, runThroat:throat, runDepth:depth, length:2*reach
  },angle)
}

// Share one hollow bend per fitting specification.
const equalBends=new WeakMap()
export function mountEqualBend(parent,spec,x){
  if(!equalBends.has(spec))equalBends.set(spec,equalBendGeometry(spec))
  return mesh(parent,equalBends.get(spec),pvc,x)
}

export function mountSourceElbow(parent,spec,x){
  const elbow=mesh(parent,equalBendGeometry(spec).rotateX(Math.PI),pvc,x)
  elbow.name='feed-elbow-34-34'
  return elbow
}

export function mountFeedFitting(parent,spec,kind,x){
  if(kind==='verticalTee'){
    const fitting=mountTee(parent,spec,x,0)
    fitting.name='feed-tee-34-27'
    fitting.rotation.z=Math.PI/2
    return fitting
  }
  const fitting=group(parent,x)
  if(kind==='elbow'){
    fitting.name='feed-elbow-34-27'
    mesh(fitting,elbowGeometry(spec),pvc)
  }else{
    fitting.name='feed-horizontal-tee-34-27'
    addHalves(fitting,horizontalTee(spec))
    fitting.rotation.x=Math.PI
  }
  return fitting
}

export function fitTees({row,section},tee){
  for(const socket of row.children){
    const body=mountTee(socket,tee,0,tee.axisY)
    body.rotation.y=section.rotation.y
  }
  const {branch,run}=teeShape(tee)
  const crown=branch.concat(run.slice(1,-1).reverse())
  const base=run.map(([x,y],i)=>[i===0||i===run.length-1?0:x,-y])
  const cut=new T.ShapeGeometry([crown,base].map(points=>
    new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))))
  for(const side of [-1,1]){
    mesh(section,cut,0xc9d7e7,0,tee.axisY,0).scale.x=side
  }
  return row.children[0].getObjectByName('tee-front')
}
