import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { dosing, reagentColors } from "./twinModel.js";
import { xs, pumpMounts, valveMounts, collectorLayer } from "./routing.js";

// Dimensions in millimetres, with y = 0 at the inside bottom of the glass.
export const liquidHeight=58;
const firstLayer=1+Object.keys(pumpMounts).length+Object.keys(valveMounts).length;
const tau=Math.PI*2;
const wallVertex=`
  varying vec3 norm;
  void main(){
    norm=normalize(normalMatrix*normal);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
const wallFragment=`
  varying vec3 norm;
  void main(){
    vec3 n=normalize(norm);
    float edge=pow(1.-abs(n.z),1.25);
    float shine=exp(-pow(abs(n.x+.61)*11.,2.))+.7*exp(-pow(abs(n.x-.76)*18.,2.));
    vec3 glass=mix(vec3(.51,.85,.93),vec3(.06,.22,.32),edge);
    gl_FragColor=vec4(mix(glass,vec3(1.),shine),.07+.86*edge+.57*shine);
    #include <colorspace_fragment>
  }`;
const fluidVertex=`
  varying vec3 norm;
  varying vec3 p;
  uniform float heightMm,elapsed,flow;
  void main(){
    p=position;
    float wave=.28*sin(elapsed*7.+p.x*.44)+.17*sin(elapsed*11.+p.z*.69);
    p.y*=max(.01,heightMm+wave*flow*min(heightMm,1.));
    norm=normalize(normalMatrix*normal);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`;
const fluidFragment=`
  varying vec3 norm;
  varying vec3 p;
  uniform vec3 tint,ink;
  uniform float heightMm,elapsed,flow,dosing;
  void main(){
    vec3 n=normalize(norm);
    float depth=max(0.,heightMm-p.y);
    float head=1.-smoothstep(0.,1.1,depth);
    float plume=sin(depth*.47-elapsed*4.+p.x*.75)+sin(depth*.64-elapsed*3.-p.x*.3);
    vec3 base=mix(tint,ink,dosing*.59*smoothstep(-1.5,1.6,plume)*exp(-depth*.07));
    vec3 rgb=base*(.46+.48*abs(n.z)+.19*p.y/max(.01,heightMm));
    float swirl=.5+.5*cos(length(p.xz)*2.-elapsed*9.);
    float cap=head*(.28+.16*flow*swirl+.19*smoothstep(7.,8.6,length(p.xz)));
    rgb=mix(rgb,vec3(1.),cap+.18*exp(-depth*depth*3.));
    gl_FragColor=vec4(rgb,.89+.1*head);
    #include <colorspace_fragment>
  }`;

// Keep the label plates of the three stock vials. The spare vial is unmodified.
export function retainVialPlate(part){
  part.traverse(m=>{
    if(!m.isMesh)return;
    const geometry=m.geometry,indices=geometry.index;
    const keep=[];
    for(let i=0;i<indices.count;i+=3){
      if(geometry.attributes.position.getZ(indices.getX(i))>.17)
        keep.push(indices.getX(i),indices.getX(i+1),indices.getX(i+2));
    }
    if(keep.length)geometry.setIndex(keep);
    else m.visible=false;
  });
}

export function createVial(parent,index,focusables){
  const body=new THREE.Group(),layer=firstLayer+index;
  body.name="Sample vial "+(index+1);
  body.position.set(xs[index]/1000,.339,.07);
  body.scale.setScalar(.001);
  parent.add(body);
  function add(geometry,material,detail=false){
    const m=new THREE.Mesh(geometry,material);
    if(detail)m.layers.set(layer);
    else {
      m.layers.enable(layer);
      m.layers.enable(collectorLayer);
      m.userData.vial=index+1;
      focusables.push(m);
    }
    body.add(m);
    return m;
  }
  function cylinder(radius,height,segments=48){
    return new THREE.CylinderGeometry(radius,radius,height,segments);
  }
  const steel=0xc7dae3,navy=0x264960,brass=0xd3964e,rubber=0x102f3c;
  const fixed=[];
  function solid(g,color,y,x=0,z=0){
    g.translate(x,y,z);
    const c=new THREE.Color(color);
    const attr=new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*3),3);
    for(let i=0;i<attr.count;i++)attr.setXYZ(i,c.r,c.g,c.b);
    g.setAttribute("color",attr);
    fixed.push(g);
  }
  // Cap, stepped fittings, seals and a graduated scale on the front wall.
  for(const [radius,y,h,c] of [
    [10.35,59.5,2.8,steel],[10.55,58.1,.65,navy],[9.9,61.2,.65,rubber],
    [10.2,-1.6,3.1,steel],[10.55,-3.4,.7,rubber],[10.8,-7.3,7.2,navy],
    [10.35,-11.5,1.3,steel],[6.5,-14,4,brass],[5.5,-16.5,1.4,rubber],
  ])solid(cylinder(radius,h),c,y);
  for(let k=0;k<36;k++){
    const a=tau*k/36;
    solid(new THREE.BoxGeometry(.65,5.8,.68).rotateY(a),0x44647a,-7.25,10.8*Math.sin(a),10.8*Math.cos(a));
  }
  for(let k=1;k<20;k++){
    const long=k%5===0;
    solid(new THREE.CylinderGeometry(9.86,9.86,long?.52:.28,10,1,true,.28,long?.67:.36),
      navy,liquidHeight*k/20);
  }
  const ports=dosing[index].map((n,j,all)=>({n,x:(j-(all.length-1)/2)*6}));
  solid(cylinder(3.35,4),navy,63,0,-4);
  solid(cylinder(3.45,.7),steel,64.7,0,-4);
  for(const {x} of ports){
    solid(cylinder(2.15,3.8),brass,62.7,x,2.4);
    solid(cylinder(1.12,2.7),steel,56.9,x,2.4);
  }
  const hardware=add(mergeGeometries(fixed),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.34,metalness:.27}));
  hardware.name="Vial fittings";
  fixed.forEach(g=>g.dispose());

  const wall=new THREE.ShaderMaterial({vertexShader:wallVertex,fragmentShader:wallFragment,transparent:true,depthWrite:false});
  const glass=add(new THREE.CylinderGeometry(9.8,9.8,58.4,64,1,true),wall);
  glass.position.y=29;
  glass.renderOrder=4;
  const uniforms={
    heightMm:{value:0},tint:{value:new THREE.Color()},ink:{value:new THREE.Color()},
    elapsed:{value:0},flow:{value:0},dosing:{value:0},
  };
  const liquid=add(cylinder(8.85,1,64).translate(0,.5,0),new THREE.ShaderMaterial({
    uniforms,vertexShader:fluidVertex,fragmentShader:fluidFragment,transparent:true,depthWrite:false,
  }));
  liquid.name="Sample liquid";
  liquid.frustumCulled=false; // The vertex shader raises the surface in physical units.
  liquid.renderOrder=1;

  // The macro view includes short transparent pipe ends. In the overview
  // the full flexible hoses already occupy those positions.
  function pipe(radius,base,top,x,z){
    const tube=add(new THREE.CylinderGeometry(radius,radius,top-base,32,1,true),wall,true);
    tube.position.set(x,(base+top)/2,z);
    tube.renderOrder=4;
  }
  pipe(2.55,64.9,71,0,-4);
  for(const {x} of ports)pipe(1.65,64.5,71,x,2.4);
  pipe(4.5,-24,-17,0,0);
  const water=new THREE.MeshBasicMaterial({color:0x2eb8ef});
  const intake=add(cylinder(1.82,6,20),water,true);
  intake.position.set(0,68,-4);
  const jet=add(cylinder(1.1,1,16).translate(0,.5,0),water,true);
  const outlet=add(cylinder(3.35,7,32),new THREE.MeshBasicMaterial(),true);
  outlet.position.y=-20.5;
  const feeds=ports.map(({n,x})=>{
    const feed=add(cylinder(1.18,6.5,16),new THREE.MeshBasicMaterial({color:reagentColors[n-1]}),true);
    feed.position.set(x,67.75,2.4);
    return feed;
  });
  const beads=ports.map(({n,x})=>{
    const bead=add(new THREE.SphereGeometry(.87,16,12),
      new THREE.MeshStandardMaterial({color:reagentColors[n-1],roughness:.15}),true);
    bead.position.set(x,55,2.4);
    return bead;
  });
  const glint=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.72,depthWrite:false});
  const sparkles=Array.from({length:13},(_,k)=>{
    const ball=add(new THREE.SphereGeometry(.18+.09*(k%4),10,8),glint,true);
    ball.renderOrder=3;
    return ball;
  });
  let moving=false;
  function animate(seconds){
    if(!moving)return;
    const h=uniforms.heightMm.value;
    const time=uniforms.elapsed.value+=seconds;
    beads.forEach((bead,k)=>{
      if(!bead.visible)return;
      const phase=(time*2.7+k*.31)%1;
      bead.position.y=55.6-(55.6-h)*phase*phase;
      bead.scale.y=1+phase*.85;
    });
    sparkles.forEach((ball,k)=>{
      const phase=(time*.82+k*.38197)%1;
      if(k===0){
        ball.visible=outlet.visible;
        ball.position.set(1,-17-7*phase,3.3);
      }else if(k<=3){
        ball.visible=jet.visible;
        ball.position.set(.4,58-(58-h)*phase,-3);
      }else{
        ball.visible=h>2;
        const radius=3+k%5;
        ball.position.set(radius*Math.cos(k*2.4+phase),.6+(h-1.2)*phase,radius*Math.sin(k*2.4+phase));
      }
    });
  }
  function update(sample){
    const h=(sample.level??0)*liquidHeight;
    liquid.visible=h>1e-5;
    uniforms.heightMm.value=h;
    uniforms.tint.value.set(sample.color);
    uniforms.dosing.value=Number(sample.drops.length>0);
    if(sample.drops.length)uniforms.ink.value.set(reagentColors[sample.drops[0]-1]);
    intake.visible=sample.sampling;
    jet.visible=sample.sampling&&h<liquidHeight;
    jet.position.set(0,h,-4);
    jet.scale.y=liquidHeight-h;
    outlet.visible=sample.draining;
    outlet.material.color.copy(uniforms.tint.value);
    feeds.forEach((feed,k)=>{
      feed.visible=sample.drops.includes(ports[k].n);
      beads[k].visible=h<55.6&&feed.visible;
    });
    moving=sample.sampling||sample.draining||sample.drops.length>0;
    uniforms.flow.value=Number(moving);
    if(moving)animate(0);
    else sparkles.forEach(ball=>{ball.visible=false});
  }
  return {body,layer,liquid,update,animate};
}
