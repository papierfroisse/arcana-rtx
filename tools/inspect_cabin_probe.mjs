/** Offline visual inspection of the exact analytic probe, no browser/GPU.
 * node tools/inspect_cabin_probe.mjs /tmp/cabin-probe.png
 * Tone mapped for illustration: not a game screenshot. */
import {writePng} from './png_codec.mjs';
import {cabinRadiance,reflectionDirection} from '../src/renderer/CabinLighting.ts';
const W=1024,H=512,data=new Uint8Array(W*H*3);
for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const rgb=cabinRadiance(reflectionDirection((x+.5)/W,1-(y+.5)/H));
  for(let n=0;n<3;n++){
    const v=rgb[n]/(1+rgb[n]);
    data[(y*W+x)*3+n]=Math.round(255*Math.pow(v,1/2.2));
  }
}
writePng(process.argv[2]??'/tmp/cabin-probe.png',W,H,data,'rgb');
