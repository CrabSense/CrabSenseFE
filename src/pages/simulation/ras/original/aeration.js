import * as T from 'three'
import { V, group, mesh, paint, metal, steel, graphite, transparent, cyl, box,
  particles, bubbles, tau, rand } from './geometry.js'
import { airLine as line, airPos, airStand, bioTank, mm } from './layout.mjs'
import { tankSurface } from './levels.mjs'

const inner=line.inside/2, outer=line.outside/2
const green=paint(0x126539,.07,.30)
const face=paint(0x188c48,.07,.38)
const grey=paint(0x96a6ba,.08,.33)
const collar=paint(0x758599,.08,.39)
const bore=10*mm
const base=bioTank.base
const mouthY=airPos.y+line.manifoldY
const mouthZ=airStand.zOffset+line.manifoldZ+line.socket
const seatY=bioTank.height+.003
const thickness=.04

// Closed annulus with an open bore, on the local Y axis.
function sleeve(g,material,inside,outside,y0,y1){
  // Small bevels keep the flat end faces distinct from the pipe walls.
  const e=Math.min(.5*mm,(outside-inside)/4,(y1-y0)/4)
  const profile=[[outside,y0+e],[outside,y1-e],[outside-e,y1],[inside+e,y1],
    [inside,y1-e],[inside,y0+e],[inside+e,y0],[outside-e,y0],[outside,y0+e]]
  return mesh(g,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),72),material)
}
export function supplySocket(rail,brass){
  const port=group(rail)
  port.rotation.x=Math.PI/2
  sleeve(port,brass,bore,outer+.004,0,line.socket)
  sleeve(port,brass,bore,inner,line.socket,line.socket+line.engagement).name='air-outlet'
  sleeve(port,metal,outer+.004,outer+.008,line.socket-.015,line.socket-.007)
}

// The inspection cutaway and the installed lid have the very same opening.
export function lidPanel(parent,width,depth,y=.003){
  const profile=new T.Shape()
  profile.moveTo(-width/2,-depth/2)
  profile.lineTo(width/2,-depth/2)
  profile.lineTo(width/2,depth/2)
  profile.lineTo(-width/2,depth/2)
  profile.closePath()
  const hole=new T.Path()
  hole.absarc(0,0,line.lidBore/2,0,tau)
  profile.holes.push(hole)
  const geo=new T.ExtrudeGeometry(profile,{depth:thickness,curveSegments:24,bevelEnabled:false})
  const panel=mesh(parent,geo.rotateX(-Math.PI/2),transparent(0xa2dfeb,.24),0,y,0)
  panel.name='drilled-lid'
  panel.renderOrder=6
  return panel
}

function clamp(g,y){
  sleeve(g,metal,outer,outer+1.7*mm,y-4.3*mm,y+4.3*mm)
  box(g,steel,outer+.002,y,0,.014,.025,.034,.003)
  cyl(g,metal,outer+.006,y,.018,.008,.012,'z',1,6)
}

// Two tangent 90° arcs turn the hose around the tray. The third guides it
// straight down through the centre of the lid without touching the crossbar.
function hoseCurve(){
  const r=line.bend,k=r*.55228475
  const a=.398, y=mouthY, low=y-2*r
  const path=new T.CurvePath()
  const p=(h,z)=>V(0,h,z)
  path.add(new T.LineCurve3(p(y,mouthZ),p(y,a)))
  path.add(new T.CubicBezierCurve3(p(y,a),p(y,a+k),p(y-r+k,a+r),p(y-r,a+r)))
  path.add(new T.CubicBezierCurve3(p(y-r,a+r),p(y-r-k,a+r),p(low,a+k),p(low,a)))
  path.add(new T.LineCurve3(p(low,a),p(low,r)))
  path.add(new T.CubicBezierCurve3(p(low,r),p(low,r-k),p(low-r+k,0),p(low-r,0)))
  path.add(new T.LineCurve3(p(low-r,0),p(line.hoseEnd,0)))
  return path
}

function tubing(parent,animate){
  const g=group(parent)
  const path=hoseCurve()
  const clear=transparent(0x249cc0,.43)
  const jacket=mesh(g,new T.TubeGeometry(path,112,outer,24,false),clear)
  jacket.name='air-hose'
  jacket.renderOrder=8
  const inside=mesh(g,new T.TubeGeometry(path,112,inner,24,false),transparent(0x72dafa,.36))
  inside.renderOrder=7
  const clampTop=group(g,0,mouthY,mouthZ)
  clampTop.rotation.x=Math.PI/2
  clamp(clampTop,line.engagement*.5)
  clamp(g,line.hoseEnd+line.engagement*.5)
  const grommet=group(g,0,seatY,0)
  sleeve(grommet,graphite,outer,line.lidBore/2,0,thickness).name='hose-grommet'
  for(const y of [0,thickness]){
    sleeve(grommet,graphite,outer,26*mm,y-.008,y+.008)
    sleeve(grommet,steel,22*mm,24.5*mm,y-.009,y+.009)
  }
  const air=particles(g,19,new T.MeshBasicMaterial({color:0xf4ffff}),.011)
  const axis=V(0,1,0)
  animate(s=>{
    if(!parent.visible||!g.visible) return
    air(s.air?19:0,(o,i)=>{
      const f=.045+.91*((i/19+s.airTime*.76)%1)
      o.position.copy(path.getPoint(f))
      o.quaternion.setFromUnitVectors(axis,path.getTangent(f))
      o.scale.set(.85,1.9,.85)
    })
  })
  return g
}

// Four staggered rows around the central reducer are shared by membrane
// geometry and bubble origins. All positions are relative to the vessel floor.
export const pores=[]
for(const [row,r] of [67,73,79,85].entries()){
  const n=66+row*6
  for(let j=0;j<n;j++){
    const a=tau*(j+row*.5)/n
    pores.push({a,r:r*mm})
  }
}
function diffuser(parent){
  const disc=group(parent,0,base,0)
  disc.name='centre-diffuser'
  const r=line.discDiameter/2,h=line.discHeight
  cyl(disc,green,0,2.5*mm,0,r,5*mm,'y',1,96)
  sleeve(disc,green,r-5*mm,r,4*mm,h-2.4*mm)
  sleeve(disc,face,r-5*mm,r,h-2.4*mm,h)
  sleeve(disc,green,r-10*mm,r-5*mm,line.membrane-6*mm,line.membrane-3*mm)
  const sheet=new T.Shape()
  for(let i=0;i<=96;i++){
    const a=i*tau/96,x=(r-5*mm)*Math.cos(a),y=(r-5*mm)*Math.sin(a)
    if(i) sheet.lineTo(x,y)
    else sheet.moveTo(x,y)
  }
  sheet.closePath()
  for(const {a,r} of pores){
    const hole=new T.Path()
    hole.absarc(r*Math.cos(a),-r*Math.sin(a),1.56*mm,0,tau)
    sheet.holes.push(hole)
  }
  const seat=new T.Path()
  seat.absarc(0,0,13*mm,0,tau)
  sheet.holes.push(seat)
  const surface=new T.ExtrudeGeometry(sheet,{depth:3*mm,bevelEnabled:false,curveSegments:4})
  mesh(disc,surface.rotateX(-Math.PI/2),face,0,line.membrane-3*mm,0).name='perforated-face'
  // Stepped PVC chamber, tapered reducer and vertical hose tail.
  const profile=[[17,45],[17,66],[20,70],[42,84],[44,88],[44,129],[44.8,130],[44.8,133],
    [44,134],[44,172],[42,176],[18,197],[18,218],[16,220],[13,220],[13,45],[17,45]]
  mesh(disc,new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x*mm,y*mm)),72),grey)
  sleeve(disc,collar,44*mm,45*mm,128*mm,131*mm)
  sleeve(disc,collar,17*mm,19.2*mm,210*mm,216*mm)
  sleeve(disc,grey,bore,inner,218*mm,line.hoseEnd-base+line.engagement).name='disc-inlet'
  sleeve(disc,collar,inner,outer,line.hoseEnd-base-7*mm,line.hoseEnd-base)
  return disc
}

// A single upwelling widens as it rises. In the isolated view keep the
// bubbles finer so that the perforations and the reducer remain visible.
export function aeration(g,level,animate){
  const disc=diffuser(g)
  const hose=tubing(g,animate)
  const section=group(g)
  lidPanel(section,.68,.52,seatY)
  const spray=group(g)
  const plume=bubbles(spray,1700,.012,true)
  const froth=bubbles(spray,650,.014)
  const ripples=Array.from({length:4},()=>{
    const m=mesh(spray,new T.TorusGeometry(1,.009,5,72),transparent(0xb0ecff,.6),0,level+.01,0)
    m.rotation.x=-Math.PI/2
    m.renderOrder=4
    return m
  })
  let detail=false,bubbleSize
  animate(s=>{
    if(!g.visible||!spray.visible)return
    const level=tankSurface(s,bioTank)
    const t=s.airTime,lift=s.airLift
    const start=base+line.membrane
    plume(Math.round((detail?640:1700)*lift),(o,i)=>{
      const hole=pores[i*73%pores.length]
      const f=(rand(i+70)+t*(.74+.71*rand(i+44)))%1
      const a=hole.a+f*(.31*Math.sin(8*f+i)+.19*Math.sin(t*3+i))
      const r=hole.r+f*(.043+.22*rand(i+107)+.042*Math.cos(9*f+i))
      o.position.set(r*Math.cos(a),start+f*(level-start),r*Math.sin(a))
      o.scale.setScalar(bubbleSize*(.64+rand(i+110))*(.74+f*.86))
    })
    froth(detail?0:Math.round(650*lift),(o,i)=>{
      const f=(rand(i+94)+t*(.84+rand(i+117)))%1,a=i*2.4+.51*t
      const r=.10+.25*rand(i+433)+f*.29
      o.position.set(r*Math.cos(a),level+.004+.028*Math.sin(Math.PI*f),r*Math.sin(a))
      o.scale.setScalar((.48+rand(i+2))*Math.sin(Math.PI*f))
    })
    ripples.forEach((ring,i)=>{
      const f=(t*.93+i/4)%1
      ring.visible=!detail&&lift>0
      ring.position.y=level+.01
      ring.scale.set(.19+.65*f,.19+.55*f,1)
      ring.material.opacity=lift*(1-f)*.6
    })
  })
  const show=mode=>{
    detail=mode==='disc'||mode==='airline'
    bubbleSize=mode==='disc'?.42:mode==='airline'?.84:.64
    disc.visible=spray.visible=mode!=='kaldnes'
    hose.visible=mode==='body'||mode==='airline'
    section.visible=mode==='airline'
  }
  return {disc,hose,show}
}
