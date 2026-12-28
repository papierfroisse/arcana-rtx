export type QualityPreset='ultra'|'balanced'|'performance';
export type Effects='direct'|'bloom'|'cinema';

export function effectsFor(q:QualityPreset,mobile:boolean,webgpu:boolean):Effects{
  if(q==='performance')return 'direct';
  if(mobile||!webgpu)return q==='ultra'&&webgpu?'bloom':'direct';
  return q==='ultra'?'cinema':'bloom';
}

// Bound total render-target area, including large phones and 4K monitors.
export function pixelRatio(q:QualityPreset,mobile:boolean,w:number,h:number,dpr:number,scale=1){
  const [cap,pixels]=mobile
    ? q==='performance'?[1,520000]:q==='balanced'?[1.5,900000]:[2,1450000]
    : q==='performance'?[1,1250000]:q==='balanced'?[1.5,2300000]:[2,3600000];
  return Math.min(cap,Math.max(q==='ultra'?1.25:1,dpr),Math.sqrt(pixels/Math.max(1,w*h)))*scale;
}

// Hysteresis avoids repeatedly reallocating buffers at the frame-rate threshold.
export class FrameBudget{
  /** Phones start a step below and earn full sharpness, not the reverse. */
  scale:number;
  constructor(scale=1){this.scale=scale;}
  private slow=0;
  private fast=0;
  sample(fps:number){
    this.slow=fps<27?this.slow+1:0;
    this.fast=fps>45?this.fast+1:0;
    const prev=this.scale;
    // Clearly too slow: a player should not wait seconds for relief.
    if(fps<17&&this.slow>=2)this.scale=Math.max(.6,this.scale-.2);
    else if(this.slow>=4)this.scale=Math.max(.6,this.scale-.1);
    else if(this.fast>=12)this.scale=Math.min(1,this.scale+.1);
    if(this.scale!==prev)this.slow=this.fast=0;
    return prev!==this.scale;
  }
}

// In memory only. Intervals between rendered frames include CPU stalls.
export function summarizeFrames(ms:number[]){
  const sorted=[...ms].sort((a,b)=>a-b);
  if(!sorted.length)return null;
  return {fps:Math.round(1000*ms.length/ms.reduce((a,b)=>a+b,0)),
    p95:Math.round(sorted[Math.ceil(.95*ms.length)-1]),stalls:ms.filter(v=>v>100).length};
}
