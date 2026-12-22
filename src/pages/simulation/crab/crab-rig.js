import * as T from 'three'
import { blend, feet } from './crab-pose.js'
import { limbTint } from './crab-material.js'

const V = (x,y,z) => new T.Vector3(x,y,z)
const up = V(0,1,0)
const rampStart=16.276, rampSlope=27.17/(162.437-rampStart)
function group(parent,x=0,y=0,z=0){
  const node=new T.Group()
  node.position.set(x,y,z)
  parent.add(node)
  return node
}

const eyeBlack=0x170f0a
export const limbShapes=new Set(['merus','shin','carpus','toe','socket','arm','wrist','coxa','maxilliped','palp'])
const direction=V(),start=V(),finish=V()
const across=V(),normal=V(),basis=new T.Matrix4()

function aim(object,ax,ay,az,bx,by,bz){
  direction.set(bx-ax,by-ay,bz-az)
  object.position.set(ax,ay,az)
  object.scale.y=direction.length()
  object.quaternion.setFromUnitVectors(up,direction.normalize())
}

// One articulated skeleton supplies transforms for every animal in a view.
// The repeated segments are submitted as instances, including the claws.
export function skeleton(detail){
  const root=new T.Group(),parts=[],joints=[]
  const body=group(root),back=group(body),belly=group(body)
  function part(parent,kind,tint=0xffffff,x=0,y=0,z=0){
    const node=new T.Object3D()
    node.position.set(x,y,z)
    node.kind=kind
    node.pigment=new T.Color(tint)
    const shellTone=kind==='shell'||kind==='flipper'||kind==='paddle'
    node.tintWeight=shellTone?1:kind==='palm'?.28:limbShapes.has(kind)?limbTint:0
    if(kind==='coxa'||kind==='maxilliped'||kind==='palp')node.tintWeight=.09
    parts.push(node)
    parent.add(node)
    return node
  }
  function oval(parent,tint,x,y,z,w,h,d){
    const o=part(parent,'bead',tint,x,y,z)
    o.scale.set(w,h,d)
    return o
  }
  function link(parent,kind,w,d=w){
    const o=part(parent,kind)
    o.scale.set(w,1,d)
    return o
  }
  function spine(parent,a,b,width,kind='spike'){
    const o=link(parent,kind,width,width*.85)
    aim(o,...a,...b)
    return o
  }
  function scute(parent,tint,x,y,z,w,h,d){
    const o=part(parent,'scute',tint,x,y,z)
    o.scale.set(w,h,d)
    return o
  }
  part(back,'shell')
  part(back,'cheeks')
  part(belly,'thorax')
  part(belly,'sternum')
  part(belly,'apron')
  // Dark membrane seen between the paired mouth plates.
  scute(belly,0x402511,0,-7.55,34.58,3.39,9.52,2.32).rotation.x=1.047
  for(const side of [-1,1]){
    const edge=group(back),base=group(belly),legSide=group(root)
    base.scale.x=edge.scale.x=legSide.scale.x=side
    oval(edge,0x281e0d,19.7,4.89,36.74,4.36,3.63,4.42)
    const eye=group(edge,16.7,3.35,34.35)
    spine(eye,[-.7,0,-2],[4.36,4.52,7.15],3.01,'carpus')
    oval(eye,0x332c18,3.8,3.9,5.87,2.67,2.97,3.47)
    oval(eye,0x56452a,4.49,4.94,7.64,2.33,2.15,2.19)
    oval(eye,eyeBlack,4.79,5.96,8.83,2.07,2.56,2.27)
    if(detail)oval(eye,0xfff6d4,4.39,7.46,10.49,.42,.39,.31)
    const mouth=group(base,5.78,-6.35,33.25)
    const antenna=group(base,11.63,1,37.5)
    // The broad plates part around the food. The narrower outer guards
    // stay on the chest, while the golden palps follow the mouth.
    const jaw=part(mouth,'maxilliped',0xffffff,-.34,-7.05,-10.78)
    jaw.scale.set(5.25,23.38,5.21)
    jaw.rotation.set(1.047,-.005,-.102)
    const guard=part(base,'maxilliped',0xfff8e9,12.05,-14.46,22.74)
    guard.scale.set(2.15,22.11,4.29)
    guard.rotation.set(1.039,.038,-.028)
    scute(mouth,0xf1d69a,-1.61,3.06,8.38,3.09,2.01,2.36).rotation.z=-.19
    const lip=part(mouth,'palp',0xffffff,-5.57,-6.3,3.31)
    lip.rotation.z=-.242
    if(detail){
      scute(mouth,0xbe9554,3.81,3.29,7.83,3.24,2.11,2.14).rotation.z=-.58
      // Rows of fine setae grow out of the curved lip, not the jaw hinge.
      for(let i=0;i<36;i++){
        const y=1.19+6.55*i/35,z=y*(1.766-.114*y)
        const reach=1.35+.265*Math.cos(i*15)+.071*y
        spine(lip,[.22,y,z],[reach,y-.77,z+.8],.096).pigment.setHex(0x834825)
      }
      spine(antenna,[0,0,0],[2.5,3.6,6.3],1.16)
      const feeler=[[2.25,3.42,6],[4,5.6,10],[6.6,6.97,14],[9.51,7.11,18]]
      for(let i=1;i<feeler.length;i++){
        const segment=spine(antenna,feeler[i-1],feeler[i],.36-i*.075,'plate')
        segment.pigment.setHex(0x70431f)
      }
    }
    joints.push((pose,t)=>{
      eye.rotation.x=.087*Math.sin(t*2.7+side)
      eye.rotation.y=.134*Math.cos(t*1.9+side)
      antenna.rotation.set(.14*Math.sin(t*1.57+side),.18*Math.cos(t*2.14+side),0)
      const chew=Math.sin(14*t+side*.37)
      const eating=pose.eating?blend(.33,.56,pose.meal)*(1-blend(.76,.96,pose.meal)):0
      mouth.rotation.z=.027*chew+eating*(.063+.078*chew)
      mouth.rotation.x=.021*chew+eating*.062*Math.sin(14*t+.76)
    })
    for(let pair=0;pair<4;pair++)makeLeg(legSide,side,pair)
    makeClaw(legSide,side)
  }

  // Orient the flattened section along the dorsal side of each segment.
  function limb(node,a,b){
    aim(node,a.x,a.y,a.z,b.x,b.y,b.z)
    across.crossVectors(direction,up).normalize()
    normal.crossVectors(across,direction)
    node.quaternion.setFromRotationMatrix(basis.makeBasis(across,direction,normal))
  }

  // Resolve the two rigid links in the plane through the requested pole.
  // The pole fixes which side of the line between the sockets the bend is on.
  const axis=V(),bend=V(),from=V(),to=V()
  function hinge(a,b,L,M,pole,out){
    axis.subVectors(b,a)
    const span=axis.length()
    axis.divideScalar(span)
    const run=(span*span+L*L-M*M)/(2*span)
    bend.copy(pole).addScaledVector(axis,-axis.dot(pole)).normalize()
    out.copy(a).addScaledVector(axis,run).addScaledVector(bend,Math.sqrt(Math.max(0,L*L-run*run)))
  }

  // A rim on the previous segment cups a recessed, flexible membrane.
  // Its axis bisects the angle between the plates as they fold together.
  function socket(node,a,p,b,radius){
    from.subVectors(p,a).normalize()
    to.subVectors(b,p).normalize().add(from).setLength(radius)
    from.copy(p).sub(to)
    to.add(p)
    limb(node,from,to)
  }

  // The wet face of the CAD floor rises towards the door from
  // (Z,Y) = (16.276,0) to (162.437,27.170) mm in box coordinates.
  // Return the rise in the animal's own units, accounting for yaw and size.
  function floorRise(side,x,z){
    const yaw=root.rotation.y,size=root.scale.x
    const depth=root.position.z+size*(z*Math.cos(yaw)-side*x*Math.sin(yaw))
    return Math.max(0,depth-rampStart)*rampSlope/size
  }

  // The swimming feet sweep freely. Each rigid link pitches towards a
  // target height and turns in the plane of the floor around its hinge.
  function sweepLink(out,origin,length,height,angle){
    const run=Math.sqrt(length*length-(height-origin.y)**2)
    out.set(origin.x+run*Math.cos(angle),height,origin.z-run*Math.sin(angle))
  }

  function makeLeg(parent,side,pair){
    const swim=pair===3
    const [tx,tz]=feet[pair]
    // Hip (X,Z), ankle (X,Y,Z) at rest, link lengths (mm), knee pole.
    // The front and rear pairs fan out around a more upright middle leg.
    const [hx,hz,ax,ay,az,L,B,C,lean]=[
      [40,4,94,12.65,28,33,14.1,19.9,-.16],
      [38,-8,102,13.3,-7.5,36.4,14.8,21.6,.025],
      [32,-20,86,12.2,-41,33.5,14,20,.22],
      [24,-30,0,0,0,27.4,10,21.2,0]
    ][pair]
    const toeLength=swim?28.3:Math.hypot(ax-tx,ay,az-tz)
    const upper=link(parent,'merus',swim?5.6:3.97,swim?4.1:3.72)
    const carpus=link(parent,'carpus',swim?4.9:3.39,swim?3.58:3.11)
    const lower=link(parent,swim?'flipper':'shin',swim?7.55:2.86,swim?2.56:2.48)
    const toe=link(parent,swim?'paddle':'toe',swim?7.86:1.88,swim?1.55:1.58)
    const socketPlate=link(parent,'coxa',swim?5.7:6.5,5.09)
    const base=link(parent,'socket',5.54,4.6)
    const knee=link(parent,'socket',swim?4.64:3.05,swim?3.94:2.87)
    const knuckle=link(parent,'socket',swim?4.04:2.72,swim?3.07:2.39)
    const ankle=link(parent,'socket',swim?3.47:1.95,swim?1.61:1.74)
    const hip=V(hx,0,hz),end=V(),k=V(),a=V(),c=V(),pole=V()
    const rootAnchor=V([19,20,18,14][pair],0,[.96,-8.91,-19.1,-30][pair])
    joints.push((pose,t,y,shell)=>{
      const sweep=swim&&!shell?Math.sin(t*1.64+side*1.33)*pose.speed:0
      hip.y=y-5.8+side*hx*body.rotation.z
      rootAnchor.y=y-10.35+side*rootAnchor.x*body.rotation.z
      limb(socketPlate,rootAnchor,hip)
      if(swim){
        const tuck=shell?.15:.23*pose.retreat
        sweepLink(k,hip,L,14.5,.115+.06*sweep+tuck)
        sweepLink(c,k,B,11.4,.98+.14*sweep+tuck)
        sweepLink(a,c,C,6.5+.82*sweep,1.55+.179*sweep+tuck)
        sweepLink(end,a,toeLength,3.9+sweep,2.69+.17*sweep)
      }else{
        const foot=pose.foot(side,pair),h=shell?0:foot.lift
        const fold=shell?.78:1-.12*Math.sin(pose.retreat*Math.PI)-[.14,.25,.225][pair]*pose.retreat
        end.set(foot.x*fold,h+.04,foot.z*fold)
        if(pose.inBox&&!shell)end.y+=floorRise(side,end.x,end.z)
        // Rock over the planted tip and tuck it under the shin on recovery.
        a.set(ax-tx-.58*(foot.x-tx),ay-.49*h,az-tz-.48*(foot.z-tz)).setLength(toeLength).add(end)
        const flex=.245+.043*h+.014*(foot.x-tx)
        const distal=Math.sqrt(B*B+C*C+2*B*C*Math.cos(flex))
        if(hip.distanceTo(a)>L+distal-1.4){
          pole.subVectors(a,end)
          hinge(hip,end,L+distal-1.4,toeLength,pole,a)
        }
        pole.set(0,1,lean)
        hinge(hip,a,L,distal,pole,k)
        pole.set(0,1,lean*1.45)
        hinge(k,a,B,C,pole,c)
      }
      limb(upper,hip,k)
      limb(carpus,k,c)
      limb(lower,c,a)
      limb(toe,a,end)
      if(swim)toe.rotateY(.135*sweep)
      socket(base,rootAnchor,hip,k,6.5)
      socket(knee,hip,k,c,swim?3.48:2.97)
      socket(knuckle,k,c,a,swim?3.17:2.44)
      socket(ankle,c,a,end,swim?3.37:1.77)
    })
  }

  function makeClaw(parent,side){
    const socketPlate=link(parent,'coxa',6.87,5.71)
    const armSocket=link(parent,'socket',7.13,5.88)
    const rootAnchor=V(17.7,0,11.9)
    const arm=link(parent,'arm',10.62,9.11)
    const wrist=link(parent,'wrist',10.9,10.47)
    const elbow=link(parent,'socket',8.65,7.95)
    const hingePlate=link(parent,'socket',8.7,8.26)
    const claw=group(parent)
    part(claw,'palm').rotation.z=Math.PI/2
    const moving=group(claw,-32.5,5.64,0)
    part(moving,'thumb').rotation.z=Math.PI/2
    if(detail){
      // Spurs grow out of the upper rim of the carpus and the heel of the palm.
      spine(wrist,[-.66,.64,.59],[-1.38,.91,1.13],.26)
      spine(wrist,[-.28,.4,1.04],[-.59,.48,1.56],.195)
      spine(arm,[-.66,.73,.39],[-1.16,.81,.87],.19)
      spine(arm,[-.63,.55,.61],[-1.15,.62,1.06],.16)
      // The two rows of crushing teeth are staggered. Their bases sit
      // within the opposing ridges, with the smaller teeth toward the tip.
      for(const [d,y,height,r] of [
        [36.7,-3.87,2.36,3.05],[41.6,-5.36,.78,2.79],[46.3,-5.94,-.54,2.25],
        [50.25,-6.18,-1.97,1.88],[53.6,-6.27,-2.41,1.58],[56.5,-6.46,-3.33,1.21],
        [58.72,-6.21,-3.86,.91],[60.31,-5.54,-3.95,.67]
      ])spine(claw,[-d,y,0],[-d-.68,height,0],r,'tooth')
      for(const [d,y,depth,r] of [
        [6.5,.25,-4.57,2.51],[11.68,.54,-3.62,2.19],[15.94,.49,-3.09,1.73],
        [19.6,.67,-2.41,1.58],[22.37,.43,-2.14,1.23],[24.71,.2,-2.51,.99],[26.37,-.86,-2.99,.78]
      ])spine(moving,[-d,y,0],[-d-.32,depth,0],r,'tooth')
      for(const z of [-2.75,2.75])spine(claw,[-26,10.2,z],[-29.8,16.33,z-.77],2.20)
      spine(claw,[-7.8,8.63,3.1],[-5.82,14.75,3.12],2.14)
    }
    // Lower edge of the palm and fixed finger in claw-local millimetres.
    const pads=[V(-24,-13.1,6.5),V(-34,-12.55,5.5),V(-45,-10.6,3),V(-57,-7.9,1.4)]
    const shoulder=V(36,0,11),joint=V(),pole=V(1,-.3,-.57),heel=V()
    joints.push((pose,t,y,shell)=>{
      const {meal,speed,traits}=pose
      const major=side===traits.major
      const size=major?1.08:1.017
      claw.scale.set(size,size*(major?1.04:.94),size)
      const wave=Math.sin(1.29*t+side*1.7)*speed
      const take=!shell&&!major&&pose.eating
      const close=take?blend(.2,.30,meal)*(1-blend(.64,.76,meal)):0
      const carry=take?blend(.31,.55,meal)*(1-blend(.71,.94,meal)):0
      const reach=take?blend(.032,.19,meal)*(1-blend(.31,.55,meal)):0
      const tuck=pose.retreat*(shell?1:.52)
      const extend=(1-Math.cos(1.06*t+side*1.5))*.5*speed
      const wx=69.85+1.58*extend-3.35*reach-9.12*carry
      const wy=y-1.12+1.62*wave+1.56*extend-.53*reach+1.25*carry
      const wz=46+1.78*wave+3.8*extend+3.6*reach-14.25*carry-7*tuck
      shoulder.y=y-9.6+side*shoulder.x*body.rotation.z
      rootAnchor.y=y-10.51+side*rootAnchor.x*body.rotation.z
      limb(socketPlate,rootAnchor,shoulder)
      claw.position.set(wx,wy,wz)
      const roll=.621-.218*extend-.081*reach-.226*carry
      const turn=.516+.12*extend-.272*carry-.075*reach-.067*tuck
      claw.rotation.set(roll,turn,.257+.032*wave+.055*reach-.155*carry-.072*tuck,'YXZ')
      // Lift the wrist as a unit, then solve the elbow at the new height.
      // Food, teeth and both fingers all follow the same joint.
      if(pose.inBox&&!shell){
        let lift=0
        for(const pad of pads){
          heel.copy(pad).multiply(claw.scale).applyQuaternion(claw.quaternion).add(claw.position)
          lift=Math.max(lift,floorRise(side,heel.x,heel.z)-heel.y)
        }
        claw.position.y+=lift
      }
      hinge(shoulder,claw.position,42,26,pole,joint)
      socket(armSocket,rootAnchor,shoulder,joint,6.77)
      limb(arm,shoulder,joint)
      limb(wrist,joint,claw.position)
      socket(elbow,shoulder,joint,claw.position,6.21)
      heel.set(-10,0,0).applyQuaternion(claw.quaternion).add(claw.position)
      socket(hingePlate,joint,claw.position,heel,6.05)
      // Rotate only the movable finger. Leave a pellet-sized gap until
      // the mouth takes the food, then relax the grip on the way back.
      const open=blend(-.7,.94,Math.sin(1.73*t+side*1.2)+.32*Math.sin(t*3.4+side))
      const idle=.027-(.061+.229*open)*speed
      moving.rotation.z=idle+(-.255-idle)*(reach+carry)
      moving.rotation.z+=(-.046-moving.rotation.z)*close
      if(take){
        finish.set(-54.1,.02,0).multiply(claw.scale).applyQuaternion(claw.quaternion).add(claw.position)
        finish.x*=side
      }
    })
  }

  const food=oval(root,0xf78c32,0,0,0,3.9,3.5,5)
  function poseAnimal(pose,elapsed,shell){
    const {x,z,yaw,phase,molt,meal,eating,retreat,stage,traits}=pose
    const t=shell?phase:elapsed+phase
    const breathe=Math.sin(3.8*t)*.51
    const pulse=Math.sin(molt*Math.PI)*Math.sin(molt*38)
    const y=shell?21.8:24.6+pose.speed*1.5+breathe+pulse*1.82-.73*pose.roll**2
    // Unlike the live crab, the rigid shell rests as one piece on the slope.
    const onRamp=shell&&pose.inBox&&pose.shed.z>rampStart
    root.position.set(shell?pose.shed.x:x,.65+(onRamp?(pose.shed.z-rampStart)*rampSlope:0),shell?pose.shed.z:z)
    root.scale.setScalar(traits.scale)
    root.rotation.set(onRamp?-Math.atan(rampSlope):0,shell?Math.PI-.042*retreat:yaw,0)
    body.position.y=y
    body.rotation.z=shell?0:.006*Math.sin(3*t)+.021*pose.roll
    // The discarded carapace hinges at the front, exposing the empty chest.
    back.rotation.x=shell?1.02*blend(.03,.32,molt):0
    back.position.y=2.4+34*Math.sin(back.rotation.x)
    back.position.z=34*(1-Math.cos(back.rotation.x))
    for(const poseJoint of joints)poseJoint(pose,t,y,shell)
    food.visible=!shell&&eating&&meal<.8
    if(food.visible){
      start.set(-traits.major*15,74-65*blend(0,.205,meal),62)
      food.position.copy(start).lerp(finish,blend(.16,.24,meal))
      food.position.lerp(start.set(0,y-6,38),blend(.55,.68,meal))
      food.scale.setScalar(3.78*(1-blend(.64,.81,meal)))
    }
    root.updateMatrixWorld(true)
    return stage==='premolt'?0xb5a581:0xffffff
  }
  // Negative determinants would turn the mirrored side inside out.
  // Compensate along each cross-section's own plane of symmetry.
  for(const node of parts){
    let sign=1
    for(let p=node;p;p=p.parent)sign*=p.scale.x
    node.mirrored=sign<0
    node.exuvia=node.pigment.getHex()!==eyeBlack&&node.pigment.getHex()!==0xfff6d4
  }
  return {parts,poseAnimal,food}
}
