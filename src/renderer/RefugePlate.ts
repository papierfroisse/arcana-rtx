/** Two native fixed-camera plates. Cover at the table line so a resize never
 * stretches the crystal sphere. Use the same pixels for GPU and CPU. */
export async function loadRefuge(){
  const load=async(url:string)=>{const image=new Image();image.src=url;await image.decode();return image};
  const [wide,tall]=await Promise.all([load('/refuge-wide.webp'),load('/refuge-tall.webp')]);
  return (ctx:CanvasRenderingContext2D,w:number,h:number)=>{
    const portrait=w/h<.82;
    const image=portrait?tall:wide;
    const s=Math.max(w/image.width,h/image.height);
    const dw=s*image.width,dh=s*image.height;
    const x=(w-dw)*.46,y=(h-dh)*.36;
    ctx.drawImage(image,x,y,dw,dh);
    const host=document.getElementById('viewport');
    if(host){
      host.style.setProperty('--wax-x',100*(x+dw*(portrait?.058:.144))/w+'%');
      host.style.setProperty('--wax-y',100*(y+dh*(portrait?.328:.273))/h+'%');
      host.style.setProperty('--fire-x',100*(x+dw*(portrait?.95:.93))/w+'%');
      host.style.setProperty('--fire-y',100*(y+dh*(portrait?.24:.23))/h+'%');
      host.classList.add('refuge-lit');
    }
  };
}
