/** A small transparent pane shared by both camera orientations. Only this
 * pane changes, never the full-resolution painting. */
const W=288,H=224;
const fract=(n:number)=>n-Math.floor(n);
const hash=(n:number)=>fract(Math.sin(n*147.21+17)*4187.54);
const drops=Array.from({length:23},(_,i)=>({
  x:5+hash(i+1)*(W-10),phase:hash(i+40),speed:.09+.19*hash(i+90),
  radius:1+hash(i+125)*1.12,trail:10+hash(i+155)*30,
}));

export function runnel(i:number,t:number){
  const d=drops[i]!,u=fract(d.phase+t*d.speed);
  // Briefly cling to the glass between runs. Wrap below the sill.
  const v=u-.028*Math.sin(10*Math.PI*u);
  return {x:d.x+1.6*Math.sin(v*17+i),y:v*(H+52)-5,r:d.radius,trail:d.trail};
}

function bead(ctx:CanvasRenderingContext2D,x:number,y:number,r:number){
  ctx.fillStyle='rgba(4,16,24,.56)';
  ctx.beginPath();ctx.ellipse(x,y,r,1.45*r,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='rgba(191,224,255,.62)';
  ctx.beginPath();ctx.ellipse(x-.22*r,y+.36*r,.62*r,.75*r,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='rgba(255,244,204,.88)';
  ctx.fillRect(x-.54*r,y-r,.74*r,.52*r);
}

export function windowRain(){
  const canvas=document.createElement('canvas');
  canvas.width=W;canvas.height=H;
  let still:HTMLCanvasElement|undefined;
  let previous=-1;
  return {canvas,draw(t:number,reduce:boolean){
    const frame=reduce?0:1+Math.floor(t*20);
    if(frame===previous)return false;
    previous=frame;
    if(!still){
      still=document.createElement('canvas');still.width=W;still.height=H;
      const bg=still.getContext('2d')!;
      for(let i=0;i<240;i++)bead(bg,hash(i+300)*W,hash(i+600)*H,.33+hash(i+900)**3*.95);
    }
    const ctx=canvas.getContext('2d')!;
    ctx.clearRect(0,0,W,H);ctx.drawImage(still,0,0);
    ctx.lineCap='round';
    for(let i=0;i<drops.length;i++){
      const {x,y,r,trail}=runnel(i,reduce?0:t);
      ctx.strokeStyle='rgba(174,209,231,.28)';ctx.lineWidth=r*.76;
      ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x-.6,y-trail*.4,x+1,y-trail);ctx.stroke();
      bead(ctx,x,y,r);
    }
    return true;
  }};
}
