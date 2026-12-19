import * as THREE from "three";
import { collectorLayer, inlets, vialDrains } from "./routing.js";

// Work in millimetres, from the inside bottom of the V20 collector.
export const tankHeight=48;
const surfaceVertex=`
  uniform float heightMm,elapsed,outflow;
  uniform vec3 streams;
  uniform vec2 ports[3];
  varying vec3 p;
  varying vec3 objectNormal;
  varying float wake;
  void main(){
    p=position;
    objectNormal=normal;
    wake=0.;
    float wave=0.;
    for(int i=0;i<3;i++){
      float r=length(p.xz-ports[i]);
      float ring=cos(r*.78-elapsed*11.);
      float power=streams[i]*exp(-r*.055);
      wave+=power*(ring*1.55-2.15*exp(-r*.22));
      wake+=power*pow(.5+.5*ring,4.);
    }
    float d=length(p.xz);
    float angle=atan(p.z+.001,p.x+.001);
    float vortex=sin(2.*angle+d*.63+elapsed*6.);
    wave+=outflow*exp(-d*.09)*(vortex-4.);
    wake+=outflow*exp(-d*.072)*pow(.5+.5*vortex,3.);
    p.y*=max(.04,heightMm+wave*min(1.,heightMm*.18));
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`;
const surfaceFragment=`
  uniform vec3 tint;
  uniform vec3 sources[3];
  uniform vec3 streams;
  uniform vec2 ports[3];
  uniform float heightMm;
  varying vec3 p;
  varying vec3 objectNormal;
  varying float wake;
  void main(){
    float top=step(.5,objectNormal.y);
    float depth=max(0.,heightMm-p.y);
    vec3 base=tint;
    for(int i=0;i<3;i++){
      float r=length(p.xz-ports[i]);
      base=mix(base,sources[i],.85*streams[i]*exp(-r*.055));
    }
    vec3 rgb=base*(.52+.35*exp(-depth*.065)+.1*objectNormal.z);
    float shine=.07*cos(p.x*.08+p.z*.06)+.04*sin(p.z*.53-p.x*.09);
    float edge=1.-smoothstep(0.,1.8,depth);
    float reflection=top*(.23+shine+.82*wake)+.22*edge;
    gl_FragColor=vec4(mix(rgb,vec3(.91,.99,1.),clamp(reflection,0.,.9)),.84+.12*top);
    #include <colorspace_fragment>
  }`;

const streamVertex=`
  varying vec3 norm;
  varying float travel;
  uniform float elapsed,lengthMm;
  void main(){
    norm=normalize(normalMatrix*normal);
    vec3 p=position;
    float fall=(1.-p.y)*lengthMm;
    travel=fall*.088-elapsed*7.;
    p.xz*=(.94+.06*sin(travel*6.283))*pow(1.+fall*.038,-.25);
    p.x+=.16*sin(travel*3.+fall*.35);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`;
const streamFragment=`
  varying vec3 norm;
  varying float travel;
  uniform vec3 tint;
  void main(){
    vec3 n=normalize(norm);
    float stripe=pow(max(0.,dot(n,normalize(vec3(-.56,0.,.83)))),18.);
    float glint=pow(.5+.5*cos(travel*6.283+n.x),8.);
    gl_FragColor=vec4(mix(tint*(.5+.53*abs(n.z)),vec3(1.),.62*stripe+.32*glint),.93);
    #include <colorspace_fragment>
  }`;

export function createCollector(parent,part,focusables){
  const body=new THREE.Group();
  body.name="Waste collector";
  body.position.set(0,.127,.111);
  body.scale.setScalar(.001);
  parent.add(body);
  function register(m){
    m.layers.enable(collectorLayer);
    m.userData.collector=true;
    focusables.push(m);
  }
  // The exported tank is a solid glass box. Keep its frame, foot and scale,
  // and use four separate panes so the water surface is open to the jets.
  part.traverse(m=>{
    if(!m.isMesh)return;
    if(m.material.name==="b7e5ee")m.visible=false;
    else register(m);
  });
  function add(geometry,material,x=0,y=0,z=0){
    const m=new THREE.Mesh(geometry,material);
    m.position.set(x,y,z);
    register(m);
    body.add(m);
    return m;
  }
  const pane=new THREE.MeshPhongMaterial({color:0x99d9e9,transparent:true,opacity:.14,
    shininess:85,specular:0xe6ffff,depthWrite:false});
  for(const side of [-1,1]){
    add(new THREE.BoxGeometry(182,48,1.3),pane,0,24,side*54.6).renderOrder=5;
    add(new THREE.BoxGeometry(1.3,48,110),pane,side*90.7,24).renderOrder=5;
  }
  const steel=new THREE.MeshStandardMaterial({color:0xb5ced9,roughness:.29,metalness:.31});
  const slate=new THREE.MeshStandardMaterial({color:0x21465e,roughness:.43});
  const brass=new THREE.MeshStandardMaterial({color:0xefae55,roughness:.3,metalness:.24});
  const fitting=(x,y,z,r,h,mat)=>add(new THREE.CylinderGeometry(r,r,h,32),mat,x,y,z);
  fitting(0,-8,0,10,5,steel);
  fitting(0,-12,0,8.2,4,brass);
  fitting(0,-14,0,7.3,1.2,slate);
  const ports=inlets.map(([x,y])=>new THREE.Vector2(x,-31-y));
  const uniforms={
    heightMm:{value:0},elapsed:{value:0},tint:{value:new THREE.Color()},
    streams:{value:new THREE.Vector3()},outflow:{value:0},ports:{value:ports},
    sources:{value:inlets.map(()=>new THREE.Color())},
  };
  const block=new THREE.BoxGeometry(179,1,106,64,1,36).translate(0,.5,0);
  const water=add(block,new THREE.ShaderMaterial({uniforms,vertexShader:surfaceVertex,
    fragmentShader:surfaceFragment,transparent:true,depthWrite:false}));
  water.name="Collector water";
  water.renderOrder=2;
  water.frustumCulled=false;
  const jets=ports.map(({x,y:z},i)=>{
    const top=inlets[i][2]+453;
    fitting(x,top+6,z,7,3,slate);
    fitting(x,top+3,z,6.5,4,brass);
    fitting(x,top+.65,z,5.9,1.8,steel);
    const stream=add(new THREE.CylinderGeometry(3.55,3.55,1,18,16,true).translate(0,.5,0),
      new THREE.ShaderMaterial({uniforms:{elapsed:uniforms.elapsed,lengthMm:{value:0},tint:{value:uniforms.sources.value[i]}},
        vertexShader:streamVertex,fragmentShader:streamFragment,transparent:true,depthWrite:false}),x,0,z);
    stream.name=vialDrains[i]+" · falling water";
    stream.renderOrder=3;
    return stream;
  });
  const spray=new THREE.InstancedMesh(new THREE.SphereGeometry(1,8,6),
    new THREE.MeshBasicMaterial({color:0xe8fcff,transparent:true,opacity:.87,depthWrite:false}),ports.length*8);
  spray.layers.enable(collectorLayer);
  spray.frustumCulled=false;
  spray.renderOrder=4;
  body.add(spray);
  const matrix=new THREE.Matrix4();
  function update(tank,samples){
    const h=(tank.level??0)*tankHeight;
    water.visible=h>1e-5;
    uniforms.heightMm.value=h;
    uniforms.tint.value.set(tank.color);
    jets.forEach((stream,i)=>{
      const top=inlets[i][2]+453;
      const length=Math.max(0,top-h+.25);
      stream.position.y=top-length;
      stream.scale.y=length;
      stream.material.uniforms.lengthMm.value=length;
      uniforms.sources.value[i].set(samples[i].color);
    });
  }
  function animate(seconds,tank,samples,valves){
    const time=uniforms.elapsed.value+=seconds;
    const h=uniforms.heightMm.value;
    uniforms.outflow.value=Number(tank.draining&&valves.get("OUT7").core.visible);
    let count=0;
    jets.forEach((stream,i)=>{
      // A dry valve may be open. Only show water once it can pass the bore.
      const pouring=samples[i].draining&&valves.get(vialDrains[i]).core.visible;
      uniforms.streams.value.setComponent(i,Number(pouring));
      stream.visible=pouring&&stream.scale.y>.25;
      if(!stream.visible||h<.1)return;
      const high=Math.min(5.5,stream.scale.y*.65);
      for(let k=0;k<8;k++){
        const t=(time*(1.83+.13*k)+k*.37)%1;
        const a=k*2.4+i*1.19,r=3+8*t;
        const size=.65*(1-.4*t);
        matrix.makeScale(size,size*1.32,size);
        matrix.setPosition(stream.position.x+Math.sin(a)*r,h+4*high*t*(1-t),stream.position.z+Math.cos(a)*r);
        spray.setMatrixAt(count++,matrix);
      }
    });
    spray.visible=count>0;
    spray.count=count;
    if(count)spray.instanceMatrix.needsUpdate=true;
  }
  return {body,water,jets,update,animate};
}
