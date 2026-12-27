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
export async function loadRefuge(){
  const load=async(url:string)=>{const image=new Image();image.src=url;await image.decode();return image};
  const [wide,tall]=await Promise.all([load('/refuge-wide.webp'),load('/refuge-tall.webp')]);
  return (ctx:CanvasRenderingContext2D,w:number,h:number,view:PlateView='room')=>{
    const portrait=w/h<.82;
    const image=portrait?tall:wide;
    if(view==='cloth'){
      layLinen(ctx,tall,w,h);
      // No hearth in this view: every painted flame maps far outside.
      return {x:-10*w,y:-10*h,width:w,height:h,portrait};
    }
    // The landscape room is drawn slightly larger: nine cards need the front hem.
    const roomy=!portrait;
    const s=Math.max(w/image.width,h/image.height)*(roomy?1.09:1);
    const dw=s*image.width,dh=s*image.height;
    const x=(w-dw)*.46,y=(h-dh)*(roomy?.12:.36);
    ctx.drawImage(image,x,y,dw,dh);
    const host=document.getElementById('viewport');
    if(host){
      host.style.setProperty('--wax-x',100*(x+dw*(portrait?.058:.144))/w+'%');
      host.style.setProperty('--wax-y',100*(y+dh*(portrait?.328:.273))/h+'%');
      host.style.setProperty('--fire-x',100*(x+dw*(portrait?.95:.93))/w+'%');
      host.style.setProperty('--fire-y',100*(y+dh*(portrait?.24:.23))/h+'%');
      host.classList.add('refuge-lit');
    }
    return {x,y,width:dw,height:dh,portrait};
  };
}
