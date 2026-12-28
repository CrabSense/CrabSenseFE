import { cm, drumSpec as d, drumPos } from './layout.mjs'

// Drum coordinates in centimetres. The installed machine faces the rack,
// so local +X is left in the aisle view, and +Z is towards the rear wall.
export const gutter={z:4.5,y:27,exit:-42,speed:45,fall:.14,slope:.057}
export const pit={x:66,z:37.4,width:42,depth:36,height:45,wall:1,tip:-4}
export const opening={
  x:drumPos.x-pit.x*cm,z:drumPos.z-pit.z*cm,width:pit.width*cm,depth:pit.depth*cm
}
export const pitFloor=pit.wall-pit.height
const area=(pit.width-2*pit.wall)*(pit.depth-2*pit.wall)
export const pitCapacity=-pitFloor*area/1000
export const pitLevel=s=>pitFloor+s.effluent.liters*1000/area

// Two long sweeps skirt the inlet Y and take the run behind the housing.
// The last arc rolls the sloping run into the vertical penetration.
const r=6.6,downRadius=8,grade=.09
const pitch=Math.atan(grade),rise=Math.sin(pitch),run=Math.cos(pitch)
const a=r*Math.PI/2,b=a+pit.z-gutter.z-2*r,c=b+a
const cornerX=pit.x-downRadius*(1-rise)
const straight=(c+cornerX-gutter.exit)/run
const dropY=gutter.y-rise*straight-downRadius*run
const vertical=straight+downRadius*(Math.PI/2-pitch)
export const pipeLength=vertical+dropY-pit.tip
export const bends=[0,a/run,b/run,c/run,straight,vertical,pipeLength]

// Centreline and a local cross-section. The water runs on the lower wall
// before becoming a centred jet in the downpipe.
export function pipePoint(p,distance,side=0,low=0){
  const u=distance*run
  let x=gutter.exit,y=gutter.y-distance*rise,z=gutter.z
  if(distance<straight){
    let turn
    if(u<a){
      turn=u/r
      x-=r*Math.sin(turn)
      z+=r*(1-Math.cos(turn))
    }else if(u<b){
      turn=Math.PI/2
      x-=r
      z+=r+u-a
    }else if(u<c){
      turn=Math.PI/2+(u-b)/r
      x-=r*Math.sin(turn)
      z+=r*(1-Math.cos(turn))+b-a
    }else{
      turn=Math.PI
      x+=u-c
      z=pit.z
    }
    return p.set(x+side*Math.sin(turn),y-low,z+side*Math.cos(turn))
  }
  if(distance<vertical){
    const angle=pitch+(distance-straight)/downRadius
    const offset=low*Math.cos(angle)
    return p.set(pit.x-downRadius+(downRadius-offset)*Math.sin(angle),
      dropY+(downRadius-offset)*Math.cos(angle),pit.z-side)
  }
  return p.set(pit.x,dropY-(distance-vertical),pit.z-side)
}

export function gutterPoint(p,x,offset=0){
  return p.set(x,gutter.y-d.pipeDiameter/2+1.55+Math.max(0,x-d.dividerX-.49)*gutter.slope,
    gutter.z+offset)
}

export const WASH_SECONDS=6
// Illustrative 0.5 L/s wash supply, separate from the recirculation loop.
const lps=.5
const chuteTime=x=>gutter.fall+(x-gutter.exit)/gutter.speed
export const firstWater=chuteTime(d.dividerX+.49)
export const lastWater=WASH_SECONDS+chuteTime(d.centerX+d.length/2-2)
export const pulseEnd=pulse=>lastWater-WASH_SECONDS+(pulse?.duration??WASH_SECONDS)
export const pipeSpeed=32
export const pipeTime=pipeLength/pipeSpeed
export const fallingDistance=t=>pipeSpeed*t+490.5*t*t
export function arrivalTime(s){
  const height=Math.max(0,pit.tip-pitLevel(s))
  return pipeTime+(Math.sqrt(pipeSpeed**2+1962*height)-pipeSpeed)/981
}

export function newEffluent(){
  return {pulses:[],previewTimes:[],liters:0,excess:0}
}

export function advanceEffluent(s){
  const tank=s.effluent
  if(!tank.pulses.length)return
  const delay=arrivalTime(s)
  for(const pulse of tank.pulses){
    const elapsed=s.elapsed-pulse.start-delay-firstWater
    // The distributed spray reaches the mouth over a slightly longer
    // interval than the wash itself. Integrate each rinse independently.
    const fraction=Math.max(0,Math.min(1,elapsed/(pulseEnd(pulse)-firstWater)))
    const delivered=fraction*(pulse.duration??WASH_SECONDS)*lps
    const volume=tank.liters+(delivered-pulse.delivered)
    tank.liters=Math.min(pitCapacity,volume)
    tank.excess+=Math.max(0,volume-pitCapacity)
    pulse.delivered=delivered
  }
  while(tank.pulses.length&&s.elapsed-tank.pulses[0].start>lastWater+delay+.6)
    tank.pulses.shift()
}
