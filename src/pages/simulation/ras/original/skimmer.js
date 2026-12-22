import * as T from 'three'
import { group, mesh, paint, metal, steel, white, ink, red, box, cyl,
  pipe, contact, texture, bubbles, rand, tau, transparent } from './geometry.js'
import { valveOpening } from './simulation.mjs'
import { clearLine, pour } from './waterlines.js'
import { mm, sumpTank, surfaceOf, skimmerTank, skimmerPos, skimmerSpec as spec } from './layout.mjs'

// Millimetres, from the centre of the square foot. The pump faces the aisle.
const pvc=paint(0x838f9c,.12,.32)
const socket=paint(0x637281,.09,.33)
const rubber=paint(0x1d2530,.05,.58)
const black=paint(0x1a222b,.15,.33)
const orange=paint(0xff7216,.07,.34)
const trim=paint(0x007740,.14,.34)
const lime=paint(0x23bc66,.12,.33)
const base=paint(0xf4f1dc,.03,.48)
const X=33,Z=-48,R=100
const pumpZ=103, pumpY=72
const valveX=-108,valveZ=-5
// The settling tank is next in row 2 (+X). Pass in front of the tower
// and above the controller so the pump, handle and mounting plate stay put.
const outlet=[90,486,127]
const rimY=(sumpTank.height-skimmerTank.base)/mm
const dischargeX=(sumpTank.x-sumpTank.width/3-skimmerPos.x)/mm
const mouth=[dischargeX,rimY+28,outlet[2]]
const towerFinish=new T.MeshPhongMaterial({
  map:texture(384,384,(ctx,w,h)=>{
    ctx.fillStyle='#07884a'
    ctx.fillRect(0,0,w,h)
    for(let i=0;i<8000;i++){
      ctx.fillStyle=i%2?'#d3ffde20':'#004c391e'
      ctx.fillRect(rand(i+11)*w,rand(i+8352)*h,.9,1.1)
    }
  }),specular:0x729087,shininess:55
})

// Keep the curve sampling in local units even on the full-height air tube.
function tube(g,c,points,r) {
  return pipe(g,c,points,r,Math.max(1.7,r*.23))
}
function bolt(g,x,y,z,r=2) {
  cyl(g,metal,x,y,z,r*1.38,1)
  cyl(g,steel,x,y+1.3,z,r,2.15,'y',1,6)
  box(g,ink,x,y+2.42,z,1.43*r,.21,.32*r)
}
function mountingPlate(g) {
  const {width:w,depth:d}=spec
  contact(g,0,0,w*1.38,d*1.38,.35)
  box(g,base,0,4,0,w,8,d,3)
  box(g,white,0,10.5,0,w-6,5,d-6,2.3)
  for(const sx of [-1,1]) for(const sz of [-1,1]) bolt(g,sx*(w/2-13),13,sz*(d/2-13),2.7)
}

function intake(g,animate) {
  const at=group(g,50,pumpY,pumpZ)
  const rotor=group(at)
  cyl(rotor,trim,11,0,0,34,9,'x',1,48)
  cyl(rotor,lime,24,0,0,10,32,'x')
  cyl(rotor,metal,41,0,0,4.5,5,'x')
  for(let i=0;i<7;i++){
    const blade=group(rotor)
    blade.rotation.x=i*tau/7
    box(blade,i?lime:trim,27,20,3,23,29,5,1.6).rotation.x=.27
    box(blade,trim,30,30,7,18,8,5,1.5).rotation.x=.55
  }
  animate(s=>{rotor.rotation.x=-s.skimmerTime*9.2})
  // An open cage of ribs and concentric guards leaves the moving vanes visible.
  for(let i=0;i<24;i++){
    const a=i*tau/24
    const rib=box(at,black,40,44*Math.cos(a),44*Math.sin(a),78,4.3,6.6,1.7)
    rib.rotation.x=a
  }
  for(const [x,r,t] of [[3,44,3.45],[79,43,3.2],[80,34,2.1],[80,25,2.1],[80,16,2.1]]){
    mesh(at,new T.TorusGeometry(r,t,8,64),black,x,0,0).rotation.y=Math.PI/2
  }
  for(let i=0;i<6;i++){
    const a=tau*i/6
    box(at,black,80,22*Math.cos(a),22*Math.sin(a),4.6,42,4,1.6).rotation.x=a
  }
  cyl(at,black,80,0,0,8,6,'x')
}

function atman(g,animate) {
  box(g,rubber,-36,17,pumpZ,151,8,97,3.3)
  for(const x of [-98,26]) for(const z of [-39,39]) bolt(g,x,21,pumpZ+z,3.4)
  for(const x of [-72,-6]) box(g,black,x,30,pumpZ,16,22,53,3.3)
  cyl(g,black,-59,pumpY,pumpZ,47,83,'x',1,64)
  cyl(g,orange,-101,pumpY,pumpZ,46,6,'x',1,64)
  cyl(g,ink,-104,pumpY-15,pumpZ,7.1,9,'x')
  cyl(g,orange,-4,pumpY,pumpZ,50,30,'x',1,64)
  cyl(g,black,30,pumpY,pumpZ,49,44,'x',1,64)
  for(const x of [-96,-26,12,48]) cyl(g,rubber,x,pumpY,pumpZ,49.5,3.4,'x',1,64)
  for(const a of [.6,2.48,3.8,5.7]){
    cyl(g,steel,13,pumpY+40*Math.cos(a),pumpZ+40*Math.sin(a),3.1,11,'x',1,6)
  }
  cyl(g,orange,8,124,pumpZ,19,29)
  cyl(g,orange,8,141,pumpZ,26,27,'y',1,32)
  for(let i=0;i<10;i++){
    const a=tau*i/10
    box(g,orange,8+26*Math.cos(a),141,pumpZ+26*Math.sin(a),5,22,5,1.8).rotation.y=-a
  }
  cyl(g,orange,8,128,pumpZ,27.6,4)
  cyl(g,rubber,8,166,pumpZ,17.6,24)
  for(const y of [156,162,168]) cyl(g,black,8,y,pumpZ,18.3,2.7)
  intake(g,animate)
}

function returnValve(g,flow,animate,connected) {
  const v=group(g,valveX,0,valveZ)
  tube(v,pvc,[[67,109,0],[0,109,0],[0,174,0]],22)
  cyl(v,socket,0,261,0,21.8,205)
  for(const y of [167,345]){
    cyl(v,pvc,0,y,0,25.8,38)
    cyl(v,white,0,y+14,0,27.7,8)
  }
  cyl(v,socket,0,260,0,34,69,'y',1,40)
  for(const y of [210,309]) cyl(v,pvc,0,y,0,27.5,35,'y',1,12)
  for(const y of [227,291]) cyl(v,pvc,0,y,0,34.8,7)
  cyl(v,metal,0,260,34,14,12,'z')
  const handle=group(v,0,260,56)
  cyl(handle,red,0,0,-11,13,15,'z')
  box(handle,red,0,0,0,17,101,11,4.2)
  cyl(handle,red,0,0,3,11,7,'z')
  cyl(handle,metal,0,0,7,4.8,3,'z',1,6)
  animate(s=>{handle.rotation.z=(valveOpening(s)-1)*Math.PI/2})
  const [x,y,z]=outlet
  tube(g,pvc,[[valveX,361,valveZ],[valveX,y,valveZ],[valveX,y,z],[x-16,y,z]],23.3)
  cyl(g,pvc,valveX,y,60,24.8,13,'z')
  cyl(g,pvc,23,y,z,24.8,13,'x')
  const joint=group(g,...outlet)
  joint.rotation.y=Math.PI/2
  mesh(joint,new T.CylinderGeometry(23.3,23.3,16,48,1,true),pvc,0,0,-8).rotation.x=Math.PI/2
  const bore=new T.MeshStandardMaterial({color:0x1d2935,side:T.BackSide})
  // The lower socket is exposed in the isolated valve view.
  mesh(v,new T.CylinderGeometry(23.5,23.5,17,40,1,true),pvc,60,109,0).rotation.z=-Math.PI/2
  mesh(v,new T.CylinderGeometry(19,19,28,40,1,true),bore,54.5,109,0).rotation.z=-Math.PI/2
  mesh(v,new T.RingGeometry(19,23.5,40),pvc,68.5,109,0).rotation.y=Math.PI/2
  cyl(v,rubber,40,109,0,19.1,1,'x')
  mesh(joint,new T.CylinderGeometry(20.9,20.9,43,48,1,true),bore,0,0,-21.5).rotation.x=Math.PI/2
  mesh(joint,new T.RingGeometry(20.9,23.3,48),pvc,0,0,0)
  cyl(joint,rubber,0,0,-42,21.1,1,'z')
  box(v,white,36,359,0,42,8,16,2)
  cyl(v,steel,52,359,9,3,3,'z',1,6)

  if(!connected) return {handle}
  // Keep external pipework out of the measured DC9 mounting envelope.
  clearLine(flow,[outlet,[dischargeX,y,z],mouth],23.3,animate,true)
  for(const wall of [skimmerTank.x+skimmerTank.width/2,sumpTank.x-sumpTank.width/2]){
    const x=(wall-skimmerPos.x)/mm, h=y-rimY-23.3
    box(flow,metal,x,rimY,z,38,9,96,3)
    box(flow,steel,x,rimY+h/2,z,14,h,28,2)
    mesh(flow,new T.TorusGeometry(25,2.4,8,40),steel,x,y,z).rotation.y=Math.PI/2
  }
  const spout=group(flow,...mouth)
  const drop=mouth[1]-(surfaceOf(sumpTank)-skimmerTank.base)/mm
  const landing=pour(spout,drop,20.4,animate,true)
  return {handle,landing}
}

function plumbing(g) {
  tube(g,pvc,[[8,175,pumpZ],[8,224,pumpZ],[8,224,45]],17.9)
  cyl(g,pvc,8,186,pumpZ,19.1,20)
  cyl(g,socket,8,224,56,19,15,'z')
  // Air intake from the head of the column to the grated pump inlet.
  tube(g,pvc,[[75,113,pumpZ],[75,149,pumpZ],[111,179,47],[111,813,47],[105,813,13]],6.6)
  for(const y of [238,518,765]){
    cyl(g,white,111,y,47,9,8)
    box(g,white,101,y,36,10,8,30,2).rotation.y=.67
    cyl(g,metal,110,y,55,2.5,3,'z',1,6)
  }
  tube(g,pvc,[[-12,582,34],[-12,582,70],[-12,457,70]],8.5)
  cyl(g,pvc,-12,467,70,9,20)
  cyl(g,ink,-12,456.6,70,7.1,1)
  cyl(g,trim,-12,525,70,11,8)
  box(g,trim,-12,525,55,10,8,24,2)
}

// The collector is transparent around a tapered foam riser and a green deflector.
function collector(g,animate) {
  const bowl=group(g,X,610,Z)
  const acrylic=transparent(0xa2e2ef,.15)
  const cone=transparent(0x92cbd1,.22)
  function sleeve(rTop,rBase,height,y,material) {
    return mesh(bowl,new T.CylinderGeometry(rTop,rBase,height,80,1,true),material,0,y,0)
  }
  function ring(r,y,wire,c) {
    mesh(bowl,new T.TorusGeometry(r,wire,8,80),c,0,y,0).rotation.x=Math.PI/2
  }
  cyl(bowl,trim,0,-2,0,R+2,9,'y',1,80)
  sleeve(R,R,211,109,acrylic).renderOrder=4
  ring(R-.5,5,2.5,transparent(0xadd4d9,.82))
  ring(R,211,2.4,transparent(0xbcecf2,.77))
  sleeve(31,87,84,48,cone)
  sleeve(31,31,83,131,cone)
  ring(87,6,2.3,white)
  ring(31,89,1.7,transparent(0xe5fbff,.79))
  cyl(bowl,trim,0,107,0,35,18,'y',.86,56)
  cyl(bowl,towerFinish,0,141,0,29,62,'y',1,56)
  cyl(bowl,trim,0,191,0,63,46,'y',1,64)
  cyl(bowl,trim,0,169,0,64,4,'y',1,64)
  cyl(bowl,towerFinish,0,225,0,R+4,26,'y',1,80)
  cyl(bowl,trim,0,spec.height-610-1.5,0,R+2,3,'y',1,80)
  ring(R+2,213,2,trim)
  const gloss=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.29,depthWrite:false})
  for(const [start,span] of [[-.99,.034],[-.896,.078],[1.28,.087],[1.442,.018]]){
    const shine=mesh(bowl,new T.CylinderGeometry(100.3,100.3,202,8,1,true,start,span),gloss,0,109,0)
    shine.renderOrder=5
  }
  const micro=bubbles(bowl,1050,2.85)
  const froth=bubbles(bowl,930,3.22)
  const pool=transparent(0xb9812e,.56)
  const liquid=mesh(bowl,new T.RingGeometry(81,97,80),pool,0,7,0)
  liquid.rotation.x=-Math.PI/2
  animate(s=>{
    if(!g.visible||!g.parent.parent.visible)return
    const level=s.foam,t=s.elapsed
    // Foam reaches the outer cup only after filling the inner riser.
    const spill=s.skimmer?Math.max(0,(level-.75)*4):level
    liquid.visible=spill>.01
    liquid.position.y=6+spill*9
    micro(Math.round(1050*level),(o,i)=>{
      const f=(rand(i+160)+t*(.36+rand(i+41)*.35))%1
      const y=8+f*157*level
      const radius=Math.max(22,81-.68*(y-6))*Math.sqrt(rand(i+301))
      const a=i*2.4+t*.97+.12*Math.sin(13*f+i)
      o.position.set(radius*Math.cos(a),y,radius*Math.sin(a))
      o.scale.setScalar(.3+rand(i+115)*.9)
    })
    froth(Math.round(930*spill),(o,i)=>{
      const f=(t*(.36+.17*rand(i+901))+rand(i+803))%1
      const a=i*2.4+t*.16
      const r=60+Math.min(1,f*1.66)*29+11*(rand(i+43)-.5)
      const fall=Math.min(1,Math.max(0,(f-.15)*2.25))
      const y=165+8*Math.sin(Math.PI*fall)-fall*fall*147
      const h=s.skimmer?Math.max(y,165-spill*147):y*level
      o.position.set(r*Math.cos(a),Math.max(7+spill*9,h)+5*rand(i+17),r*Math.sin(a))
      o.scale.setScalar(.42+.9*rand(i+7))
    })
  })
}

export const skimmerNotes={
  body:[
    ['Cốc thu bọt',-1,.14,3,708,45],['Van xả',-1,.76,-108,260,56],
    ['Ống xả DC9',1,.34,...mouth],['Bơm lắng',1,.79,(sumpTank.x+sumpTank.width/3-skimmerPos.x)/mm,116,64]
  ],
  device:[
    ['Cốc thu bọt',-1,.1,2,707,42],['Van xả',-1,.71,-108,260,56],
    ['Ống hút khí',1,.27,111,514,47],['Bộ điều khiển',-1,.52,-10,377,98],
    ['Bơm Atman 10000',1,.87,7,72,147]
  ],
  pump:[
    ['Khớp nối',-1,.15,8,143,129],['Thân bơm',-1,.73,-71,75,149],
    ['Lồng hút',1,.42,121,97,131],['Cánh bơm',1,.78,79,73,118]
  ],
  valve:[['Xả vào bể lắng',1,.14,...mouth],['Tay van',-1,.48,-108,260,57],['Co nối thân máy',-1,.88,-55,109,-5]],
  cup:[['Nắp cốc',-1,.13,7,837,21],['Phễu thu',-1,.73,2,658,-8],['Cổ thu bọt',1,.45,59,751,-42]]
}

export function buildSkimmer(parent,tank,animate,withPump=true,withValve=true,connected=true) {
  const device=group(parent,skimmerPos.x-skimmerTank.x,skimmerTank.base,skimmerPos.z-skimmerTank.z)
  device.scale.setScalar(mm)
  const body=group(device), pump=group(device), valve=group(device), cup=group(device)
  mountingPlate(body)
  cyl(body,towerFinish,X,311,Z,R,596,'y',1,96)
  cyl(body,trim,X,20,Z,R+2,13,'y',1,96)
  if(withPump){
    plumbing(pump)
    atman(pump,animate)
  }
  const flow=group(parent)
  flow.position.copy(device.position)
  flow.scale.copy(device.scale)
  const {handle,landing}=withValve?returnValve(valve,flow,animate,connected):{}
  collector(cup,animate)
  const parts={device,pump,valve,cup}
  function show(mode){
    flow.visible=mode==='body'||mode==='valve'
    tank.visible=mode==='body'
    body.visible=tank.visible||mode==='device'
    for(const part of [pump,valve,cup]) part.visible=body.visible||part===parts[mode]
  }
  return {parts,show,handle,landing,flow}
}
