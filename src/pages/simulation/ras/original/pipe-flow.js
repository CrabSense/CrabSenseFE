import * as T from 'three'

const colors={feed:0x0084fa,overflow:0x00bda8,drain:0x0070ee,mixed:0x009ccb,clean:0x00acdf,sludge:0xd79344}
export const clearPVC=new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  vertexShader:`
    varying vec3 n;
    void main(){
      n=normalMatrix*normal;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader:`
    varying vec3 n;
    void main(){
      vec3 normal=normalize(n);
      float rim=pow(1.-abs(normal.z),2.);
      float shine=pow(max(dot(normal,normalize(vec3(-.35,.68,.65))),0.),27.);
      vec3 tint=mix(vec3(.24,.54,.69),vec3(.025,.14,.24),rim);
      gl_FragColor=vec4(tint+shine*.88,.16+rim*.64+shine*.32);
      #include <colorspace_fragment>
    }`
})

// Tube UVs point downstream. The phase is integrated by the simulation, so
// paused water is stationary and each flow change preserves the current wave.
export function stream(parent,name,path,radius,kind,segments=1,unitScale=1){
  const length=path.getLength()*unitScale
  const uniforms={
    tint:{value:new T.Color(colors[kind])},
    radius:{value:radius},width:{value:1},phase:{value:0},
    cycles:{value:kind==='clean'?Math.max(1,Math.round(length/.34)):Math.max(1,length/(kind==='mixed'?.2:.235))},
    taper:{value:kind==='mixed'?.58:0}
  }
  const material=new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      uniform float width, radius, taper;
      varying vec2 coords;
      varying vec3 n;
      void main(){
        coords=uv;
        n=normalMatrix*normal;
        float scale=width*(1.-taper*(1.-smoothstep(0.,.29,uv.x)));
        vec3 p=position-normal*radius*(1.-scale);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform vec3 tint;
      uniform float cycles,phase;
      varying vec2 coords;
      varying vec3 n;
      void main(){
        vec3 normal=normalize(n);
        float a=coords.y*6.2831853;
        float x=coords.x*cycles-phase;
        float facing=abs(normal.z);
        float tip=fract(x+.15*(1.-facing));
        float wake=pow(tip,5.)*(1.-smoothstep(.94,1.,tip));
        float glint=pow(max(dot(normal,normalize(vec3(-.42,.74,.55))),0.),14.);
        float foam=pow(.5+.5*sin(a*8.+1.8*sin(a*3.+x*6.2831853)),7.);
        float flecks=foam*pow(.5+.5*cos(12.56637*x+5.*sin(a*3.)),8.);
        vec3 water=tint*(.48+.65*facing+.14*sin(a*4.+6.2831853*x));
        water=mix(water,vec3(.88,1.,1.),clamp(.36*glint+.88*wake+.64*flecks,0.,1.));
        gl_FragColor=vec4(water,1.);
        #include <colorspace_fragment>
      }`
  })
  // Seal the free surfaces at the box outlets and where a thinner
  // stream meets a fuller one. Use the same vertices as the moving rim.
  const sides=20
  const geometry=new T.TubeGeometry(path,segments,radius,sides,false)
  const faces=Array.from(geometry.index.array)
  const end=segments*(sides+1)
  for(let j=1;j<sides-1;j++){
    faces.push(0,j,j+1, end,end+j+1,end+j)
  }
  geometry.setIndex(faces)
  const tube=new T.Mesh(geometry,material)
  tube.name=name
  tube.visible=false
  parent.add(tube)
  return (rate,motion,capacity)=>{
    tube.userData.litersPerHour=rate
    tube.visible=rate>0
    if(!tube.visible)return
    uniforms.width.value=.24+.72*Math.sqrt(Math.min(1,rate/capacity))
    uniforms.phase.value=(motion*2.8)%1
  }
}
