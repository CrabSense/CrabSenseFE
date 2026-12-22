// The times here choreograph a visual demonstration, not a biological clock.
// Nominal dimensions of the shell in the reference sheet (millimetres).
// Measurements and colours are simulated, stable across camera changes.
export const REFERENCE_WIDTH=120
const widths=[114,119,125,117,110,122,115,120,113,124,118,127,112,130,116]
const shades=[0x928962,0x9a774f,0x868469,0xb59061,0x969264,0xa3895b,0x7a7e61,0x8e8159,
  0xafa273,0x7d8c73,0x927553,0x787964,0xab9775,0x958c5e,0x947455]
export function crabTraits(id){
  const width=widths[id%widths.length]
  return {width,scale:width/REFERENCE_WIDTH,pigment:shades[id%shades.length],
    seed:(.381966*id+.37)%1,major:id%3===0?1:-1}
}

export const MOLT_SECONDS=10
export const MEAL_SECONDS=6
export const stages={healthy:'Khỏe',premolt:'Sắp lột',molting:'Đang lột',soft:'Cua mềm'}
function healthyCrab(id,generation=0){
  return {id,generation,traits:crabTraits(id+generation*7),
    stage:'healthy',started:0,meal:null,rested:0,cleared:false}
}
export const newCrabs=count=>Array.from({length:count},(_,id)=>healthyCrab(id))
export const replacementFor=crab=>healthyCrab(crab.id,crab.generation+1)

export function restockBox(s,index){
  const crab=s.crabs[index]
  if(!crab?.harvested||s.paused)return
  // Begin the walk at the same pose as the animal lowered into the box.
  s.crabs[index]={...replacementFor(crab),started:s.elapsed,rested:s.elapsed}
  s.pendingReferences.set(index,s.crabs[index])
}

export function setCrabStage(s,index,stage){
  const crab=s.crabs[index]
  if(!crab||crab.harvested||s.paused||!Object.hasOwn(stages,stage))return
  crab.stage=stage
  crab.started=s.elapsed
  crab.meal=null
  crab.rested=0
  crab.cleared=false
}

export function clearShell(s,index){
  const crab=s.crabs[index]
  if(crab&&!s.paused&&crabActivity(crab,s.elapsed).molt===1)crab.cleared=true
}

export function feedCrab(s,index){
  const crab=s.crabs[index]
  if(!crab||crab.harvested||s.paused||crab.stage!=='healthy'||crabActivity(crab,s.elapsed).eating)return
  if(crab.meal!==null)crab.rested+=MEAL_SECONDS-BRAKE
  crab.meal=s.elapsed
}

export function crabActivity(crab,time){
  const molt=crab.stage==='molting'?Math.min(1,(time-crab.started)/MOLT_SECONDS):0
  const stage=molt>=1?'soft':crab.stage
  const meal=crab.meal===null?1:Math.min(1,(time-crab.meal)/MEAL_SECONDS)
  return {stage,molt,meal,eating:meal<1,shell:molt>0&&!crab.cleared}
}

const smooth=x=>x*x*(3-2*x)
export const blend=(a,b,x)=>smooth(Math.max(0,Math.min(1,(x-a)/(b-a))))

// Resting toe positions on one side of a 120 mm crab, measured from the
// centre of the carapace. X is outboard, +Z toward the claws.
export const feet=[[88,42],[98,1],[78,-56],[42,-73]]
const BRAKE=.92
// Integral of 1 - smoothstep. Pause at the current spot to eat, then
// accelerate from the same point without skipping a step on the next meal.
function walkTime(crab,time){
  const t=time-crab.rested
  if(crab.meal===null)return t
  const elapsed=time-crab.meal
  if(elapsed>=MEAL_SECONDS)return t-MEAL_SECONDS+BRAKE
  const ramp=x=>x-x**3+.5*x**4
  const remaining=MEAL_SECONDS-elapsed
  const advance=elapsed<BRAKE?ramp(elapsed/BRAKE)
    :remaining<BRAKE?1-ramp(remaining/BRAKE):.5
  return t-elapsed+BRAKE*advance
}

export function crabPose(crab,time,inBox=true){
  const action=crabActivity(crab,time)
  const {stage,molt,meal,eating}=action
  const {traits}=crab
  const {scale}=traits
  const phase=crab.id*2.39
  const stride=.69+.062*Math.sin(phase)
  const clock=(walkTime(crab,time)+phase)/stride
  const retreat=blend(.18,.92,molt)
  const still=eating?blend(0,BRAKE,meal*MEAL_SECONDS)*blend(0,BRAKE,(1-meal)*MEAL_SECONDS):0
  const speed=stage==='healthy'?1-still:stage==='premolt'?.12:0

  // Walk in short bouts. Turn gently at the ends, with no stepping in
  // place during a pause. Larger animals need room beside the standpipe.
  // Stand on the flat part of the tray, just right of the overflow pipe.
  // The isolated model has a flat studio floor and keeps its own framing.
  const cx=inBox?17:9,cz=inBox?-38:42
  const travel=inBox?11+60*(1-scale):14+29*(1-scale)
  function path(step){
    const u=step/9-Math.floor(step/9)
    const course=2*(blend(0,.36,u)-blend(.5,.86,u))-1
    const turn=Math.sin(3.1*course+.47*phase)
    return {x:cx+travel*course,z:cz+3.3*course+1.35*turn,yaw:.068*turn+.014*course}
  }
  // Make space behind the swimmer as the empty shell moves forward.
  const rest=inBox?{x:cx,z:cz-26*retreat,yaw:0}:{x:6,z:39-47*retreat,yaw:0}
  const shed={x:rest.x,z:inBox?cz+42*retreat:39+34*retreat}
  const {x,z,yaw}=stage==='healthy'?path(clock):rest
  const cos=Math.cos(yaw),sin=Math.sin(yaw)
  const effort=Math.min(1,Math.abs(path(clock+.5).x-path(clock-.5).x)/11)
  const roll=stage==='healthy'?speed*effort*Math.sin(Math.PI*2*(clock+.12)):0

  function foot(side,pair){
    const [tx,tz]=feet[pair]
    if(stage!=='healthy'||pair===3)return {x:tx,z:tz,lift:0,shift:0}
    // Opposite tripods transfer weight with a slight delay from rear to front.
    const cycle=clock+[0,.47,.065][pair]+(side<0?.5:0)
    const u=cycle-Math.floor(cycle)
    const plant=clock-u+.3
    function target(step){
      const p=path(step),c=Math.cos(p.yaw),s=Math.sin(p.yaw)
      return {x:p.x+scale*(side*tx*c+tz*s),z:p.z+scale*(tz*c-side*tx*s)}
    }
    const a=target(plant),b=target(plant+1)
    const distance=Math.hypot(b.x-a.x,b.z-a.z)
    const swing=blend(.60,1,u)
    const lift=Math.min(7.1,.54*distance/scale)*Math.sin(Math.PI*swing)*speed
    const dx=a.x+(b.x-a.x)*swing-x,dz=a.z+(b.z-a.z)*swing-z
    // Invert the whole body transform, including yaw and individual scale.
    // A planted toe stays put on the floor while the shoulder passes it.
    return {x:side*(cos*dx-sin*dz)/scale-.24*lift,z:(sin*dx+cos*dz)/scale,
      lift,shift:dx-side*tx*scale}
  }
  return {...action,x,z,yaw,phase,foot,retreat,speed,traits,roll,inBox,shed}
}
