/** Compact indoor reflection probe, shared by WebGPU and WebGL2.
 * A static HDR approximation of the real cabin, not an outdoor sky sphere
 * inside an opaque room. The visible live window, fire and candle are still
 * drawn and lit by RhosgobelCabin3D. */
import * as THREE from 'three/webgpu';
import {cabinRadiance,reflectionDirection} from './CabinLighting.ts';

export async function createMysticSalonEnvironment(
  renderer: THREE.WebGPURenderer,
  compact = false,
): Promise<THREE.Texture> {
  const width=compact?256:512,height=width/2;
  const data=new Uint16Array(width*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    // Four samples for the fine window lattice and small candle highlight.
    let r=0,g=0,b=0;
    for(const sy of [.25,.75])for(const sx of [.25,.75]){
      const rgb=cabinRadiance(reflectionDirection((x+sx)/width,(y+sy)/height));
      r+=rgb[0]*.25;g+=rgb[1]*.25;b+=rgb[2]*.25;
    }
    const i=(y*width+x)*4;
    data[i]=THREE.DataUtils.toHalfFloat(r);
    data[i+1]=THREE.DataUtils.toHalfFloat(g);
    data[i+2]=THREE.DataUtils.toHalfFloat(b);
    data[i+3]=THREE.DataUtils.toHalfFloat(1);
  }
  const hdr=new THREE.DataTexture(data,width,height,THREE.RGBAFormat,THREE.HalfFloatType);
  hdr.mapping=THREE.EquirectangularReflectionMapping;
  hdr.colorSpace=THREE.LinearSRGBColorSpace;
  hdr.minFilter=hdr.magFilter=THREE.LinearFilter;
  hdr.needsUpdate=true;
  const pmrem=new THREE.PMREMGenerator(renderer);
  try{
    // Three r180 has this method; its WebGPU declaration omits it.
    const generator=pmrem as THREE.PMREMGenerator & {fromEquirectangularAsync:(texture:THREE.Texture)=>Promise<THREE.RenderTarget>};
    const target=await generator.fromEquirectangularAsync(hdr);
    return target.texture;
  }finally{
    hdr.dispose();
    pmrem.dispose();
  }
}
