/** Coordinates on the uncropped painting. The light stands on the saucer,
 * well below the wick. Dimensions differ between the two painted rooms. */
export const CANDLE_BASE={
  wide:{x:.1445,y:.450},
  tall:{x:.0555,y:.388},
} as const;

const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const smooth=(v:number)=>{const t=clamp(v);return t*t*(3-2*t)};
const pool=(x:number,y:number)=>1/(1+x*x+y*y)**2;

/** Low frequency light only. Canvas overlay preserves the actual linen
 * threads. Bake a small map once per plate rather than shading every frame. */
export function linenLight(tall:boolean){
  const w=tall?192:384,h=tall?416:216;
  const pixels=new Uint8ClampedArray(w*h*4);
  const base=tall?CANDLE_BASE.tall:CANDLE_BASE.wide;
  const edge=tall?.363:.357;
  for(let j=Math.floor(h*edge);j<h;j++){
    const y=(j+.5)/h,z=(y-edge)/(1-edge);
    const fade=smooth(z/.18)*smooth(((tall?1.02:.93)-y)/.065);
    for(let i=0;i<w;i++){
      const x=(i+.5)/w,k=4*(j*w+i);
      const side=Math.abs(x-.5);
      const mask=fade*smooth((.5-side-(tall?0:.105-.17*z))/.09);
      if(!mask)continue;
      // Broad, oblique pool from the window and weaker warm bounce from the right.
      const window=pool((x-.30-.21*z)/.34,(z-.27)/.50);
      const ember=pool((x-.90+.08*z)/.28,(z-.24)/.42);
      const wax=pool((x-base.x)/(tall?.29:.16),(y-base.y)/(tall?.115:.175));
      const falloff=side*side*131+21*z*z;
      const light=128-falloff+window*17;
      pixels[k]=light+ember*53+wax*83;
      pixels[k+1]=light+window*6+ember*21+wax*40;
      pixels[k+2]=light+window*28-ember*5-wax*8;
      pixels[k+3]=255*mask;
    }
  }
  return {w,h,pixels};
}
