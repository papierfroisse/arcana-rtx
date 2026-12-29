/** Shared geometry and lighting intent for the actual forest-window aperture. */
export type XYZ=readonly [number,number,number];
export const WINDOW_OPENING={left:-1.55,right:-.29,bottom:-.28,top:.86,z:-1.96,depth:.18} as const;
export const CABIN_WALL={left:-2.42,right:2.42,bottom:-.78,top:2.42,stoneTop:.47} as const;
export const WINDOW_KEY={
  position:[-1.29,.87,-2.60] as XYZ,
  target:[-.06,.055,-.05] as XYZ,
  color:'#A5D3FF',
  intensity:9.6,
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
  spill:{color:'#FFA968',intensity:5.85,distance:4.7,angle:Math.PI*.29,penumbra:.82,decay:1.8},
  position:[0,.245,.27] as XYZ,
  target:[-.75,.34,1.8] as XYZ,
} as const;

/** One shared metric rig for desktop and mobile. The only shadowed light
 * remains the window; the others approximate interreflections and local flames. */
export const CABIN_LOOK={
  exposure:1.04,environmentIntensity:.41,
  sky:'#BDD5E9',ground:'#62452F',hemisphere:.38,
  bounce:{color:'#FFE4C5',intensity:.37,position:[.9,.85,.5] as XYZ},
} as const;
export const FIREPLACE={position:[.98,-.32,-1.62] as XYZ,yaw:-.20,openingRadius:.29,springY:.35} as const;
export const TABLE_CANDLE={
  position:[-.414,.002,-.255] as XYZ,portraitPosition:[-.288,.002,-.177] as XYZ,widePosition:[-.585,.002,-.28] as XYZ,
  flameY:.097,lightY:.132,color:'#FFBD73',intensity:.38,distance:1.12,decay:1.78,
} as const;

export function candleFlicker(t:number,phase:number):number{
  return 1+Math.sin(t*6.8+phase)*.063+Math.cos(t*14.3+phase*1.7)*.027+
    Math.sin(t*2.7+phase*.6)*.035;
}

/** Seconds since the downstroke. Air reaches the wick a little later,
 * bends the tip away from the table, then lets it spring back once. */
export function wickResponse(age:number):number{
  if(age<=.045||age>=.64)return 0;
  const u=(age-.045)/.595;
  return Math.sin(2*Math.PI*u)*Math.sin(Math.PI*u)*Math.exp(-5*u)*4.8;
}

/** The wick stays lit even during the strongest stroke. */
export function candleOutput(t:number,wind:number):number{
  return candleFlicker(t,.9)*(1-.24*Math.abs(wind));
}

/** Short low-energy event, not an endlessly coloured/pulsating crystal. */
export function crystalShimmer(age:number):number{
  if(age<0||age>=2.0)return 0;
  return Math.sin(Math.PI*age/2)**2;
}

export const REFLECTION_ORIGIN=[.10,.13,-.12] as XYZ;
export const CABIN_TABLE={halfWidth:.79,halfDepth:.57,top:-.001,
  linenHalfWidth:.52,linenMinZ:-.40,linenMaxZ:.38} as const;

/** Broad woodland light transmission, with no second set of painted window
 * bars (the actual mullions already cast those shadows). Neutral linear
 * values preserve the blue-hour spectrum of the real key. */
export function forestWindowTransmission(u:number,v:number):number{
  const x=(u-.5)*2,y=(v-.5)*2;
  const canopy=.5+.5*Math.sin(6.6*x+2.3*Math.sin(3.2*y))*Math.cos(6.1*y-1.6*Math.sin(x*5));
  const leaves=.5+.5*Math.sin(14.5*x+8.1*y+Math.sin(y*12))*Math.sin(11.9*y-4.3*x);
  return .78+.15*canopy+.06*leaves;
}
const clamp01=(x:number)=>Math.max(0,Math.min(1,x));
const smooth=(a:number,b:number,x:number)=>{const t=clamp01((x-a)/(b-a));return t*t*(3-2*t);};

/** Linear HDR radiance proxy for the interior as seen from the reading table.
 * This is intentionally a small, static approximation, not live ray tracing.
 * The dark room, diamond window and hearth correspond to the real geometry;
 * no view-independent studio lamps or exterior light leaking through walls. */
export function cabinRadiance(direction:XYZ):XYZ{
  const [dx,dy,dz]=direction;
  const [ox,oy,oz]=REFLECTION_ORIGIN;
  const tx=dx===0?Infinity:((dx>0?CABIN_WALL.right:CABIN_WALL.left)-ox)/dx;
  const ty=dy===0?Infinity:((dy>0?2.15:CABIN_WALL.bottom)-oy)/dy;
  const tz=dz===0?Infinity:((dz>0?2.42:WINDOW_OPENING.z)-oz)/dz;
  let t=Math.min(tx,ty,tz);
  // Down-facing rays near the bird/reading area hit the very real oak and
  // linen tabletop before the floor. This fixes the lower hemisphere of
  // the probe: reflections and diffuse IBL use the surrounding surface.
  const table= CABIN_TABLE;
  const tabletopT=dy<0?(table.top-oy)/dy:Infinity;
  const hitTable=tabletopT<t&&Math.abs(ox+tabletopT*dx)<table.halfWidth&&Math.abs(oz+tabletopT*dz)<table.halfDepth;
  if(hitTable)t=tabletopT;
  const x=ox+t*dx,y=oy+t*dy,z=oz+t*dz;
  const grain=.87+.13*Math.cos(x*7.7+Math.sin(z*4.1))*Math.cos(y*5.2);
  let r=.072*grain,g=.048*grain,b=.032*grain;
  if(t===ty&&dy<0){r=.10*grain;g=.086*grain;b=.063*grain;}
  if(t===ty&&dy>0){r=.055*grain;g=.039*grain;b=.026*grain;}
  if(hitTable){
    const linen=Math.abs(x)<table.linenHalfWidth&&z>table.linenMinZ&&z<table.linenMaxZ;
    // Diffuse, low-energy radiance estimate, not the albedo of an emissive
    // tabletop. The two woods/cloth regions have distinct reflected colour.
    const textile=.94+.06*Math.sin(x*53)*Math.cos(z*47);
    const wood=.90+.10*Math.sin(x*8+z*38+Math.sin(x*29));
    if(linen){r=.103*textile;g=.095*textile;b=.063*textile;}
    else{r=.161*wood;g=.112*wood;b=.069*wood;}
    const [cx,,cz]=TABLE_CANDLE.position;
    const pool=Math.exp(-((x-cx)**2+(z-cz)**2)/.022);
    r+=.065*pool;g+=.031*pool;b+=.009*pool;
  }

  if(t===tz&&dz<0){
    const w=WINDOW_OPENING,cx=(w.left+w.right)/2,cy=(w.bottom+w.top)/2;
    const u=x-cx,v=y-cy;
    if(x>w.left&&x<w.right&&y>w.bottom&&y<w.top){
      const edge=Math.min(x-w.left,w.right-x,y-w.bottom,w.top-y);
      const line=(n:number)=>Math.abs(n-Math.round(n/.205)*.205);
      const diamond=Math.min(line(u-v*.47),line(u+v*.47));
      const bars=Math.min(Math.abs(u),Math.abs(v-.04));
      const mask=smooth(.008,.045,edge)*smooth(.004,.012,diamond)*smooth(.015,.031,bars);
      const trees=.72+.28*Math.sin(u*19+Math.sin(v*6))*Math.sin(v*13+2);
      const sky=1.5+2.7*smooth(-.52,.52,v);
      r+=mask*sky*trees*.51;g+=mask*sky*trees*.79;b+=mask*sky*trees;
    }
  }

  // The actual rotated fireplace mouth sits in front of the back wall.
  const [fx,fy,fz]=FIREPLACE.position,c=Math.cos(FIREPLACE.yaw),s=Math.sin(FIREPLACE.yaw);
  const lx=c*(ox-fx)-s*(oz-fz),lz=s*(ox-fx)+c*(oz-fz);
  const ldx=c*dx-s*dz,ldz=s*dx+c*dz;
  if(ldz<0){
    const ht=(.24-lz)/ldz;
    const hx=lx+ht*ldx,hy=oy-fy+ht*dy;
    const radius=FIREPLACE.openingRadius;
    if(ht>0&&ht<t&&Math.abs(hx)<radius&&hy>.12&&hy<FIREPLACE.springY+Math.sqrt(radius*radius-hx*hx)){
      const flame=Math.exp(-((hx/.19)**2+((hy-.31)/.17)**2));
      const tongues=.72+.28*Math.sin(hx*49+Math.sin(hy*18));
      r=.11+flame*tongues*6.0;g=.052+flame*tongues*2.42;b=.013+flame*tongues*.40;
    }
  }
  // Small actual candle-flame highlight, never a large spherical studio light.
  const [px,py,pz]=TABLE_CANDLE.position;
  const vx=px-ox,vy=py+.123-oy,vz=pz-oz;
  const along=vx*dx+vy*dy+vz*dz;
  if(along>0&&along<t){
    const d2=(vx-along*dx)**2+(vy-along*dy)**2+(vz-along*dz)**2;
    const flame=Math.exp(-d2/.00013);
    r+=flame*8.0;g+=flame*4.6;b+=flame*1.48;
  }
  return [r,g,b];
}

/** Three's equirectangular convention: +X is the middle longitude;
 * the first row is the south pole (DataTexture.flipY=false). */
export function reflectionDirection(u:number,v:number):XYZ{
  const phi=(u-.5)*Math.PI*2,theta=(v-.5)*Math.PI;
  const c=Math.cos(theta);
  return [Math.cos(phi)*c,Math.sin(theta),Math.sin(phi)*c];
}
