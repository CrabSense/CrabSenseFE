import * as T from 'three'

export const legUnderside=0xb28b50
export const limbTint=.54

// Tileable, packed pigment and microrelief fields. A single texture serves
// all animals. It is sampled in shell or joint space, never screen space.
export function cuticleTexture(){
  const n=512,pixels=new Uint8Array(n*n*4)
  let seed=97
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const noise=Float32Array.from({length:n*n},random)
  const fade=t=>t*t*(3-2*t)
  function value(x,y,period){
    const u=x%n/period,v=y%n/period,k=n/period,i=Math.floor(u),j=Math.floor(v)
    const a=fade(u-i),b=fade(v-j),r=(i+1)%k,s=((j+1)%k)*n
    return (1-b)*((1-a)*noise[i+j*n]+a*noise[r+j*n])+b*((1-a)*noise[i+s]+a*noise[r+s])
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=4*(y*n+x)
    const u=x+value(x,y,16)*9,v=y+value(y,x,16)*9
    pixels[i]=255*(.38*value(u,v,64)+.28*value(u,v,32)+.2*value(u,v,16)+.14*value(u,v,8))
    pixels[i+1]=255*(.5*value(u,v,8)+.28*value(u,v,4)+.22*value(u,v,2))
    pixels[i+2]=noise[y*n+x]*255
  }
  // The fourth channel is a height field of small raised golden granules.
  // Wrap splats at the edges so a change of individual never shows a seam.
  for(let i=0;i<5400;i++){
    const x=random()*n,y=random()*n,r=1.06+random()**3*1.89
    const strength=95+random()*160
    for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){
      const u=Math.round(x)+dx,v=Math.round(y)+dy
      const q=1-((u-x)**2+(v-y)**2)/(r*r)
      if(q<=0)continue
      const k=4*((v+n)%n*n+(u+n)%n)+3
      pixels[k]=Math.max(pixels[k],strength*q*q)
    }
  }
  const tex=new T.DataTexture(pixels,n,n)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.generateMipmaps=true
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.magFilter=T.LinearFilter
  tex.needsUpdate=true
  return tex
}


export function crabMaterial(kind,detail,cuticle){
  const shell=kind==='shell'
  const bead=kind==='bead'
  const blade=kind==='flipper'||kind==='paddle'
  const ventral=['apron','cheeks','sternum','maxilliped','palp','coxa','thorax'].includes(kind)
  const enamel=kind==='tooth'||kind==='thumb'
  const hard=blade||['palm','carpus','merus','shin','wrist','arm','socket'].includes(kind)
  const mat=new T.MeshStandardMaterial({vertexColors:!bead,
    roughness:bead?.255:enamel?.32:shell?.335:hard?.31:.38})
  const finish=bead?'joint':shell?'carapace':kind==='apron'?'apron':ventral?'ivory':hard?'armor':'cuticle'
  mat.customProgramCacheKey=()=>blade?(detail?'swimmer':'swimmer-distant'):detail?finish:'distant'
  mat.onBeforeCompile=shader=>{
    if(blade){
      shader.uniforms.uLegUnderside={value:new T.Color(legUnderside)}
      shader.vertexShader='uniform vec3 uLegUnderside;\n'+shader.vertexShader
    }
    shader.vertexShader='attribute vec2 variation; varying vec2 vVariant; varying vec2 vCuticle;\n'+
      shader.vertexShader.replace('#include <color_vertex>',`
        #include <color_vertex>
        ${blade?`
          // A mirrored swimming leg reverses its local Z. Keep the warmer
          // underside facing the floor even as the ankle turns or the camera orbits.
          float underside=smoothstep(.0,.68,-position.z*sign(instanceMatrix[2].y));
          vec3 legTone=uLegUnderside*mix(vec3(1.),instanceColor,${limbTint});
          vColor.rgb=mix(vColor.rgb,legTone,.84*underside);
        `:''}
        vVariant = variation;
        vCuticle = uv + vec2(variation.y,fract(variation.y * 2.73));
      `)
    shader.fragmentShader='varying vec2 vVariant; varying vec2 vCuticle;\n'+shader.fragmentShader
    let pigment=''
    if(detail&&!bead){

      shader.uniforms.uCuticle={value:cuticle}
      shader.fragmentShader='uniform sampler2D uCuticle;\n'+shader.fragmentShader
      pigment=ventral?`
        vec4 cells = texture2D(uCuticle, vCuticle);
        vec4 pores = texture2D(uCuticle, vCuticle*2.35);
        float grain = cells.a*.47 + pores.a*.18;
        float freckle = smoothstep(.67,.84,cells.g+.18*(pores.b-.5));
        diffuseColor.rgb *= 1.+.78*(cells.r-.5)+.34*(cells.g-.5)+.21*(pores.b-.5);
        diffuseColor.rgb *= 1.-vec3(.22,.39,.54)*freckle;
      `:`
        vec4 cells = texture2D(uCuticle, vCuticle);
        vec4 pores = texture2D(uCuticle, vCuticle*2.35);
        float fleck = smoothstep(.70,.86,cells.g+.11*(pores.g-.5));
        float shadows = smoothstep(.59,.77,pores.r+.28*cells.g-.14);
        // Irregular brown freckles in the paler zones of the claws and paddles.
        float mottle = smoothstep(.66,.77,cells.r+.39*(cells.g-.5));
        float warm = smoothstep(.09,.42,diffuseColor.r)*(1.-smoothstep(.7,.94,diffuseColor.r));
        diffuseColor.rgb *= 1.-vec3(.36,.58,.55)*mottle*warm;
        diffuseColor.rgb *= clamp(1.+1.05*(cells.r-.5)+.62*(cells.g-.5)+.37*(cells.b-.5)-.46*shadows,.31,1.9);
        diffuseColor.rgb += vec3(.062,.047,.021)*fleck*${shell?'.43':'.88'};
        diffuseColor.rgb *= 1.-.54*smoothstep(.814,.93,pores.g+.14*cells.b);
        float grain = cells.a + .32*pores.a;
        float bronze = smoothstep(.12,.74,grain);
        diffuseColor.rgb += vec3(.23,.116,.028)*bronze*${shell?'1.':hard?'.87':'.23'};
      `
      if(kind==='apron')pigment+=`
        float cloudy=smoothstep(.35,.69,cells.r+.24*(pores.r-.5)+.21*(cells.g-.5));
        diffuseColor.rgb *= mix(vec3(.75,.84,.97),vec3(1.18,1.08,.93),cloudy);
      `
      if(blade)pigment+=`
        // Mottled, staggered scales on both flattened parts of the swimming foot.
        vec2 grid = vCuticle*22. + .52*(cells.rg-.5);
        grid.x += .5*mod(floor(grid.y),2.);
        float mask = 1.-smoothstep(.18,.47,length(fract(grid)-.5)+.18*(pores.g-.5));
        // Preserve the individual's hue in the spots as well as the base.
        diffuseColor.rgb*=.89+mask*(.46+.53*cells.r);
      `
      shader.fragmentShader=shader.fragmentShader
        .replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          roughnessFactor=clamp(roughnessFactor+.18*(cells.r-.5)+.19*(pores.g-.5)-.095*grain,.19,.53);
        `)
        .replace('#include <normal_fragment_maps>',`
          #include <normal_fragment_maps>
          // Differentiate the fine relief on the moving surface, in view space.
          float relief=.000134*(grain+.37*cells.b+.49*pores.g);
          vec3 du=dFdx(-vViewPosition), dv=dFdy(-vViewPosition);
          vec3 U=cross(dv,normal), V=cross(normal,du);
          float area=dot(du,U);
          vec3 grad=dFdx(relief)*U+dFdy(relief)*V;
          normal=normalize(normal-sign(area)*grad/max(abs(area),.000000001));
        `)
        .replace('#include <opaque_fragment>',`
          // Broad softboxes reflected in the wet curved shell.
          vec3 shine=reflect(-geometryViewDir,normal);
          float strip=pow(max(0.,dot(shine,normalize(vec3(-.55,.72,.51)))),48.);
          float glint=pow(max(0.,dot(shine,normalize(vec3(.46,.74,.18)))),180.);
          float pin=pow(max(0.,dot(shine,normalize(vec3(-.08,.32,1.)))),370.);
          float rim=pow(1.-clamp(dot(normal,geometryViewDir),0.,1.),4.);
          outgoingLight += vec3(.94,.98,1.)*(.064*strip+.26*glint+.047*rim+.21*pin)*(.55+cells.g);
          #include <opaque_fragment>
        `)
    }
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      ${pigment}
      if(vVariant.x>0.) {
        // Keep the eyes dark and retain the individual markings under the soft cuticle.
        float luma=dot(diffuseColor.rgb,vec3(.35,.55,.10));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.24,.46,.32)*(.52+1.6*luma),
          .47*smoothstep(.006,.045,luma));
      }
      if(vVariant.x<0.) {
        float warmth=dot(diffuseColor.rgb,vec3(.54,.36,.10));
        diffuseColor.rgb=vec3(.105,.052,.012)+vec3(1.15,.73,.315)*warmth;
      }
    `)
  }
  return mat
}
