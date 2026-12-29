/** One immutable atlas: condensation, slow trails, fast trails.
 * The two moving strips tile vertically, with no frame-by-frame upload. */
const W=288,H=224;
const fract=(n:number)=>n-Math.floor(n);
const hash=(n:number)=>fract(Math.sin(n*147.21+17)*4187.54);

export function rainOffset(t:number,fast:boolean){
  const u=fract(t/(fast?5.3:9.1));
  return u-.028*Math.sin(10*Math.PI*u);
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
  canvas.width=W*3;canvas.height=H;
  const ctx=canvas.getContext('2d')!;
  for(let i=0;i<240;i++)bead(ctx,hash(i+300)*W,hash(i+600)*H,.33+hash(i+900)**3*.95);
  ctx.lineCap='round';
  for(let i=0;i<23;i++){
    const x=(1+i%2)*W+5+hash(i+1)*(W-10);
    const y=hash(i+40)*H,r=1+hash(i+125)*1.12,trail=10+hash(i+155)*30;
    // Include the wrapped portion of every trail crossing the seam.
    for(const cy of [y-H,y,y+H]){
      if(cy+4<0||cy-trail-2>H)continue;
      ctx.strokeStyle='rgba(174,209,231,.28)';ctx.lineWidth=r*.76;
      ctx.beginPath();ctx.moveTo(x,cy);ctx.quadraticCurveTo(x-.6,cy-trail*.4,x+1,cy-trail);ctx.stroke();
      bead(ctx,x,cy,r);
    }
  }
  return canvas;
}

// Half-second samples. Idle phones are deliberately capped near 30 fps,
// so recovery must not depend on reaching 60 or starting another gesture.
export class RainBudget{
  private still=false;
  private streak=0;
  sample(fps:number){
    const sustained=this.still?fps>=28:fps<27;
    this.streak=sustained?this.streak+1:0;
    if(this.streak>=(this.still?12:2)){
      this.still=!this.still;
      this.streak=0;
    }
    return this.still;
  }
}
