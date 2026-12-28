import { vialDrains } from "./twinModel.js";

// Mechanical coordinates (mm) from the V20 assembly, plus the tray index.
// Hoses and manual valve routing are illustrative, not hydraulic measurements.
export const xs=[-97.5,-32.5,32.5];
const motors=[[-130,-75],[-130,-10],[-97.5,82.5],[-32.5,82.5],[32.5,82.5],[97.5,82.5],[130,-75]];
export const flasks=[[-97.5,-45],[-97.5,10],[-32.5,-45],[-32.5,10],[32.5,10],[97.5,10],[97.5,-45]];
// Channel labels stay beside the assembly while their pointers follow the parts.
const left=["CH3","CH2","CH1","OUT6","OUT3","OUT4","OUT7"];
const right=["CH4","CH5","CH6","CH7","OUT2","OUT5"];
const anchors=Object.fromEntries(motors.map(([x,y],i)=>["CH"+(i+1),[x,y,-27.5,1]]));
Object.assign(anchors,{OUT6:[-70,75,-160,1],OUT2:[70,75,-160,1],OUT7:[0,-46,-520,3]});
xs.forEach((x,i)=>{anchors["OUT"+(i+3)]=[x,-23,-333,2]});
export const pins=[left,right].flatMap((group,side)=>group.map((id,i)=>({
  id,anchor:anchors[id],side,y:(side?[.105,.20,.295,.39,.488,.65]:[.105,.20,.295,.405,.575,.69,.87])[i],
})));
// Pump-local +Z points out of the head. Side pumps are turned around world Y.
// The two hose ends meet the left and right openings of the roller head.
export const pumpMounts=Object.fromEntries(motors.map(([x,y],i)=>{
  const turn=i<2?1:i===6?-1:0;
  return ["CH"+(i+1),{position:[x-turn*10,y+(turn?0:10),-27.5],turn}];
}));
pumpMounts.OUT6={position:[-70,92.5,-160],turn:0};
pumpMounts.OUT2={position:[70,92.5,-160],turn:0};
export const valveMounts={
  OUT3:{position:[xs[0],1,-333],tray:2},
  OUT4:{position:[xs[1],1,-333],tray:2},
  OUT5:{position:[xs[2],1,-333],tray:2},
  OUT7:{position:[0,-22,-520],tray:3},
};
// Dedicated camera layer after the individual pump, valve and sample lenses.
export const collectorLayer=1+Object.keys(pumpMounts).length+Object.keys(valveMounts).length+xs.length;
export { vialDrains };
export const inlets=xs.map(x=>[x*.6,-36,-411]);
function port(id,outlet){
  const {position:[x,y,z],turn}=pumpMounts[id];
  const dx=outlet?10:-10;
  return [x+(turn?turn*10:dx),y+(turn?dx*turn:-10),z-24];
}

// A break separates the inlet and outlet of each mechanical component.
// The optional fourth coordinate identifies the tray for the exploded view.
export function hoseSections(id) {
  switch (id) {
    case "OUT2": case "OUT6": {
      const side=id==="OUT2"?1:-1,z=side===1?-151:-139;
      const junction=[xs[1]+side*5,-55,z];
      const [px]=port(id,false),[ox]=port(id,true);
      return [
        [[145*side,-156,-233],[145*side,58,-233],[px,82.5,-213],port(id,false)],
        [port(id,true),[ox,82.5,-201],[125*side,65,-201],[125*side,-50,-201],[125*side,-55,z],junction],
        ...xs.map(x=>[junction,[x+side*5,-24,z],[x+side*5,10,-159],[x+side*5,10,-183]]),
      ];
    }
    case "OUT3": case "OUT4": case "OUT5": {
      const index=vialDrains.indexOf(id),x=xs[index];
      return [
        [[x,10,-258],[x,10,-273],[x,1,-291,2],[x,1,-310,2]],
        [[x,1,-356,2],[x,1,-377,2],[x*.6,-36,-393,2],[...inlets[index],2]],
      ];
    }
    case "OUT7": return [
      [[0,-31,-453,2],[0,-31,-474,2],[0,-22,-486,3],[0,-22,-497,3]],
      [[0,-22,-543,3],[0,-22,-556,3],[0,-156,-556,3]],
    ];
    default: {
      if(!/^CH[1-7]$/.test(id)) return [];
      const i=Number(id[2])-1, a=port(id,false), b=port(id,true);
      const dest=xs[i<2?0:i<5?1:2]+[-5,5,-8,0,8,-5,5][i];
      const lane=-120-9*(i%3),edge=[-120,-82,-63,-8,56,74,118][i];
      return [
        [[...flasks[i],-41],[...flasks[i],-17],[a[0],a[1]-17,-17],
          [a[0],a[1]-17,-70],[a[0],a[1],-70],a],
        [b,[b[0],b[1],-65],[edge,b[1],-68],[edge,lane,-88],[edge,lane,-140],
          [dest,lane,-164],[dest,8,-169],[dest,8,-183]],
      ];
    }
  }
}

export const routeFor=id=>hoseSections(id).flat();
