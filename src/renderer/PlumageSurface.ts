/**
 * Anatomical contour-feather atlas for the continuous pigeon loft.
 *
 * UV v runs from belly to crown, u wraps around the body; the beak faces
 * u=.25. Small overlapping feather fields on the neck have different
 * dimensions from the longer breast feathers and fine facial plumage.
 * All three maps come from one continuous relief field. Colour is keratin
 * variation, never baked directional light or black outline strokes.
 */
import * as THREE from 'three/webgpu';

const SIZE=512;
const clamp=(x:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,x));
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const wrap=(x:number,n:number)=>((x%n)+n)%n;
const hash=(a:number,b:number,c:number)=>{
  let x=Math.imul(a+293,0x45d9f3b)^Math.imul(b+37,0x119de1f3)^Math.imul(c+11,0x3449ef);
  x=Math.imul(x^(x>>>16),0x45d9f3b);
  return ((x^(x>>>16))>>>0)/4294967296;
};
type PixelMaps={albedo:Uint8Array;normal:Uint8Array;roughness:Uint8Array};
let cached:PixelMaps|undefined;

/** Texture is seeded once; RGBA arrays are immutable by convention. */
function makePixels():PixelMaps{
  if(cached)return cached;
  const n=SIZE*SIZE;
  const height=new Float32Array(n);
  const localTone=new Float32Array(n).fill(244);
  const localRoughness=new Float32Array(n).fill(224);
  const albedo=new Uint8Array(n*4),normal=new Uint8Array(n*4),roughness=new Uint8Array(n*4);
  // Upper rows are progressively fine. The loft's v parameter is not
  // a linear metre scale; the smaller steps match its finer skull rings.
  const bands=[
    {from:0,to:.22,rows:9,columns:32},
    {from:.22,to:.48,rows:13,columns:40},
    {from:.48,to:.72,rows:16,columns:48},
    {from:.72,to:1,rows:18,columns:51},
  ];
  let row=0;
  for(const band of bands){
    const rowPitch=(band.to-band.from)*SIZE/band.rows;
    for(let r=0;r<band.rows;r++,row++){
      const v=band.from+(r+.5)*(band.to-band.from)/band.rows;
      // Real crown circumference narrows near the pole, so reduce the count.
      const cols=v>.89?Math.max(14,Math.round(band.columns*(1-.63*smooth(.89,1,v)))):band.columns;
      const pitch=SIZE/cols;
      for(let c=0;c<cols;c++){
        const rand=hash(row,c,0),rand2=hash(row,c,1),rand3=hash(row,c,2);
        const cx=(c+.5+.5*(row%2)+(rand-.5)*.53)*pitch;
        const cy=band.from*SIZE+(r+.5)*rowPitch+(rand2-.5)*rowPitch*.56;
        const length=rowPitch*(1.72+.57*rand3),halfWidth=pitch*(.51+.20*hash(row,c,3));
        const lean=(hash(row,c,4)-.5)*pitch*.48;
        const root=cy+length*.42,tip=root-length;
        const amplitude=v>.72?.70:v>.48?.93:1.04;
        for(let y=Math.max(0,Math.floor(tip));y<=Math.min(SIZE-1,Math.ceil(root));y++){
          // Feather tip points down the body, generally towards the tail.
          const t=clamp((root-(y+.5))/length,0,1);
          const breadth=Math.max(.08,Math.pow(Math.sin(Math.PI*t),.55));
          const width=halfWidth*breadth;
          const center=cx+lean*t;
          for(let x=Math.floor(center-width-1);x<=Math.ceil(center+width+1);x++){
            const s=(x+.5-center)/width,edge=Math.abs(s);
            if(edge>=1)continue;
            // Rounded, thin, overlapping tips with an irregular vane edge.
            const rim=1-smooth(.55,1,edge);
            const ends=smooth(0,.21,t)*(1-smooth(.75,1,t));
            const barb=.5+.5*Math.cos(2*Math.PI*(t*(5.2+rand3*2)-edge*1.35+.15*Math.sin(t*7+s*2)));
            const ridge=Math.exp(-((s/.12)**2));
            const h=amplitude*rim*ends*(.16+.34*t+.12*barb+.045*ridge);
            const idx=y*SIZE+wrap(x,SIZE);
            if(h<=height[idx]!)continue;
            height[idx]=h;
            // Cream roots and white exposed vanes are intentionally close in
            // value: relief, not dark outlines, describes the tiny feathers.
            localTone[idx]=239+6*rand+3.4*t+1.7*barb-2.0*(1-rim);
            localRoughness[idx]=221+9*rand2+5*edge-7*barb;
          }
        }
      }
    }
  }
  // Pole and forehead transitions are soft; the cheeks retain the fine
  // feather field. Horizontal noise is periodic to match the skin seam.
  for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
    const u=(x+.5)/SIZE,v=(y+.5)/SIZE;
    const front=.5+.5*Math.sin(2*Math.PI*u);
    const forehead=smooth(.74,.91,v)*smooth(.78,.97,front);
    const poles=smooth(0,.055,v)*(1-smooth(.95,1,v));
    const fine=poles*(1-.60*forehead);
    const i=y*SIZE+x,j=i*4;
    const grain=(hash(x,y,7)-.5)*.045;
    height[i]=(height[i]!+grain)*fine;
    const shade=244+(localTone[i]!-244)*fine+(hash(x,y,9)-.5)*2.1*fine;
    albedo.set([Math.round(shade),Math.round(shade-1.6),Math.round(shade-4.8),255],j);
    const r=Math.round(224+(localRoughness[i]!-224)*fine);
    roughness.set([r,r,r,255],j);
  }
  // Central differences share the same periodic u and clamped v boundary
  // as the atlas, avoiding a bright seam and a discontinuous forehead.
  const at=(x:number,y:number)=>height[clamp(y,0,SIZE-1)*SIZE+wrap(x,SIZE)]!;
  for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
    const dx=(at(x-1,y)-at(x+1,y))*.99;
    const dy=(at(x,y-1)-at(x,y+1))*.99;
    const inv=1/Math.hypot(dx,dy,1),i=(y*SIZE+x)*4;
    normal.set([Math.round(127.5*(1+dx*inv)),Math.round(127.5*(1+dy*inv)),Math.round(127.5*(1+inv)),255],i);
  }
  return cached={albedo,normal,roughness};
}

export function buildBodyPlumageMaps(){
  const data=makePixels();
  const texture=(pixels:Uint8Array,colorSpace:string)=>{
    const tex=new THREE.DataTexture(pixels,SIZE,SIZE,THREE.RGBAFormat,THREE.UnsignedByteType);
    tex.colorSpace=colorSpace;
    tex.wrapS=THREE.RepeatWrapping;tex.wrapT=THREE.ClampToEdgeWrapping;
    tex.minFilter=THREE.LinearMipmapLinearFilter;tex.magFilter=THREE.LinearFilter;
    tex.generateMipmaps=true;tex.anisotropy=4;tex.needsUpdate=true;
    return tex;
  };
  return {albedo:texture(data.albedo,THREE.SRGBColorSpace),normal:texture(data.normal,THREE.NoColorSpace),
    roughness:texture(data.roughness,THREE.NoColorSpace)};
}
