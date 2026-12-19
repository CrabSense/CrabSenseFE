import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { ALL_VIALS, colors, devices } from "./twinModel.js";
import { collectorLayer, flasks, hoseSections, pumpMounts, valveMounts, vialDrains } from "./routing.js";

// Parts below are built in millimetres, then mounted in the metre-scale V20 scene.
const point=(x,y,z)=>new THREE.Vector3(x,z+580,80-y);
const channels=Object.keys(devices);
const pumpIds=Object.keys(pumpMounts);
const valveIds=Object.keys(valveMounts);
const tau=2*Math.PI;
const vertexShader=`
  varying vec3 vNormal;
  varying float vDistance;
  uniform float lengthMm;
  void main(){
    vNormal=normalize(normalMatrix*normal);
    vDistance=uv.x*lengthMm;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
const glassShader=`
  varying vec3 vNormal;
  uniform vec3 tint;
  uniform float lit;
  void main(){
    vec3 n=normalize(vNormal);
    float rim=pow(1.-abs(n.z),1.35);
    float reflection=pow(abs(dot(n,normalize(vec3(-.53,.79,.45)))),14.);
    vec3 rgb=mix(vec3(.42,.68,.78),tint,.42*lit);
    rgb=mix(rgb,vec3(1.),clamp(reflection+rim*.52,0.,1.));
    gl_FragColor=vec4(rgb,.065+.67*rim+.38*reflection+.09*lit);
    #include <colorspace_fragment>
  }`;
// The liquid has its own smaller cylindrical surface. Highlights are advected
// by arc length, so their speed does not depend on zoom or the direction of a bend.
const liquidShader=`
  varying vec3 vNormal;
  varying float vDistance;
  uniform vec3 tint;
  uniform float travel;
  uniform float spacing;
  void main(){
    vec3 n=normalize(vNormal);
    float path=(vDistance-travel)/spacing;
    float d=fract(path+.5)-.5;
    float edge=abs(n.z);
    float glint=pow(max(0.,dot(n,normalize(vec3(-.62,.5,.66)))),9.);
    float across=sqrt(max(0.,1.-edge*edge));
    float bubble=length(vec2(d*8.,across*1.23));
    float bright=1.-smoothstep(.6,1.,bubble);
    float wake=exp(-abs(d)*8.)*step(d,0.);
    vec3 base=tint*(.18+.73*edge+.35*wake)+vec3(glint*.22);
    gl_FragColor=vec4(mix(base,vec3(.96,1.,1.),.94*bright),1.);
    #include <colorspace_fragment>
  }`;

function rounded(points){
  const path=new THREE.CurvePath();
  let current=points[0];
  for(let i=1;i<points.length-1;i++){
    const p=points[i],a=points[i-1],b=points[i+1];
    const r=Math.min(15,.43*a.distanceTo(p),.43*b.distanceTo(p));
    const start=p.clone().lerp(a,r/a.distanceTo(p));
    const end=p.clone().lerp(b,r/b.distanceTo(p));
    path.add(new THREE.LineCurve3(current,start));
    path.add(new THREE.QuadraticBezierCurve3(start,p,end));
    current=end;
  }
  path.add(new THREE.LineCurve3(current,points.at(-1)));
  return path;
}

function hose(parent,curve,radius,line){
  const length=curve.getLength();
  const segments=Math.max(42,Math.ceil(length/2.5));
  const uniforms={...line.uniforms,lengthMm:{value:length},spacing:{value:radius<2?12:radius*7.7}};
  const surface=(r,shader,glass)=>{
    const geometry=new THREE.TubeGeometry(curve,segments,r,14,false);
    const material=new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader:shader,
      transparent:glass,depthWrite:!glass});
    const mesh=new THREE.Mesh(geometry,material);
    if(line.kind==="drain")mesh.layers.enable(collectorLayer);
    mesh.name=line.id+(glass?" · clear tube":" · liquid");
    mesh.renderOrder=glass?3:0;
    parent.add(mesh);
    return mesh;
  };
  surface(radius,glassShader,true);
  const fluid=surface(radius*.72,liquidShader,false);
  fluid.visible=false;
  return fluid;
}

// Combine fixed pieces separately from the rotating carrier. Only the carrier
// and rollers turn, leaving motor housing, clear cover and hose connections fixed.
function metalParts(){
  const shapes=[];
  function add(g,color,x,y,z){
    g.translate(x,y,z);
    const c=new THREE.Color(color),n=g.attributes.position.count;
    const rgb=new THREE.BufferAttribute(new Float32Array(n*3),3);
    for(let i=0;i<n;i++)rgb.setXYZ(i,c.r,c.g,c.b);
    g.setAttribute("color",rgb);
    shapes.push(g);
  }
  return {
    disk(x,y,z,r,h,c){add(new THREE.CylinderGeometry(r,r,h,40).rotateX(Math.PI/2),c,x,y,z)},
    ring(z,r,h,c){add(new THREE.TorusGeometry(r,h,10,48),c,0,0,z)},
    spoke(angle){
      add(new THREE.BoxGeometry(9,4.3,1.8).rotateZ(angle),0xc5d9e1,4*Math.cos(angle),4*Math.sin(angle),14);
    },
    finish(){
      const geometry=mergeGeometries(shapes);
      for(const g of shapes)g.dispose();
      return new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,metalness:.26,roughness:.37}));
    },
  };
}

function pump(parent,line,index){
  const {position,turn}=pumpMounts[line.id];
  const body=new THREE.Group();
  body.name=line.id+" · pump head";
  body.position.copy(point(...position)).multiplyScalar(.001);
  body.rotation.y=turn*Math.PI/2;
  body.scale.setScalar(.001);
  parent.add(body);
  const housing=metalParts(),rotorParts=metalParts();
  const steel=0x99b1c2, graphite=0x122a3a, slate=0x315166;
  housing.disk(0,0,-21,13.9,43,steel);
  housing.disk(0,0,-42,11.4,4,graphite);
  housing.disk(0,0,2,18.5,4,slate);
  housing.disk(0,0,5,17.1,3,graphite);
  housing.ring(7,16.7,1.65,steel);
  housing.ring(12,16.8,1.2,slate);
  housing.ring(16.7,16.6,.8,steel);
  for(const x of [-10,10]){
    const fitting=new THREE.Mesh(new THREE.CylinderGeometry(3.3,3.3,5,20),
      new THREE.MeshStandardMaterial({color:0xb4cdd8,metalness:.5,roughness:.32}));
    fitting.position.set(x,-19,10);body.add(fitting);
  }
  for(let i=0;i<4;i++){
    const a=tau*(i+.5)/4,x=16.45*Math.cos(a),y=16.45*Math.sin(a);
    housing.disk(x,y,11,1.7,11,slate);
    housing.disk(x,y,17.2,1.35,1.3,0xdfeaf1);
    housing.disk(x,y,18,.65,.4,graphite);
  }
  body.add(housing.finish());
  const ring=new THREE.Mesh(new THREE.TorusGeometry(17.6,.85,10,56),
    new THREE.MeshBasicMaterial({color:line.tint}));
  ring.position.z=15;
  body.add(ring);
  for(let i=0;i<3;i++){
    const a=tau*i/3,x=7.9*Math.cos(a),y=7.9*Math.sin(a);
    rotorParts.spoke(a);
    rotorParts.disk(x,y,10.2,3.65,6.4,0xf2f5ee);
    rotorParts.disk(x,y,14.4,2.65,2.1,steel);
    rotorParts.disk(x,y,15.6,1.66,.5,i===0?line.tint:graphite);
  }
  rotorParts.disk(0,0,12.1,4.1,6.5,slate);
  rotorParts.disk(0,0,15.8,2.65,1.3,0xe0ebef);
  rotorParts.disk(0,0,16.6,1.25,.5,graphite);
  const rotor=rotorParts.finish();
  rotor.name=line.id+" · rotor";
  body.add(rotor);
  const cover=new THREE.Mesh(new THREE.CylinderGeometry(16.5,16.5,11.5,48).rotateX(Math.PI/2),
    new THREE.MeshPhongMaterial({color:0xc5edff,transparent:true,opacity:.105,depthWrite:false,
      specular:0xffffff,shininess:65}));
  cover.position.z=12;
  cover.renderOrder=4;body.add(cover);
  const loop=[new THREE.Vector3(-10,-24,10),new THREE.Vector3(-10,-14,10)];
  for(let i=0;i<=18;i++){
    const a=Math.PI*i/18;
    loop.push(new THREE.Vector3(-13*Math.cos(a),13*Math.sin(a),10));
  }
  loop.push(new THREE.Vector3(10,-14,10),new THREE.Vector3(10,-24,10));
  const core=hose(body,new THREE.CatmullRomCurve3(loop),1.9,line);
  const layer=index+1;
  body.traverse(m=>{if(m.isMesh)m.layers.enable(layer)});
  return {body,rotor,ring,core,layer};
}

// Illustrative quarter-turn cutaway. Two brass cheeks rotate with the bore.
// The seats, pipe fittings and housing stay attached to their own tray.
function valve(trays,line,index){
  const {position,tray}=valveMounts[line.id];
  const body=new THREE.Group(),rotor=new THREE.Group();
  body.name=line.id+" · valve";
  rotor.name=line.id+" · ball and bore";
  body.position.copy(point(...position)).multiplyScalar(.001);
  body.scale.setScalar(.001);
  trays[tray].add(body);
  body.add(rotor);
  const radius=line.id==="OUT7"?6.5:5;
  const slate=0x334c61,steel=0xc1d0d9,brass=0xecad54,dark=0x102331;
  const frame=metalParts();
  frame.disk(0,0,-10,18,6,slate);
  frame.disk(0,0,-6.5,16.7,1,dark);
  frame.ring(-2,16.6,2.4,slate);
  frame.ring(1,16.9,1.3,steel);
  frame.ring(2,14.6,.7,0x667f94);
  for(let i=0;i<4;i++){
    const a=tau*(i+.5)/4,x=Math.cos(a)*16.5,y=Math.sin(a)*16.5;
    frame.disk(x,y,1,2.35,4,slate);
    frame.disk(x,y,3.3,1.65,1,steel);
    frame.disk(x,y,3.9,.75,.3,dark);
  }
  body.add(frame.finish());
  for(const sign of [-1,1]){
    for(const [y,r,h,c,n] of [[21,radius+1.1,4,brass,40],[18,radius+2.6,3.4,brass,6],
      [15,radius+1.3,3.1,steel,32],[13.5,radius+.8,1.6,dark,32]]){
      const joint=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,n),
        new THREE.MeshStandardMaterial({color:c,roughness:.28,metalness:.32,flatShading:n===6}));
      joint.position.y=sign*y;
      body.add(joint);
    }
  }
  const ballRadius=12.9,gap=radius+.18,angle=Math.acos(gap/ballRadius);
  const face=new THREE.Shape();
  face.absarc(0,0,ballRadius,-angle,angle,false);
  face.closePath();
  const cheek=new THREE.ExtrudeGeometry(face,{depth:5.7,bevelSize:.44,bevelThickness:.42,bevelSegments:4,curveSegments:36});
  const finish=new THREE.MeshStandardMaterial({color:brass,roughness:.32,metalness:.38});
  for(const sign of [-1,1]){
    const piece=new THREE.Mesh(cheek,finish);
    piece.position.z=-3.9;
    if(sign<0)piece.rotation.z=Math.PI;
    rotor.add(piece);
  }
  const marks=metalParts();
  for(const sign of [-1,1]){
    marks.disk(sign*9.2,0,2.35,1.75,.35,0x865624);
    marks.disk(sign*9.2,0,2.65,1.15,.32,0xffdc91);
  }
  rotor.add(marks.finish());
  const collar=new THREE.Mesh(new THREE.TorusGeometry(14,.72,10,64),
    new THREE.MeshBasicMaterial({color:0x52697f}));
  collar.position.z=3;
  body.add(collar);
  const core=hose(rotor,new THREE.LineCurve3(new THREE.Vector3(0,13.2,0),
    new THREE.Vector3(0,-13.2,0)),radius,line);
  core.material.uniforms.spacing.value=16;
  const layer=pumpIds.length+index+1;
  body.traverse(m=>{
    if(m.isMesh){m.layers.enable(layer);m.layers.enable(collectorLayer)}
  });
  const closed=new THREE.Color(0x52697f);
  let progress=0;
  function pose(next){
    progress=next;
    const opening=progress*progress*(3-2*progress);
    rotor.rotation.z=(1-opening)*Math.PI/2;
    collar.material.color.copy(closed).lerp(line.tint,opening);
    // Don't paint a stream through the solid side of a closed ball.
    core.visible=line.flowing && opening>.7;
    core.scale.x=Math.min(1,Math.max(.01,(opening-.7)/.3));
    if(line.cores[1])line.cores[1].visible=core.visible;
  }
  function advance(seconds){
    const target=line.enabled?1:0;
    if(progress===target)return false;
    const travel=seconds/.62;
    pose(target?Math.min(1,progress+travel):Math.max(0,progress-travel));
    return progress!==target;
  }
  pose(0);
  return {body,rotor,core,layer,advance,pose,get progress(){return progress}};
}

// V20 grouped the static motors and hoses into the bottle primitives.
// Retain the original KiCad and enclosure meshes, bottles, scales and base feet.
export function stripFixedHoses(mesh,id){
  const feet=id==="OUT7" && ["263e50","2f586e"].includes(mesh.material.name);
  if(!feet && devices[id].kind!=="dose"){
    mesh.visible=false;
    return;
  }
  const [x,y]=feet?[0,0]:flasks[Number(id[2])-1];
  const g=mesh.geometry,index=g.index,positions=g.attributes.position;
  const retain=i=>feet?positions.getY(i)<.03:Math.abs(positions.getX(i)*1000-x)<14 &&
    Math.abs(80-positions.getZ(i)*1000-y)<14 && positions.getY(i)<.54;
  const keep=[];
  for(let i=0;i<index.count;i+=3){
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
    if(retain(a)&&retain(b)&&retain(c))keep.push(a,b,c);
  }
  if(keep.length)g.setIndex(keep);
  else mesh.visible=false;
}

function makeLine(id){
  const kind=devices[id].kind,tint=new THREE.Color(colors[kind]);
  return {id,tint,kind,sections:new THREE.Group(),cores:[],uniforms:{
    tint:{value:tint.clone()},travel:{value:0},lit:{value:0},
  }};
}

export function createHydraulics(scene,trays,explode,focusables){
  const assembly=new THREE.Group();
  assembly.name="Clear fluid lines";
  assembly.scale.setScalar(.001);
  scene.add(assembly);
  const lines=channels.map(makeLine);
  const heads=new Map(),valves=new Map();
  for(const line of lines){
    assembly.add(line.sections);
    const drain=line.kind==="drain";
    const device=drain?valve(trays,line,valveIds.indexOf(line.id)):
      pump(trays[1],line,pumpIds.indexOf(line.id));
    (drain?valves:heads).set(line.id,device);
    device.body.traverse(mesh=>{
      if(!mesh.isMesh)return;
      mesh.userData.channel=line.id;
      focusables.push(mesh);
    });
  }
  function rebuild(line,split,vial){
    for(const mesh of line.sections.children){
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    line.sections.clear();
    const radius=line.kind==="dose"?3.6:line.kind==="water"?5.2:line.id==="OUT7"?6.5:5;
    line.cores=hoseSections(line.id,vial).map(section=>{
      const pts=section.map(([x,y,z,i=1])=>point(x,y,z+(split?explode[i]*1000:0)));
      return hose(line.sections,rounded(pts),radius,line);
    });
  }

  let split,vial,playing=false;
  function update(props){
    const separated=props.view==="split";
    assembly.visible=props.view!=="board" && props.view!=="diagram";
    playing=assembly.visible && props.playing;
    for(const line of lines){
      if(separated!==split || (line.id==="OUT2" && props.vial!==vial))rebuild(line,separated,props.vial);
      const enabled=props.channels?props.channels.includes(line.id):props.active===line.id;
      const flowing=props.flows?props.flows.includes(line.id):enabled;
      const changed=line.enabled!==enabled;
      line.flowing=flowing;
      line.enabled=enabled;
      line.uniforms.lit.value=enabled ? 1 : props.selected===line.id ? .7 : 0;
      const branching=line.id==="OUT2"&&props.vial===ALL_VIALS;
      line.cores.forEach((core,i)=>{
        core.visible=flowing&&(!branching||i===0||props.samples[i-1].sampling);
      });
      const head=heads.get(line.id);
      if(head){
        head.ring.material.color.copy(line.tint).multiplyScalar(enabled?1.25:.27);
        head.core.visible=flowing;
      }else{
        const gate=valves.get(line.id);
        const source=line.id==="OUT7"?props.tank:props.samples?.[vialDrains.indexOf(line.id)];
        line.uniforms.tint.value.set(source?.level!=null?source.color:line.tint);
        const seek=(!playing && changed)||!assembly.visible;
        gate.pose(seek?Number(enabled):gate.progress);
      }
    }
    split=separated;vial=props.vial;
  }
  function animate(seconds){
    if(!playing)return false;
    let moving=false;
    for(const line of lines){
      // Closing is still animated after the valve has left the active list.
      const gate=valves.get(line.id);
      if(gate?.advance(seconds))moving=true;
      if(!line.enabled)continue;
      const head=heads.get(line.id);
      if(head){
        head.rotor.rotation.z=(head.rotor.rotation.z-seconds*tau*(line.kind==="water" ? .65 : .44))%tau;
        moving=true;
      }
      if(line.flowing){
        line.uniforms.travel.value+=seconds*(line.kind==="dose"?68:line.kind==="water"?118:139);
        moving=true;
      }
    }
    return moving;
  }
  return {update,animate,heads,valves};
}

// Both views use the very same moving parts, including across tray offsets.
export function drawLens(renderer,scene,camera,device,bounds,width,height){
  camera.layers.set(device.layer);
  const at=(y,z)=>device.body.localToWorld(new THREE.Vector3(0,y,z));
  const drain=!!device.advance;
  const zoom=drain ? .77 : 1;
  if(camera.zoom!==zoom){camera.zoom=zoom;camera.updateProjectionMatrix()}
  camera.position.copy(at(drain?0:6,118));
  camera.lookAt(at(-3,drain?0:9));
  const {x,y,size}=bounds;
  renderer.setScissorTest(true);
  renderer.setScissor(x,y,size,size);
  renderer.setViewport(x,y,size,size);
  renderer.setClearColor(0xf7fbfa,1); // Match the Admin surface behind the close-up.
  renderer.render(scene,camera);
  renderer.setClearColor(0x000000,0);
  renderer.setScissorTest(false);
  renderer.setViewport(0,0,width,height);
}
