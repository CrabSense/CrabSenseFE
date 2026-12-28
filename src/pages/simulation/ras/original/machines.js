import * as T from 'three'
import { group, mesh, paint, metal, steel, white, ink, graphite, led, red,
  box, cyl, ball, rod, pipe, contact, tau } from './geometry.js'
import { AIR } from './simulation.mjs'
import { supplySocket } from './aeration.js'
import { tub, pumpPos, pumpOrigin, pumpOutlet, socket27, sourceDrop34, liftPumpPos, airPos, airStand, airLine, stand } from './layout.mjs'

// The pump's moulded outlet narrows to meet the Ø34 tube at y=0.
function sourceOutlet(assembly){
  const r=sourceDrop34.outside/2, bore=sourceDrop34.inside/2
  const profile=[
    [40,-34],[44,-32],[44,-29],[40,-28],[40,-26],[44,-25],[44,-22],
    [40,-21],[40,-19],[44,-18],[44,-15],[40,-14],[r+6,-5],[r+6,-1],
    [r+5,0],[bore,0],[bore,-34],[40,-34]
  ].map(([radius,y])=>new T.Vector2(radius,y))
  const [x,y,z]=pumpOutlet
  const outlet=mesh(assembly,new T.LatheGeometry(profile,96),ink,x-pumpPos.x,y,z-pumpPos.z)
  outlet.scale.set(...socket27.scale)
  outlet.name='source-pump-outlet'
}

function pump({make,animate},transfer=false) {
  const pos=transfer?liftPumpPos:pumpPos
  const assembly=make(transfer?'liftPump':'pump',pos.x,0,pos.z)
  const g=group(assembly,0,pumpOrigin,0)
  if(transfer) g.rotation.y=Math.PI/2
  g.scale.setScalar(pos.scale)
  contact(assembly,0,0,transfer?.72:1.16,transfer?1.16:.78,tub.base+.006)
  box(g,ink,.1,.196,0,.91,.098,.551,.026)
  for (const x of [-.28,.464]) for (const z of [-.219,.219]) cyl(g,metal,x,.245,z,.027,.03)
  const y=.494
  cyl(g,ink,.244,y,0,.235,.612,'x')
  cyl(g,paint(0xc91d24,.26,.34),.233,y,0,.257,.457,'x')
  cyl(g,graphite,.49,y,0,.271,.078,'x')
  cyl(g,graphite,-.019,y,0,.276,.088,'x')
  for(let i=0;i<24;i++){
    const angle=tau*i/24
    const rib=box(g,red,.233,y+.251*Math.cos(angle),.251*Math.sin(angle),.438,.043,.018,.007)
    rib.rotation.x=angle
  }
  // Rounded, slotted intake guard and visible rotor behind the grille.
  cyl(g,ink,-.137,y,0,.266,.162,'x')
  const rotor=group(g,-.348,y,0)
  cyl(rotor,0x536777,0,0,0,.074,.155,'x')
  for(let i=0;i<6;i++){
    const arm=group(rotor)
    arm.rotation.x=tau*i/6
    box(arm,red,0,.134,0,.158,.185,.037,.01).rotation.z=.22
  }
  for(let j=-6;j<=6;j++) {
    const a=j*.039, reach=Math.sqrt(.273**2-a*a)
    const ring=mesh(g,new T.TorusGeometry(reach,.013,6,48),ink,-.252,y+a,0)
    ring.scale.x=1.14
    ring.rotation.x=Math.PI/2
  }
  box(g,graphite,-.251,y,.25,.107,.223,.021,.01)
  box(g,graphite,-.54,y,0,.032,.348,.056,.01)
  const stemTop=transfer?.8685:.834
  cyl(g,ink,-.17,(.6775+stemTop)/2,0,.097,stemTop-.6775)
  cyl(g,graphite,-.17,.804,0,.124,.06)
  if(transfer){
    for(let i=0;i<4;i++) cyl(g,ink,-.17,.86+i*.017,0,.107,.009)
  }else sourceOutlet(assembly)
  animate(s=>{
    rotor.rotation.x=-(transfer?(s.liftMotorMotion??s.liftMotion):s.motion)*14
  })
}

function aerator({make,animate}) {
  // This assembly sits directly on the two crossbars spanning the biofilter.
  const g=make('air',airPos.x,airPos.y,airPos.z)
  const {plateWidth:w,plateDepth:d,plateThickness:t}=airStand
  box(g,metal,0,-t/2,0,w,t,d,.012)
  box(g,graphite,0,.008,0,w-.058,.016,d-.052,.006)
  contact(g,0,0,1.19,.746,.017)
  // The tray bolts stay fixed. Both compressor sizes use the same slotted base.
  for(const x of [-1,1]) for(const z of [-1,1]){
    const bx=x*(w/2-.065), bz=z*airStand.halfD
    cyl(g,steel,bx,.021,bz,.035,.012)
    cyl(g,metal,bx,.037,bz,.025,.021,'y',1,6)
  }
  const mount=group(g,0,.016,0)
  const body=group(mount)
  const y=.336
  for(const sx of [-1,1]) for(const z of [-.176,.176]){
    const x=sx*.306
    box(mount,steel,x+sx*.06,.013,z,.22,.026,.122,.01)
    cyl(mount,ink,x,.058,z,.054,.071)
    box(mount,graphite,x,.134,z,.072,.113,.056)
    cyl(mount,graphite,sx*.422,.033,z,.039,.014)
    cyl(mount,metal,sx*.422,.056,z,.031,.034,'y',1,6)
    cyl(mount,steel,sx*.422,.077,z,.016,.009)
  }
  cyl(body,steel,0,y,0,.209,.64,'x')
  for(const x of [-.36,.36]){
    cyl(body,graphite,x,y,0,.218,.112,'x')
    cyl(body,ink,x*1.16,y,0,.178,.063,'x',.91)
    for(let i=0;i<6;i++) cyl(body,metal,x*1.17,y+.184*Math.sin(i*tau/6),.184*Math.cos(i*tau/6),.014,.016,'x',1,6)
    box(body,graphite,x*.82,.562,0,.064,.15,.133,.014)
  }
  for(let i=0;i<15;i++) cyl(body,metal,(i-7)*.041,y,0,.246,.019,'x',1,28)
  for(const z of [-.159,.159]) rod(body,metal,[-.423,.199,z],[.423,.199,z],.014)
  box(body,ink,0,.638,0,.65,.069,.133,.029)
  for(let i=0;i<8;i++) box(body,graphite,(i-3.5)*.048,.644,0,.011,.069,.134,.003)
  const brass=paint(0xd6a03a,.52,.34)
  cyl(body,brass,-.465,y,0,.054,.126,'x')
  // Fixed manifold and hose tail. Only the motor vibrates or changes size.
  const rail=group(g,0,airLine.manifoldY,airLine.manifoldZ)
  cyl(rail,brass,0,0,0,.03,.7,'x')
  supplySocket(rail,brass)
  const models=Object.keys(AIR).map(key=>{
    const outlets=group(rail)
    const size=key==='ACO-012A'?1:.84
    pipe(outlets,graphite,[[-.512*size,.016+y*size-airLine.manifoldY,-airLine.manifoldZ],
      [-.547,.20,-.118],[-.52,0,0],[-.344,0,0]],.034)
    const count=AIR[key].outlets
    for(let j=0;j<count;j++){
      const x=.583*(j/(count-1)-.5)
      cyl(outlets,brass,x,.04,0,.011,.072)
      cyl(outlets,graphite,x,.077,0,.009,.008)
    }
    return {outlets,size,key}
  })
  const light=ball(body,led,.374,.406,.2,.023)
  animate(s=>{
    for(const model of models){
      model.outlets.visible=model.key===s.model
      if(model.outlets.visible) mount.scale.setScalar(model.size)
    }
    body.position.y=s.air?Math.sin(s.elapsed*47)*.0024:0
    light.material=s.air?led:graphite
  })
}

export function machines(api) {
  if(api.pump) pump(api)
  if(api.liftPump) pump(api,true)
  if(api.air) aerator(api)
}

// Source support from CrabSenseRAS3D/public/farm.js. The controller is separate.
export function sourceStand(source){
  // Keep the gantry independent of the pump and leave the tank accessible at the front.
  const frame=group(source)
  const {halfW:a,halfD:b,shelf:y}=stand
  for(const x of [-a,a]){
    for(const z of [-b,b]){
      box(frame,steel,x,.046,z,.166,.092,stand.footDepth,.016)
      box(frame,metal,x,y/2,z,.078,y,.078)
      box(frame,steel,x,y-.131,z,.093,.171,.093,.007)
      for(const dy of [.116,.175]) cyl(frame,white,x,y-dy,z+.049,.013,.012,'z',1,8)
      box(frame,graphite,x,y-.019,z,.083,.035,.084)
      rod(frame,steel,[x,y-.413,z],[x,y-.094,z-Math.sign(z)*.33],.025)
    }
    box(frame,metal,x,y-.054,0,.082,.107,2*b)
    box(frame,steel,x,.165,0,.067,.063,2*b)
    box(frame,metal,x*.563,y-.038,0,.06,.076,2*b)
  }
  for(const z of [-b,b]){
    box(frame,metal,0,y-.054,z,2*a,.107,.082)
    box(frame,steel,0,y-.049,z+Math.sign(z)*.043,2*a-.1,.024,.009)
  }
  box(frame,steel,0,.164,-b,2*a,.065,.067)
  const {mountZ}=stand
  box(frame,metal,0,y-.035,mountZ+stand.mountHalfSpan,2*a,.07,.075)
  box(frame,white,0,y+.031,mountZ,1.817,.062,1.257,.022)
  box(frame,graphite,0,y+.072,mountZ,1.71,.022,1.12,.01)
  return frame
}
