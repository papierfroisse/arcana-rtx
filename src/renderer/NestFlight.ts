import * as T from 'three/webgpu';
import {SQUIKY_PERCH as home} from './SquikyMotion.ts';
import {CLOTH_SURFACE} from './TableLayout.ts';
import type {DealPose} from './SquikyDeal.ts';

export const pickup=1.38,delivery=3.35,endFlight=5.75;
const reach=.167,height=CLOTH_SURFACE+.017;
export const paperStart=()=>new T.Vector3(home.x+reach*Math.sin(home.yaw),height,home.z+reach*Math.cos(home.yaw));

// Fold edges share the origin held between the mandibles. One draw call.
export function paperBird(stage:number){
  const vertices:number[]=[],colors:number[]=[];
  const base=new T.Color([0xffe6ae,0x628eac,0xe68c58,0xffefca,0xffba39][stage-1]??0xffe6ae);
  function face(shade:number,...xyz:number[]){
    vertices.push(...xyz);
    const c=base.clone().multiplyScalar(shade);
    for(let i=0;i<3;i++)colors.push(c.r,c.g,c.b);
  }
  for(const s of [-1,1]){
    face(.7,0,0,0, s*7,-14,8, 0,-16,28);
    face(1,0,0,0, s*7,-14,8, s*31,12,22);
    face(.52,s*31,12,22, s*7,-14,8, s*5,-7,22);
    face(.86,s*7,-14,8, 0,-16,28, 0,7,44);
    face(.64,0,-16,28, s*5,-7,22, 0,13,32);
    face(1,0,13,32, s*3,8,30, 0,7,41);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.scale(.001,.001,.001);geo.computeVertexNormals();
  return new T.Mesh(geo,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.92}));
}

export function flight(t:number){
  const ease=(a:number,b:number)=>T.MathUtils.smoothstep(t,a,b);
  const dip=ease(.91,pickup)*(1-ease(1.48,1.98));
  const away=ease(2.12,3.22)*(1-ease(3.63,5.08));
  const lift=ease(2,2.4)*(1-ease(4.81,5.14));
  const open=ease(1.86,2.18)*(1-ease(5,5.45));
  const wave=(t-1.86)*Math.PI*6;
  const pose:DealPose={
    phase:'carry',root:new T.Vector3(home.x,home.y,home.z),
    yaw:home.yaw+1.53*ease(2,2.76)-2.85*ease(3.49,4.43)+1.32*ease(4.52,5.12),
    gripY:.155+dip*(height-.155)-.036*ease(.32,.68)*(1-ease(.75,1.15)),
    forward:.128+dip*(reach-.128),lookYaw:-.28*ease(.22,.53)*(1-ease(.63,.98)),
    lookRoll:.32*ease(.23,.59)*(1-ease(.69,1.02)),
    jaw:.16*(ease(1.2,1.35)*(1-ease(1.35,1.43))+ease(3.29,delivery)*(1-ease(3.4,3.54))),
    entryBlend:ease(0,.35),walk:0,distance:0,attached:t>=pickup&&t<delivery,
    placed:t>=delivery,done:t>=endFlight,blink:ease(5.2,5.29)*(1-ease(5.29,5.4))
  };
  return {pose,away,lift,open,wave};
}
