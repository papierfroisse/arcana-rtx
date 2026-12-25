/**
 * Deterministic keratin microstructure for Squiky's flight and contour feathers.
 * The vane UV has its root at v=0 and tip at v=1. Relief, colour and roughness
 * are correlated, not baked lighting: the fibres respond to the actual fire
 * and window illumination in the scene.
 */
import * as THREE from 'three/webgpu';

const WIDTH=128,HEIGHT=256;
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
type SurfacePixels={albedo:Uint8Array;normal:Uint8Array;roughness:Uint8Array};

let pixels:SurfacePixels|undefined;
function microstructure():SurfacePixels {
  if(pixels)return pixels;
  const count=WIDTH*HEIGHT;
  const relief=new Float32Array(count);
  const albedo=new Uint8Array(count*4),normal=new Uint8Array(count*4),roughness=new Uint8Array(count*4);
  for(let y=0;y<HEIGHT;y++){
    const v=y/(HEIGHT-1);
    for(let x=0;x<WIDTH;x++){
      const u=x/(WIDTH-1),s=u*2-1,edge=Math.abs(s);
      // Slant the paired barbs towards the tip, with a slow bend and a
      // minute change in spacing rather than uniform printed stripes.
      const shaftWidth=.030*(1-.63*v)+.005;
      const shaft=Math.exp(-((s/shaftWidth)**2));
      const phase=2*Math.PI*(66*v-8.7*edge-.9*edge*edge+.24*Math.sin(v*18+edge*6));
      const barb=.5+.5*Math.cos(phase);
      const barbule=.5+.5*Math.sin(2*Math.PI*(13*s+29*v)+.75*Math.sin(v*17));
      const grain=.5+.5*Math.sin(x*12.9898+y*78.233+Math.sin(x*1.173+y*2.813)*2);
      const taper=Math.sin(Math.PI*clamp(v*1.07,0,1))**.35;
      const i=y*WIDTH+x,j=i*4;
      relief[i]=(.29*barb+.07*barbule+.025*grain)*(1-.9*shaft)+.83*shaft*taper+.17*(1-edge*edge);
      const tone=245+3.1*barb+1.35*barbule+1.25*grain-8*edge**5-5.8*(1-v)**3-3.5*shaft;
      albedo.set([clamp(Math.round(tone),0,255),clamp(Math.round(tone-1.6),0,255),clamp(Math.round(tone-4.1),0,255),255],j);
      const r=Math.round(clamp(213+16*edge**3-11*barb-20*shaft+4*grain,0,255));
      roughness.set([r,r,r,255],j);
    }
  }
  // Central-difference tangent-space normals from the same relief. The
  // gradient is evaluated in texel units; the shaft is matte, not metallic.
  const at=(x:number,y:number)=>relief[clamp(y,0,HEIGHT-1)*WIDTH+clamp(x,0,WIDTH-1)]!;
  for(let y=0;y<HEIGHT;y++)for(let x=0;x<WIDTH;x++){
    const dx=(at(x-1,y)-at(x+1,y))*.50;
    const dy=(at(x,y-1)-at(x,y+1))*.50;
    const inv=1/Math.hypot(dx,dy,1),i=(y*WIDTH+x)*4;
    normal.set([Math.round(127.5*(1+dx*inv)),Math.round(127.5*(1+dy*inv)),Math.round(127.5*(1+inv)),255],i);
  }
  return pixels={albedo,normal,roughness};
}

/** Separate texture instances per rig (so disposing a scene cannot break
 * another); deterministic read-only pixel arrays are shared across rigs. */
export function buildVaneMaps(){
  const p=microstructure();
  const texture=(data:Uint8Array,colorSpace:string)=>{
    const tex=new THREE.DataTexture(data,WIDTH,HEIGHT,THREE.RGBAFormat,THREE.UnsignedByteType);
    tex.colorSpace=colorSpace;
    tex.magFilter=THREE.LinearFilter;
    tex.minFilter=THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps=true;
    tex.anisotropy=4;
    tex.needsUpdate=true;
    return tex;
  };
  return {albedo:texture(p.albedo,THREE.SRGBColorSpace),normal:texture(p.normal,THREE.NoColorSpace),
    roughness:texture(p.roughness,THREE.NoColorSpace)};
}
