import {nestStage,nestUrl,paintNest} from '../storage/Nest.ts';
import {linenLight} from './LinenLight.ts';
/** Two native fixed-camera plates. Cover at the table line so a resize never
 * stretches the crystal sphere. Use the same pixels for GPU and CPU. */
export type PlateView='room'|'cloth';
/** Seen from above, the picture's own linen is laid out again at its real
 * weave size, mirrored so that no seam shows, under a pool of warm light. */
function layLinen(ctx:CanvasRenderingContext2D,source:HTMLImageElement,w:number,h:number){
  const sx=source.width*.20,sy=source.height*.60,sw=source.width*.48,sh=source.height*.19;
  const tw=Math.round(Math.max(w,h)*.21),th=Math.round(tw*sh/sw);
  const tile=document.createElement('canvas');tile.width=tw*2;tile.height=th*2;
  const t=tile.getContext('2d')!;
  for(const [fx,fy] of [[1,1],[-1,1],[1,-1],[-1,-1]] as const){
    t.setTransform(fx,0,0,fy,fx<0?tw*2:0,fy<0?th*2:0);
    t.drawImage(source,sx,sy,sw,sh,0,0,tw,th);
  }
  ctx.fillStyle=ctx.createPattern(tile,'repeat')!;
  ctx.fillRect(0,0,w,h);
  const r=Math.hypot(w,h)/2,light=ctx.createRadialGradient(w*.52,h*.45,r*.1,w*.5,h*.5,r);
  light.addColorStop(0,'rgba(255,196,120,.13)');light.addColorStop(.5,'rgba(40,24,10,.05)');light.addColorStop(1,'rgba(8,5,2,.62)');
  ctx.fillStyle=light;ctx.fillRect(0,0,w,h);
}
/** Where the back edge of the painted cloth crosses the middle of each picture. */
const CLOTH_EDGE={wide:.357,tall:.363} as const;
/** Farthest and nearest screen heights (from the top) allowed for that edge. */
export interface EdgeRange {far:number;near:number;
  /** Lowest screen height where cards lie: the front hem stays below it. */
  front?:number}
/** Front hem of the landscape cloth; upright, the dock already hides it. */
const FRONT_HEM=.90;
/** Cover the screen, then slide and if needed enlarge the picture until its
 * cloth really passes behind the pigeon's feet, whatever the window shape. */
export function placePlate(w:number,h:number,iw:number,ih:number,portrait:boolean,edge?:EdgeRange){
  // The landscape room is drawn slightly larger: nine cards need the front hem.
  let s=Math.max(w/iw,h/ih)*(portrait?1:1.09);
  let y=(h-s*ih)*(portrait?.36:.12);
  if(edge){
    const f=portrait?CLOTH_EDGE.tall:CLOTH_EDGE.wide;
    const line=Math.min(edge.near*h,Math.max(edge.far*h,y+f*s*ih));
    s=Math.max(s,line/f/ih,(h-line)/(1-f)/ih);
    if(!portrait&&edge.front!==undefined)s=Math.max(s,(edge.front*h-line)/(FRONT_HEM-f)/ih);
    y=Math.min(0,Math.max(h-s*ih,line-f*s*ih));
  }
  const width=s*iw,height=s*ih;
  return {x:(w-width)*.46,y,width,height};
}
export async function loadRefuge(){
  const load=async(url:string)=>{const image=new Image();image.src=url;await image.decode();return image};
  const [wide,tall,nest]=await Promise.all([load('/refuge-wide.webp'),load('/refuge-tall.webp'),
    Promise.race([load(nestUrl).catch(()=>null),new Promise<null>(r=>setTimeout(()=>r(null),1200))])]);
  const overlays=new Map<boolean,HTMLCanvasElement>();
  function lightMap(tall:boolean){
    const cached=overlays.get(tall);
    if(cached)return cached;
    const {w,h,pixels}=linenLight(tall);
    const tile=document.createElement('canvas');tile.width=w;tile.height=h;
    const ctx=tile.getContext('2d')!,data=ctx.createImageData(w,h);
    data.data.set(pixels);ctx.putImageData(data,0,0);
    overlays.set(tall,tile);
    return tile;
  }
  return (ctx:CanvasRenderingContext2D,w:number,h:number,view:PlateView='room',edge?:EdgeRange)=>{
    const portrait=w/h<.82;
    const image=portrait?tall:wide;
    if(view==='cloth'){
      layLinen(ctx,tall,w,h);
      // No hearth in this view: every painted flame maps far outside.
      return {x:-10*w,y:-10*h,width:w,height:h,portrait};
    }
    const {x,y,width:dw,height:dh}=placePlate(w,h,image.width,image.height,portrait,edge);
    ctx.drawImage(image,x,y,dw,dh);
    if(nest)paintNest(ctx,nest,nestStage(),portrait,x,y,dw,dh);
    ctx.save();
    ctx.globalCompositeOperation='overlay';
    ctx.drawImage(lightMap(portrait),x,y,dw,dh);
    ctx.restore();
    const host=document.getElementById('viewport');
    if(host){
      host.style.setProperty('--wax-x',100*(x+dw*(portrait?.058:.144))/w+'%');
      host.style.setProperty('--wax-y',100*(y+dh*(portrait?.328:.273))/h+'%');
      host.style.setProperty('--fire-x',100*(x+dw*(portrait?.95:.93))/w+'%');
      host.style.setProperty('--fire-y',100*(y+dh*(portrait?.24:.23))/h+'%');
      host.classList.add('refuge-lit');
    }
    return {x,y,width:dw,height:dh,portrait,hasNest:!!nest};
  };
}
