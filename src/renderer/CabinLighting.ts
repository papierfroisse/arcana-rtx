/** Shared geometry and lighting intent for the actual forest-window aperture. */
export type XYZ=readonly [number,number,number];
export const WINDOW_OPENING={left:-1.55,right:-.29,bottom:-.28,top:.86,z:-1.96,depth:.18} as const;
export const CABIN_WALL={left:-2.42,right:2.42,bottom:-.78,top:2.42,stoneTop:.47} as const;
export const WINDOW_KEY={
  position:[-1.29,.87,-2.60] as XYZ,
  target:[-.06,.055,-.05] as XYZ,
  color:'#B4DFFF',
  intensity:8.4,
  distance:5.5,
  angle:Math.PI*.205,
  penumbra:.62,
  decay:1.55,
  swayX:.018,
  swayZ:.012,
} as const;
export type WallPanel={left:number;right:number;bottom:number;top:number;surface:'stone'|'plaster'};

/** Panels tile the back wall except for the exact opening. No light leaks
 * over the header, no hidden wall lying across the glazing. */
export function backWallPanels():WallPanel[]{
  const w=CABIN_WALL,o=WINDOW_OPENING;
  return [
    {left:w.left,right:o.left,bottom:w.bottom,top:w.stoneTop,surface:'stone'},
    {left:w.left,right:o.left,bottom:w.stoneTop,top:w.top,surface:'plaster'},
    {left:o.left,right:o.right,bottom:w.bottom,top:o.bottom,surface:'stone'},
    {left:o.left,right:o.right,bottom:o.top,top:w.top,surface:'plaster'},
    {left:o.right,right:w.right,bottom:w.bottom,top:w.stoneTop,surface:'stone'},
    {left:o.right,right:w.right,bottom:w.stoneTop,top:w.top,surface:'plaster'},
  ];
}

export function windowTarget(t:number):XYZ {
  const [x,y,z]=WINDOW_KEY.target;
  return [x+Math.sin(t*.45)*WINDOW_KEY.swayX,y,z+Math.cos(t*.38)*WINDOW_KEY.swayZ];
}

export function windowRayAt(z:number,target:XYZ=WINDOW_KEY.target):XYZ {
  const [x,y,z0]=WINDOW_KEY.position;
  const k=(z-z0)/(target[2]-z0);
  return [x+(target[0]-x)*k,y+(target[1]-y)*k,z];
}

/** Coordinated but not periodic single-sine light variation. Both hearth
 * sources use the same pulse so the ash, masonry and table stay coherent. */
export function hearthFlicker(t:number):number{
  return 1+Math.sin(t*7.8)*.10+Math.sin(t*18.4)*.045+
    Math.cos(t*4.3)*.07+Math.sin(t*27.1)*.025;
}
export const HEARTH_LIGHTING={
  inner:{color:'#FF9857',intensity:.68,distance:1.55,decay:1.75},
  spill:{color:'#FFB779',intensity:3.85,distance:4.7,angle:Math.PI*.29,penumbra:.82,decay:1.8},
  position:[0,.245,.27] as XYZ,
  target:[-.75,.34,1.8] as XYZ,
} as const;
