import * as T from 'three'
import { group, mesh, paint, basic, metal, steel, white, ink, graphite, led, box, cyl,
  pipe, plate, texture } from './geometry.js'
import { dueIn, THRESHOLD } from './simulation.mjs'

const panelWire=paint(0xfaf3de)
const brass=paint(0xd3a453,.35,.37)
const charcoal=paint(0x1e232d,.16,.39)
const yellow=paint(0xffbd04,.12,.42)
const hose=paint(0x164c92,.07,.39)
const orange=paint(0xe7771a)
const red=paint(0xa31c2c)
const green=paint(0x107e60)
const amber=basic(0xffad16)

function screw(g,x,y,z,r=.17){
  cyl(g,metal,x,y,z,r*1.28,.06,'z')
  cyl(g,steel,x,y,z+.065,r,.09,'z',1,6)
  box(g,ink,x,y,z+.113,r*1.42,r*.28,.015).rotation.z=(x+y)*1.45
}

// Local axes face the service side. The pump's two yellow covers face outwards.
export function washPump(side,pvc,manifoldY,manifoldZ) {
  for(const x of [-2.06,2.06]) for(const y of [16.68,20]){
    screw(side,x,y,.058,.34)
  }
  const g=group(side,-13,18,0)
  box(g,metal,0,0,.26,18,10,.52,.22)
  for(const x of [-6.9,6.9]) {
    box(g,charcoal,x,0,.96,1.55,10.8,1.1,.31)
    for(const y of [-4.53,4.53]) screw(g,x,y,1.6,.32)
  }
  cyl(g,charcoal,2.36,0,4.34,3.69,11.3,'x',1,48)
  for(const x of [-3.4,-2.88,6.65,7.3,7.96]) cyl(g,ink,x,0,4.34,3.84,.36,'x')
  cyl(g,graphite,8.24,0,4.34,3.47,.59,'x')
  box(g,charcoal,-6.08,0,4.65,5.77,8.57,6.94,.64)
  for(const sy of [-1,1]){
    const y=2.09*sy
    box(g,yellow,-6.11,y,8.07,4.81,4.01,.86,.31)
    box(g,yellow,-6.11,y,8.51,2.7,2.46,.26,.18)
    for(const dx of [-1.88,1.88]) for(const dy of [-1.48,1.48]) screw(g,-6.11+dx,y+dy,8.56,.19)
    cyl(g,orange,-6.55,sy*4.84,4.49,1.29,1.36,'y',1,6)
    cyl(g,ink,-6.55,sy*5.81,4.49,1.04,1.01)
    cyl(g,metal,-6.55,sy*6.19,4.49,1.15,.39)
  }
  box(g,brass,2.35,0,7.94,7.58,4.31,.22,.15)
  for(const [i,color] of [green,red].entries()){
    pipe(g,color,[[-5,4,5+i],[-4,6.53+i,4.2],[1,6.15+i,3.47],[9,2,1.81],[10,1,.62],[10,1,0]],.115)
  }
  // Blue suction hose, two hose clamps and the grey elbow leading into the manifold.
  pipe(side,hose,[[-19.55,12.1,4.49],[-19.55,9.73,4.49],[-17.2,6.42,5.4],
    [-17.45,1.18,5.6],[-22.97,1.21,3],[-23.01,10,1.81],[-23,29.4,1.68],[-23,34.1,1.55],[-23,34.1,-1]],.67)
  cyl(side,graphite,-19.55,26.22,4.49,.95,4.18)
  cyl(side,metal,-19.55,27.61,4.49,1.17,.46)
  pipe(side,pvc,[[-19.55,28,4.49],[-19.55,manifoldY,4.49],[-manifoldZ,manifoldY,4.49],[-manifoldZ,manifoldY,-1.65]],1.16)
  for(const y of [30.24,44.38]) cyl(side,pvc,-19.55,y,4.49,1.43,4.04)
  cyl(side,pvc,-12.83,manifoldY,4.49,1.45,4.16,'x')
  cyl(side,steel,-manifoldZ,manifoldY,.37,1.78,.78,'z')
}

function supply(g) {
  const shell=paint(0x97a1a2,.53,.43)
  box(g,shell,6.82,.7,2.04,5.87,11.97,3.49,.11)
  const map=texture(384,768,(c,w,h)=>{
    const grad=c.createLinearGradient(0,0,w,h)
    grad.addColorStop(0,'#8f9c9e')
    grad.addColorStop(.55,'#dde1dd')
    grad.addColorStop(1,'#9da7a8')
    c.fillStyle=grad
    c.fillRect(0,0,w,h)
    for(let j=0;j<32;j++) for(let i=0;i<15;i++){
      const x=22+i*23+j%2*11, y=23+j*23
      c.beginPath()
      c.arc(x,y,8.7,0,2*Math.PI)
      c.fillStyle=y>355&&y<533&&x<256&&x>87?'#897340':'#293338'
      c.fill()
      c.lineWidth=1.5
      c.strokeStyle='#eff3f0'
      c.stroke()
    }
  })
  mesh(g,new T.PlaneGeometry(5.82,11.85),new T.MeshStandardMaterial({map,metalness:.23,roughness:.62}),6.82,.7,3.8)
  plate(g,'12 V  DC',7.73,5.73,3.83,3.37,1.07,'#ffdb55','#30251c')
  plate(g,'NGUỒN',4.65,-2.91,3.84,3.71,1.13,'#ffde50','#4d3525').rotation.z=Math.PI/2
  box(g,graphite,6.82,-5.69,1.6,5.39,.98,2.29,.07)
  for(let i=0;i<6;i++) screw(g,4.68+i*.86,-5.67,2.74,.22)
}

function instruments(g,animate) {
  const muted=paint(0x354852)
  const panel=paint(0xe5e2d5)
  const bezel=paint(0xabb9c3,.27,.53)
  box(g,metal,-3.83,2.25,.8,12.38,2.34,.55)
  for(const [x,w] of [[-8.85,1.51],[-6.57,2.89],[-2.63,4.71],[.8,1.74]]){
    box(g,panel,x,2.48,2.36,w,4.92,3.38,.08)
    for(const y of [.39,4.6]) screw(g,x,y,4.07,.16)
  }
  plate(g,'C10',-8.85,3.08,4.09,1.17,.57,'#fcfcfa','#26353f')
  box(g,graphite,-8.85,1.68,4.14,1.23,1.74,.17)
  box(g,0x1359b0,-8.85,1.86,4.32,1.02,.83,.67,.09)
  box(g,0x1566c3,-8.85,1.84,4.7,1.24,.28,.23,.06)
  box(g,bezel,-6.57,2.48,4.12,2.88,4.85,.24,.09)
  plate(g,'LEVEL SWITCH',-6.58,3.65,4.27,2.51,.75,'#e9eff0','#243a4c')
  plate(g,'C61F-GP',-6.58,2.68,4.28,2.53,.79)
  plate(g,'MỰC CAO',-6.58,1.84,4.28,2.53,.81)
  plate(g,'NO',.8,1.66,4.1,1.51,.68,'#f0f5f1','#35414c')
  const level=cyl(g,muted,-7.36,.71,4.26,.19,.16,'z')
  const relay=box(g,muted,.8,2.64,4.12,.62,.74,.18,.04)
  level.userData.dynamic=relay.userData.dynamic=true
  box(g,bezel,-2.63,2.46,4.13,4.69,4.66,.51,.12)
  box(g,ink,-2.63,3.33,4.42,4.15,2.17,.19,.1)
  plate(g,'TIMER',-2.63,.65,4.47,4.05,.73,'#d6d5c9','#485562')
  for(let i=0;i<6;i++) box(g,i%3===2?red:graphite,-4.16+i*.61,1.54,4.47,.39,.44,.16,.02)
  const timer=texture(336,144,()=>{})
  mesh(g,new T.PlaneGeometry(3.98,1.9),new T.MeshBasicMaterial({map:timer}),-2.63,3.32,4.54)
  let prev
  animate(s=>{
    level.material=s.dirtyLevel>=THRESHOLD?amber:muted
    relay.material=s.washLeft?led:muted
    const seconds=s.washLeft||dueIn(s)
    const digits=!s.washLeft&&!s.scheduled?'--':String(Math.ceil(seconds)).padStart(2,'0')
    const key=digits+!!s.washLeft
    if(key===prev)return
    const ctx=timer.image.getContext('2d')
    ctx.fillStyle='#162131'
    ctx.fillRect(0,0,336,144)
    ctx.fillStyle=s.washLeft?'#58f0c5':'#ff9680'
    ctx.textAlign='center'
    ctx.font='bold 110px monospace'
    ctx.fillText(digits,164,111)
    ctx.font='40px Geist, Arial'
    ctx.fillText('s',301,108)
    timer.needsUpdate=true
    prev=key
  })
  cyl(g,ink,-8.06,-3.92,1.97,1.49,2.49,'z')
  cyl(g,steel,-8.06,-3.92,3.27,1.25,.28,'z')
  cyl(g,graphite,-8.06,-3.92,3.68,.99,.75,'z')
  const selector=box(g,charcoal,-8.06,-3.92,4.24,.46,1.93,.57,.13)
  const mark=box(g,white,-8.06,-3.39,4.54,.16,.51,.04)
  selector.userData.dynamic=mark.userData.dynamic=true
  animate(s=>{
    const a=(Number(s.sensor)-Number(s.scheduled))*.68
    selector.rotation.z=mark.rotation.z=a
    mark.position.x=-8.06-.53*Math.sin(a)
    mark.position.y=-3.92+.53*Math.cos(a)
  })
  for(let i=0;i<5;i++){
    const x=-4.89+i*.91
    box(g,panel,x,-3.19,1.68,.88,1.31,1.96,.1)
    screw(g,x,-3.2,2.69,.22)
  }
}

export function motorBox(side,shell,animate){
  const enclosure=group(side,14,34,0)
  const cover=group(enclosure)
  const circuit=group(enclosure)
  box(enclosure,shell,0,0,.23,21.39,15.69,.46,.18)
  for(const sign of [-1,1]){
    box(enclosure,shell,sign*10.51,0,3.53,.38,15.53,7.07,.11)
    box(enclosure,shell,0,sign*7.62,3.53,21.33,.45,7.07,.11)
  }
  box(cover,shell,0,0,7.19,21.76,15.96,.56,.18)
  for(const x of [-9.73,9.73]) for(const y of [-6.99,6.99]) {
    cyl(enclosure,steel,x,y,3.51,.32,6.98,'z')
    screw(cover,x,y,7.52,.24)
  }
  for(const x of [-8.39,8.39]) cyl(cover,steel,x,7.92,4.7,.28,.12)
  const paths=[
    [[-8.85,4],[-8.85,6.06],[-7,6.06],[-6.57,4.21]],
    [[-6.38,4.26],[-6.38,5.74],[.83,5.74],[.83,4]],
    [[.81,4],[.81,6.59],[2.36,6.59],[2.86,6.18],[2.86,-6.79],[5.6,-6.79],[5.6,-5.43]],
    [[-2.77,4],[-2.77,6.91],[2.19,6.91],[2.19,-6.36],[6.43,-6.36],[6.43,-5.1]],
    [[-9,1],[-9,-1.29],[-6.78,-1.29],[-6.78,-3.74],[-8.16,-3.74]],
    [[-6.27,.71],[-6.27,-1.79],[-4.01,-1.79],[-4.01,-3.42]],
    [[-2.92,1],[-2.92,-.84],[.18,-.84],[.18,-3.45],[-2.06,-3.45]],
    [[.81,.73],[.81,-5.09],[-7.97,-5.09],[-7.97,-4.48]],
    [[-.93,-2.82],[-.93,-4.69],[1.59,-4.69],[1.59,-.99],[-2.02,-.99],[-2.02,.77]]
  ]
  for(const [i,path] of paths.entries()){
    pipe(circuit,[3,5,6,8].includes(i)?panelWire:red,path.map(([x,y])=>[x,y,1.31+.13*(i%3)]),.116)
  }
  supply(circuit)
  instruments(circuit,animate)
  return { enclosure,cover,circuit }
}
