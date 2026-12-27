import {loadRefuge} from './RefugePlate.ts';
import {InstancedMesh,Matrix3,Matrix4,PerspectiveCamera,Vector3,Mesh,MeshStandardMaterial} from 'three/webgpu';
import {WhitePigeonOracle} from './WhitePigeonOracle.ts';
import type {Reaction} from '../engine/DailyCard.ts';
import {sampleTurn,TURN,turnFrame} from './SquikyTurn.ts';
import {contactAlpha,cardContactShrink} from './TableContact.ts';
import {cardMetrics,cardSurfaceY} from './TableLayout.ts';
import type {MysticAudioEngine} from '../audio/MysticAudioEngine.ts';

// Small z-buffer for the articulated meshes only. Keep the static room off
// the CPU render loop and cap the working resolution independently of DPR.
class BirdBuffer{
  depth:Float32Array;
  image:ImageData;
  scratch=new Float32Array(0);
  readonly w:number;readonly h:number;
  constructor(w:number,h:number){
    this.w=w;this.h=h;
    this.depth=new Float32Array(w*h);
    this.image=new ImageData(w,h);
  }
  private top=0;
  private bottom=-1;
  begin(){
    // Clear only the scanlines touched last frame, including the old silhouette.
    if(this.bottom>=this.top){
      const start=this.top*this.w,end=(this.bottom+1)*this.w;
      this.depth.fill(0,start,end);
      this.image.data.fill(0,4*start,4*end);
    }
    this.top=this.h;this.bottom=-1;
  }
  composite(fg:CanvasRenderingContext2D,ctx:CanvasRenderingContext2D){
    const rows=this.bottom-this.top+1;
    if(rows<=0)return;
    fg.putImageData(this.image,0,0,0,this.top,this.w,rows);
    ctx.drawImage(fg.canvas,0,this.top,this.w,rows,0,this.top,this.w,rows);
  }
  draw(mesh:Mesh,vp:Matrix4){
    const geo=mesh.geometry, pos=geo.attributes.position,n=geo.attributes.normal,col=geo.attributes.color;
    if(!pos||!n||geo.type==='PlaneGeometry')return;
    const material=mesh.material as MeshStandardMaterial;
    if(!material.color||material.opacity<.45)return;
    const mat=new Matrix4().multiplyMatrices(vp,mesh.matrixWorld).elements;
    const normal=new Matrix3().getNormalMatrix(mesh.matrixWorld);
    if(this.scratch.length<pos.count*6)this.scratch=new Float32Array(pos.count*6);
    const v=this.scratch,N=new Vector3(),base=material.color;
    const tint=!!col&&material.vertexColors;
    const eye=mesh.name==='Squiky.eye';
    const uv=geo.attributes.uv;
    const relief=material.normalMap?.image as {data:Uint8Array;width:number;height:number}|undefined;
    const color=material.map?.image as {data:Uint8Array}|undefined;
    for(let i=0,k=0;i<pos.count;i++,k+=6){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
      const inv=1/(mat[3]*x+mat[7]*y+mat[11]*z+mat[15]);
      v[k]=(1+(mat[0]*x+mat[4]*y+mat[8]*z+mat[12])*inv)*this.w*.5;
      v[k+1]=(1-(mat[1]*x+mat[5]*y+mat[9]*z+mat[13])*inv)*this.h*.5;
      v[k+2]=inv;
      N.set(n.getX(i),n.getY(i),n.getZ(i)).applyMatrix3(normal).normalize();
      const cold=Math.max(0,-.73*N.x+.62*N.y-.28*N.z);
      const warm=Math.max(0,.82*N.x+.43*N.y+.36*N.z);
      const fill=.215+.105*N.y+.074*N.z;
      // Broad cool light from the panes, amber bounce under the breast.
      const bounce=Math.max(0,-N.y)*.092;
      const pane=eye?250*Math.pow(Math.max(0,-.38*N.x+.54*N.y+.75*N.z),52):0;
      const flame=eye?180*Math.pow(Math.max(0,.54*N.x+.28*N.y+.793*N.z),86):0;
      v[k+3]=pane+flame+255*Math.sqrt(base.r*(tint?col!.getX(i):1)*(fill+bounce+.42*cold+.69*warm));
      v[k+4]=pane+flame*.61+245*Math.sqrt(base.g*(tint?col!.getY(i):1)*(fill+.54*bounce+.58*cold+.48*warm));
      v[k+5]=pane+flame*.23+235*Math.sqrt(base.b*(tint?col!.getZ(i):1)*(fill+.20*bounce+.80*cold+.30*warm));
    }
    const idx=geo.index?.array,limit=idx?.length??pos.count;
    const {w,h,depth,image:{data}}=this;
    for(let i=0;i<limit;i+=3){
      const a=6*(idx?idx[i]:i),b=6*(idx?idx[i+1]:i+1),c=6*(idx?idx[i+2]:i+2);
      const x=v[a],y=v[a+1],bx=v[b],by=v[b+1],cx=v[c],cy=v[c+1];
      const det=(bx-x)*(cy-y)-(by-y)*(cx-x);
      if(Math.abs(det)<.001)continue;
      const x0=Math.max(0,Math.ceil(Math.min(x,bx,cx))),x1=Math.min(w-1,Math.floor(Math.max(x,bx,cx)));
      const y0=Math.max(0,Math.ceil(Math.min(y,by,cy))),y1=Math.min(h-1,Math.floor(Math.max(y,by,cy)));
      if(x0>x1||y0>y1)continue;
      if(y0<this.top)this.top=y0;
      if(y1>this.bottom)this.bottom=y1;
      for(let py=y0;py<=y1;py++)for(let px=x0;px<=x1;px++){
        const u=((px-x)*(cy-y)-(py-y)*(cx-x))/det;
        const s=((py-y)*(bx-x)-(px-x)*(by-y))/det;
        const r=1-u-s;
        if(u<0||s<0||r<0)continue;
        const j=py*w+px,d=r*v[a+2]+u*v[b+2]+s*v[c+2];
        if(d<=depth[j])continue;
        depth[j]=d;
        let tone=1;
        if(uv&&relief?.data&&color?.data){
          const tx=(r*uv.getX(a/6)+u*uv.getX(b/6)+s*uv.getX(c/6))*relief.width;
          const ty=(r*uv.getY(a/6)+u*uv.getY(b/6)+s*uv.getY(c/6))*relief.height;
          const k=4*((Math.floor(tx)+relief.width)%relief.width+
            Math.max(0,Math.min(relief.height-1,Math.floor(ty)))*relief.width);
          tone=(color.data[k]/255)*Math.max(.63,Math.min(1.21,1+(relief.data[k+1]-128)*.0035-(relief.data[k]-128)*.0015));
        }
        for(let l=0;l<3;l++)data[4*j+l]=tone*(r*v[a+3+l]+u*v[b+3+l]+s*v[c+3+l]);
        data[j*4+3]=255;
      }
    }
  }
}

export async function softwareTurn(host:HTMLElement,audio:MysticAudioEngine,finish:()=>void,id='belline_05',reaction:Reaction='delight'){
  const load=async(url:string)=>{const img=new Image();img.src=url;await img.decode();return img};
  const [plate,front,back]=await Promise.all([loadRefuge(),load('/oracle-art/'+id+'_albedo.webp'),load('/oracle-art/quill_albedo.webp')]);
  const bird=new WhitePigeonOracle(),m=cardMetrics([58,98]);
  const meshes:Mesh[]=[];
  bird.root.traverse(o=>{if(o instanceof Mesh)meshes.push(o)});
  const canvas=document.createElement('canvas'),layer=document.createElement('canvas'),bg=document.createElement('canvas');
  const ctx=canvas.getContext('2d')!,fg=layer.getContext('2d')!,wall=bg.getContext('2d')!;
  let w=0,h=0,buf:BirdBuffer,time=0,variant=0,playing=false,raised=0,started=0,last=0;
  const camera=new PerspectiveCamera(),vp=new Matrix4();
  const project=(p:Vector3)=>{p.applyMatrix4(vp);return {x:(1+p.x)*w/2,y:(1-p.y)*h/2}};
  function resize(){
    const aspect=host.clientWidth/Math.max(1,host.clientHeight)||1;
    const frame=turnFrame(aspect);
    camera.aspect=aspect;camera.fov=frame.fov;camera.position.set(...frame.position);camera.lookAt(...frame.look);
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const height=Math.round(Math.min(1728,Math.sqrt(1560000/aspect)));
    const width=Math.max(1,Math.round(height*aspect));
    if(height===h&&width===w)return;
    h=height;w=width;
    for(const c of [canvas,bg,layer]){c.width=w;c.height=h}
    buf=new BirdBuffer(w,h);
    plate(wall,w,h);ctx.drawImage(bg,0,0);
  }
  // Same metric masks as the GPU. Canvas has its vertical origin at the top.
  function mask(kind:'body'|'foot'){
    const c=document.createElement('canvas');
    c.width=c.height=96;
    const context=c.getContext('2d')!,pixels=context.createImageData(96,96);
    for(let y=0;y<96;y++)for(let x=0;x<96;x++){
      pixels.data.set([12,7,3,255*contactAlpha(kind,x/95,1-y/95)],4*(y*96+x));
    }
    context.putImageData(pixels,0,0);
    return c;
  }
  const body=mask('body'),foot=mask('foot');
  const contacts=bird.root.getObjectByName('Squiky.contactShadows')!.children as Mesh[];
  const instance=new Matrix4(),world=new Matrix4();
  const origin=new Vector3(),right=new Vector3(),fore=new Vector3();
  function drawContacts(){
    for(const plane of contacts){
      if(!plane.visible)continue;
      const batch=plane instanceof InstancedMesh?plane:null;
      const sprite=plane.name.endsWith('leftContact')||plane.name.endsWith('rightContact')?foot:body;
      ctx.save();
      ctx.globalAlpha=(plane.material as MeshStandardMaterial).opacity;
      for(let i=0;i<(batch?.count??1);i++){
        if(batch){
          batch.getMatrixAt(i,instance);
          world.multiplyMatrices(plane.matrixWorld,instance);
        }else world.copy(plane.matrixWorld);
        const a=project(origin.set(0,0,0).applyMatrix4(world));
        const b=project(right.set(.5,0,0).applyMatrix4(world));
        const d=project(fore.set(0,0,.5).applyMatrix4(world));
        ctx.setTransform(b.x-a.x,b.y-a.y,d.x-a.x,d.y-a.y,a.x,a.y);
        ctx.drawImage(sprite,-1,-1,2,2);
      }
      ctx.restore();
    }
  }
  function shadow(p:Vector3,radius:number,alpha:number){
    const a=project(p.clone()),r=Math.abs(project(p.clone().add(new Vector3(radius,0,0))).x-a.x);
    ctx.save();ctx.translate(a.x,a.y);ctx.scale(r,r*.46);
    const shade=ctx.createRadialGradient(0,0,0,0,0,1);
    shade.addColorStop(0,'rgba(12,6,3,'+alpha+')');shade.addColorStop(1,'transparent');
    ctx.fillStyle=shade;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  function render(now:number){
    const prev=time;
    if(playing)time=Math.min(TURN.end,(now-started)/1000);
    const f=sampleTurn(time,m,variant,playing?0:(now-started)/1000,reaction);
    bird.applyDealPose(f.pose,f.sideAngle);
    ctx.drawImage(bg,0,0);
    drawContacts();
    const lift=f.center.y-cardSurfaceY(m.thickness);
    shadow(f.center.clone().setY(.002),.065+lift,.19+.48*cardContactShrink(lift));
    const point=(u:number,v:number)=>project(new Vector3((u-.5)*m.width,0,(v-.5)*m.height).applyQuaternion(f.rotation).add(f.center));
    const face=time>(TURN.land+TURN.lift)*.5,art=face?front:back;
    for(let i=0;i<32;i++){
      const a=point(0,i/32),b=point(1,i/32),d=point(0,(i+1)/32);
      ctx.save();ctx.setTransform(b.x-a.x,b.y-a.y,d.x-a.x,d.y-a.y,a.x,a.y);
      if(!face){ctx.translate(1,0);ctx.scale(-1,1)}
      ctx.drawImage(art,0,art.height*i/32,art.width,art.height/32,0,0,1,1.12);ctx.restore();
    }
    buf.begin();
    for(const mesh of meshes)if(mesh.visible)buf.draw(mesh,vp);
    buf.composite(fg,ctx);
    if(playing&&f.pose.feet){
      f.pose.feet.forEach((foot,index)=>{
        if(!foot.planted)raised|=1<<index;
        else if(raised&(1<<index)){
          raised&=~(1<<index);
          if((time>.22&&time<.9)||time>2.89)audio.playContact('foot',foot.position.toArray());
        }
      });
    }
    if(prev<TURN.touch&&time>=TURN.touch)audio.playContact('bill',bird.getBillGrip().toArray());
    if(prev<TURN.lift&&time>=TURN.lift)audio.playCardFlip(f.center.toArray());
    if(prev<TURN.land&&time>=TURN.land)audio.playCardSlide(f.center.toArray());
    if(reaction==='delight'&&prev<TURN.coo&&time>=TURN.coo)audio.playPigeonCoo(bird.getBillGrip().toArray());
    if(playing&&f.pose.done){playing=false;started=now;finish()}
  }
  host.replaceChildren(canvas);host.dataset.renderBackend='CPU';
  canvas.setAttribute('aria-label','Squiky et la carte de Belline, rendu 3D logiciel');
  resize();render(0);
  new ResizeObserver(resize).observe(host);
  function loop(now:number){
    if(!canvas.isConnected)return;
    if(now-last>=(playing?32:160)){render(now);last=now}
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  return ()=>{
    if(playing)return;
    if(time>=TURN.end)variant=(variant+1)%3;
    time=0;raised=0;started=performance.now();playing=true;audio.playHoverRustle();
  };
}
