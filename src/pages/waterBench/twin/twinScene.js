import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import url from "./WaterBench-V20.glb?url";
import { ALL_VIALS, colors, devices } from "./twinModel";
import { collectorLayer, inlets, pins, xs } from "./routing";
import { createHydraulics, drawLens, stripFixedHoses } from "./twinHydraulics";
import { createVial, liquidHeight, retainVialPlate } from "./twinVials";
import { createCollector, tankHeight } from "./twinTank";

const vector = (x,y,z) => new THREE.Vector3(x/1000,(z+580)/1000,(80-y)/1000);
const explode = [.13,.038,-.054,-.146];
const anchorPositions=[
  [-65,-33,31,0], [94,-52,-63,1], [-71,1,-162,1],
  [29,0,-327,2], [0,-45,-520,3],
];
const pcbAnchors=[[-39,-9,35,0],[67,-9,38,0]];

function release(object){
  const materials=new Set(),geometries=new Set();
  object.traverse(child=>{
    if(child.geometry) geometries.add(child.geometry);
    if(child.material) materials.add(child.material);
  });
  materials.forEach(m=>m.dispose());
  geometries.forEach(g=>g.dispose());
}

export function createScene(host, onReady, onFailure, onPick) {
  const canvas=host.querySelector("canvas");
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:"high-performance"});
  const scene=new THREE.Scene(), camera=new THREE.OrthographicCamera(-1,1,1,-1,.01,8);
  const controls=new OrbitControls(camera,canvas);
  controls.enableDamping=false;
  controls.minZoom=.7; controls.maxZoom=5;
  controls.minPolarAngle=.015; controls.maxPolarAngle=Math.PI*.88;
  controls.zoomToCursor=true; controls.rotateSpeed=.75;
  const hemi=new THREE.HemisphereLight(0xe4f2ff,0xa7bddf,1.48);
  const key=new THREE.DirectionalLight(0xfff7ea,2.1),rim=new THREE.DirectionalLight(0x93d8ff,1.5);
  key.position.set(3,6,4);rim.position.set(-4,2,-2);
  for(const light of [hemi,key,rim])light.layers.enableAll();
  scene.add(hemi,key,rim);
  const ray=new THREE.Raycaster(),focusables=[],parts=new Map(),vials=[];
  const closeup=new THREE.OrthographicCamera(-.026,.026,.026,-.026,.001,.5);
  const lens=host.querySelector(".wt-lens");
  let hydraulics,sump,bounds,lastTime=0,dirty=true;
  const dots=Array.from(host.querySelectorAll("[data-anchor]"));
  const marker=host.querySelector("[data-surface]");
  const inletTags=host.querySelectorAll("[data-inlet]");
  let props={},currentView=null,width=1,height=1,dead=false,frame=0,root,dragStart;
  const abort=new AbortController();
  const schedule=()=>{if(!frame && !dead)frame=requestAnimationFrame(draw)};
  const invalidate=()=>{dirty=true;schedule()};
  const showAllVials=()=>props.view==="vials"&&props.inspected===ALL_VIALS;
  function reset(){
    const circuit=props.view==="board";
    const vial=props.view==="vials"&&vials[props.inspected-1];
    const tank=props.view==="tank";
    camera.layers.set(tank?collectorLayer:vial?vial.layer:0);
    if(tank){
      controls.target.set(props.showRoute ? -.02 : 0,props.showRoute ? .225 : .108,.112);
      camera.position.copy(controls.target).add(new THREE.Vector3(.14,.215,1));
    }else if(showAllVials()){
      camera.layers.disableAll();
      vials.forEach(model=>camera.layers.enable(model.layer));
      controls.target.copy(vector(xs[1],10,-215));
      camera.position.copy(controls.target).add(new THREE.Vector3(0,.026,.18));
    }else if(vial){
      controls.target.copy(vial.body.position);
      controls.target.y+=.0235;
      camera.position.copy(controls.target).add(new THREE.Vector3(.012,.026,.18));
    }else{
      controls.target.set(0,circuit ? .602 : .322,circuit ? .09 : 0);
      camera.position.copy(controls.target).add(circuit ? new THREE.Vector3(-.17,1.24,.48) :
        new THREE.Vector3(.43,.215,1.63));
    }
    camera.zoom=1;
    controls.update();
    invalidate();
  }
  function resize(){
    width=Math.max(1,host.clientWidth);height=Math.max(1,host.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.75));
    renderer.setSize(width,height,false);
    const aspect=width/height;
    const span=showAllVials() ? Math.max(.121,.183/aspect) :
      props.view==="vials" ? Math.max(.103,.067/aspect) :
      props.view==="tank" ? (props.showRoute?Math.max(.488,.285/aspect):Math.max(.226,.245/aspect)) :
      props.view==="board" ? Math.max(.24,.355/aspect) :
      Math.max(props.view==="split"?1.095:.824, .54/aspect);
    camera.left=-span*aspect/2;camera.right=-camera.left;
    camera.top=span/2;camera.bottom=-camera.top;
    camera.updateProjectionMatrix();invalidate();
  }
  function project([x,y,z,i=1]){
    const p=vector(x,y,z);
    if(props.view==="split")p.y+=explode[i];
    p.project(camera);
    return [(p.x+1)*width/2,(1-p.y)*height/2];
  }
  function overlay(){
    const pcb=props.view==="board";
    bounds=props.lens && lens.offsetWidth ? {
      x:lens.offsetLeft,y:height-lens.offsetTop-lens.offsetHeight,size:lens.offsetWidth,
    }:null;
    marker.style.visibility="hidden";
    const tank=props.view==="tank";
    if(tank||showAllVials()){
      inletTags.forEach((tag,i)=>{
        const [x,y]=project(!tank||props.showRoute?[xs[i],10,-174]:[inlets[i][0],-36,-392]);
        tag.style.visibility=x>0&&x<width&&y>18&&y<height?"visible":"hidden";
        const center=tank?width/2+(i-1)*Math.min(width*.30,Math.max(66,height*.22)):
          Math.max(34,Math.min(width-34,x));
        const top=tank?15:Math.max(15,y-32);
        tag.setAttribute("transform","translate("+center+" "+top+")");
        tag.querySelector("path").setAttribute("d","M0 10L"+(x-center)+" "+(y-top));
      });
      if(!tank)return;
    }
    if(props.view==="vials"||tank){
      const i=props.inspected-1,level=tank?props.tank.level:props.samples[i].level;
      if(level==null||camera.zoom>1.6)return;
      const [x,y]=project(tank?[70,-85,-453+level*tankHeight]:[xs[i]-9,10,-241+level*liquidHeight]);
      if(x<62||y<11||y>height-11)return;
      const outside=tank&&props.showRoute&&width-x>110;
      const offset=outside?Math.min(38,width-x-48):-Math.min(tank?33:62,x-48);
      marker.style.visibility="visible";
      marker.setAttribute("transform","translate("+x+" "+y+")");
      marker.querySelector("path").setAttribute("d","M0 0H"+offset);
      marker.querySelector("text").setAttribute("text-anchor",outside?"start":"end");
      marker.querySelector("text").setAttribute("x",offset+(outside?5:-5));
      return;
    }
    host.querySelectorAll("[data-pin]").forEach((pin,i)=>{
      const {anchor,side,y}=pins[i], [px,py]=project(anchor);
      if(pcb||!props.labels||px<0||px>width||py<0||py>height){
        pin.style.visibility="hidden";return;
      }
      const gap=Math.max(37,Math.min(width*.19,width/2-height*.37));
      const x=side?width-gap:gap, cy=y*height;
      const end=x+(side?-1:1)*27, elbow=end+(side?-1:1)*Math.min(23,width*.035);
      pin.style.visibility="visible";
      pin.firstElementChild.setAttribute("d","M"+px+" "+py+" L"+elbow+" "+cy+" H"+end);
      pin.children[1].setAttribute("cx",px);pin.children[1].setAttribute("cy",py);
      pin.lastElementChild.setAttribute("transform","translate("+x+" "+cy+")");
    });
    const anchors=pcb?pcbAnchors:anchorPositions;
    dots.forEach((dot,i)=>{
      if(!anchors[i] || (props.manual&&!pcb) || width<560 || !root || camera.zoom>1.32 || !props.labels){
        dot.style.visibility="hidden";return;
      }
      const [x,y]=project(anchors[i]);
      const left=pcb?i===0:i%2===0,sign=left?-1:1;
      const labelX=left?Math.max(130,width*.185):Math.min(width-130,width*.815);
      const targetY=pcb ? (i===0 ? .29 : .7)*height :
        [.129,.286,.465,.674,.855][i]*height;
      const show=left ? x>labelX+5 : x<labelX-5;
      dot.style.visibility=show?"visible":"hidden";
      const tag=dot.querySelector("text");
      tag.setAttribute("text-anchor",left?"end":"start");
      tag.setAttribute("x",labelX+sign*8);tag.setAttribute("y",targetY+4);
      const end=dot.querySelector("circle");
      end.setAttribute("cx",x);end.setAttribute("cy",y);
      dot.querySelector("path").setAttribute("d","M"+x+" "+y+" L"+(labelX-sign*19)+" "+targetY+" H"+labelX);
    });
  }
  function draw(now){
    frame=0;
    if(dead||!root||props.view==="diagram"||width<2||height<2){lastTime=0;return}
    if(!dirty && now-lastTime<1000/40){schedule();return}
    const dt=lastTime?Math.min(.12,(now-lastTime)/1000):0;
    const moving=hydraulics.animate(dt*(props.speed||1));
    if(moving)for(const vial of vials)vial.animate(dt*(props.speed||1));
    sump.animate(moving?dt*(props.speed||1):0,props.tank,props.samples,hydraulics.valves);
    lastTime=moving?now:0;
    if(dirty){overlay();dirty=false}
    renderer.render(scene,camera);
    const device=bounds && (hydraulics.heads.get(props.lens)||hydraulics.valves.get(props.lens));
    if(device)drawLens(renderer,scene,closeup,device,bounds,width,height);
    if(moving)schedule();
  }
  function highlight(){
    for(const [id,materials] of parts){
      const selected=id===props.selected,active=props.channels?props.channels.includes(id):id===props.active;
      for (const mat of materials) {
        mat.emissive.set(colors[devices[id].kind]);
        mat.emissiveIntensity=active ? .32 : selected ? .18 : 0;
      }
    }
  }
  function update(next){
    const prev=props;props=next;
    if (currentView!==props.view || (props.view==="vials"&&prev.inspected!==props.inspected)
      || (props.view==="tank"&&props.showRoute!==prev.showRoute)) {
      currentView=props.view;
      if(root)root.children.forEach((tray,i)=>{
        tray.visible=i<4 && (props.view!=="board"||i===0);
        tray.position.y=props.view==="split"?(explode[i]||0):0;
      });
      reset();resize();
    }
    if(prev.active!==next.active||prev.selected!==next.selected||prev.channels!==next.channels){
      highlight();invalidate();
    }
    if(next.vial!==prev.vial || next.labels!==prev.labels || next.flows!==prev.flows ||
       next.playing!==prev.playing || next.lens!==prev.lens || next.enlarged!==prev.enlarged) invalidate();
    hydraulics?.update(props);
    if(next.samples!==prev.samples||next.tank!==prev.tank){
      vials.forEach((vial,i)=>vial.update(next.samples[i]));
      sump?.update(next.tank,next.samples);
      invalidate();
    }
  }
  function build(model){
    root=model.scene.children[0];
    // Do not start the baked NO2 clip. Both live and demo are driven by state.
    const animation=root.children[4];
    if(animation) { root.remove(animation);release(animation); }
    const copied=new Set();
    let collector;
    root.children.forEach(tray=>{
      for(const part of tray.children){
        const original=part.userData.name||part.name;
        if(original==="Concept | waste collector")collector=part;
        if(/^(NO2|NO3|NH3-NH4) \| sample vial$/.test(original))retainVialPlate(part);
        // V20's former source pump occupies the new distilled-water position.
        const mounted=original.match(/^(CH[1-7]|OUT[1-7])\b/)?.[1];
        const channel=mounted==="OUT1"?"OUT6":mounted;
        part.traverse(m=>{
          if(!m.isMesh)return;
          if(channel){
            stripFixedHoses(m,channel);
            if(!m.visible)return;
          }
          if(m.material.name==="b7e5ee"){
            m.material.depthWrite=false;
            m.material.side=THREE.FrontSide;
          }
          // The Fusion export consists of faceted parts, not smooth surfaces.
          m.material.flatShading=true;
          if(original.startsWith("V20 panel")){
            m.material.color.set(0xb7cbd6);
            m.material.roughness=.59;
            const edges=new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry,42),
              new THREE.LineBasicMaterial({color:0x45647c,transparent:true,opacity:.45}));
            m.add(edges);
          }
          if(channel){
            copied.add(m.material);m.material=m.material.clone();
            m.userData.channel=channel;focusables.push(m);
            if(!parts.has(channel))parts.set(channel,[]);
            parts.get(channel).push(m.material);
          }
        });
      }
    });
    copied.forEach(m=>m.dispose());
    xs.forEach((_,i)=>vials.push(createVial(root.children[1],i,focusables)));
    sump=createCollector(root.children[2],collector,focusables);
    scene.add(root);
    hydraulics=createHydraulics(scene,root.children,explode,focusables);
    const state=props;
    props={};currentView=null;update(state);onReady();invalidate();
  }
  function click(e){
    const inTank=props.view==="tank";
    if(props.view==="vials"||props.view==="board"||(inTank&&!props.manual))return;
    if(!dragStart || e.button!==0 || !e.isPrimary || Math.hypot(e.clientX-dragStart[0],e.clientY-dragStart[1])>5)return;
    const r=canvas.getBoundingClientRect();
    // Only the visible drain assembly is pickable in the tank close-up.
    ray.layers.set(camera.layers.isEnabled(collectorLayer)?collectorLayer:0);
    ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/width*2-1,1-(e.clientY-r.top)/height*2),camera);
    const hit=ray.intersectObjects(focusables,false)[0];
    if(hit){
      const data=hit.object.userData;
      if(inTank){
        if(hydraulics.valves.has(data.channel))onPick(data.channel);
      }else onPick(data.collector?"tank":data.vial??data.channel);
    }
  }
  const down=e=>{dragStart=e.isPrimary?[e.clientX,e.clientY]:null};
  canvas.addEventListener("pointerdown",down);canvas.addEventListener("pointerup",click);
  canvas.addEventListener("webglcontextlost",onFailure);
  controls.addEventListener("change",invalidate);
  const observer=new ResizeObserver(resize);observer.observe(host);observer.observe(lens);
  fetch(url,{signal:abort.signal}).then(response=>{
    if(!response.ok)throw new Error("WaterBench GLB unavailable");
    return response.arrayBuffer();
  }).then(b=>new GLTFLoader().parseAsync(b,"")).then(model=>{
    if(dead)release(model.scene);else build(model);
  }).catch(()=>{if(!dead)onFailure()});
  return {
    update,reset,
    zoom(factor){
      camera.zoom=THREE.MathUtils.clamp(camera.zoom*factor,.7,3.3);
      camera.updateProjectionMatrix();invalidate();
    },
    dispose(){
      dead=true;abort.abort();observer.disconnect();cancelAnimationFrame(frame);
      canvas.removeEventListener("pointerdown",down);canvas.removeEventListener("pointerup",click);
      canvas.removeEventListener("webglcontextlost",onFailure);
      controls.dispose();release(scene);renderer.dispose();
    },
  };
}
