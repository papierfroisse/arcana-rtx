import {Matrix3,Matrix4,PerspectiveCamera,Vector3,Mesh,MeshStandardMaterial} from 'three/webgpu';
import {WhitePigeonOracle} from './WhitePigeonOracle.ts';
import {sampleTurn,TURN,turnFrame} from './SquikyTurn.ts';
import {cardMetrics} from './TableLayout.ts';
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
      const fill=.32+.12*N.y+.1*N.z;
      const shine=mesh.name==='Squiky.eye'?230*Math.pow(Math.max(0,-.38*N.x+.54*N.y+.75*N.z),65):0;
      v[k+3]=shine+255*Math.sqrt(base.r*(tint?col!.getX(i):1)*(fill+.43*cold+.72*warm));
      v[k+4]=shine+245*Math.sqrt(base.g*(tint?col!.getY(i):1)*(fill+.59*cold+.51*warm));
      v[k+5]=shine+235*Math.sqrt(base.b*(tint?col!.getZ(i):1)*(fill+.81*cold+.32*warm));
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

export async function softwareTurn(host:HTMLElement,audio:MysticAudioEngine,finish:()=>void){
  const [room,linen,front,wood]=await Promise.all(['/env/witch_cabin_interior.jpg','/rhosgobel/compact/textures/rough_linen/diffuse.jpg','/oracle-art/belline_05_albedo.webp','/rhosgobel/compact/textures/oak_wood_planks/diffuse.jpg'].map(async url=>{
    const img=new Image();img.src=url;await img.decode();return img;
  }));
  const bird=new WhitePigeonOracle(),m=cardMetrics([58,98]);
  const meshes:Mesh[]=[];
  bird.root.traverse(o=>{if(o instanceof Mesh)meshes.push(o)});
  const canvas=document.createElement('canvas'),layer=document.createElement('canvas'),bg=document.createElement('canvas');
  const ctx=canvas.getContext('2d')!,fg=layer.getContext('2d')!,wall=bg.getContext('2d')!;
  const back=document.createElement('canvas');back.width=290;back.height=490;
  const ink=back.getContext('2d')!;ink.fillStyle='#192e42';ink.fillRect(0,0,290,490);
  ink.strokeStyle=ink.fillStyle='#d5b680';ink.lineWidth=5;ink.strokeRect(10,10,270,470);
  ink.lineWidth=2;ink.strokeRect(18,18,254,454);ink.beginPath();ink.arc(145,245,80,0,Math.PI*2);ink.stroke();
  ink.font='94px serif';ink.textAlign='center';ink.fillText('✧',145,276);
  let w=0,h=0,buf:BirdBuffer,time=0,variant=0,playing=false,started=0,last=0;
  const camera=new PerspectiveCamera(),vp=new Matrix4();
  const project=(p:Vector3)=>{p.applyMatrix4(vp);return {x:(1+p.x)*w/2,y:(1-p.y)*h/2}};
  function resize(){
    const aspect=host.clientWidth/Math.max(1,host.clientHeight)||1;
    const frame=turnFrame(aspect);
    camera.aspect=aspect;camera.fov=frame.fov;camera.position.set(...frame.position);camera.lookAt(...frame.look);
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    h=Math.round(Math.min(1152,Math.sqrt(770000/aspect)));w=Math.max(1,Math.round(h*aspect));
    for(const c of [canvas,bg,layer]){c.width=w;c.height=h}
    buf=new BirdBuffer(w,h);
    const edge=Math.round(project(new Vector3(0,0,-.54)).y);
    const scale=Math.max(w/(room.width*.65),edge/(room.height*.72));
    const sw=room.width*scale,sh=room.height*scale;
    wall.drawImage(room,w-sw,edge-sh*.76,sw,sh);
    wall.fillStyle='#140c0866';wall.fillRect(0,0,w,h);
    wall.drawImage(wood,0,edge,w,h-edge);wall.fillStyle='#27100280';wall.fillRect(0,edge,w,h-edge);
    const top=edge+Math.max(5,h*.019);
    wall.save();wall.beginPath();wall.moveTo(.102*w,top);wall.lineTo(.9*w,top-5);
    wall.lineTo(1.11*w,h);wall.lineTo(-.11*w,h);wall.closePath();wall.clip();
    wall.drawImage(linen,0,top-5,w,h-top+5);
    wall.fillStyle='rgba(38,28,12,.64)';wall.fillRect(0,top-5,w,h-top+5);wall.restore();
    const vignette=wall.createRadialGradient(w*.5,h*.5,h*.12,w*.5,h*.5,Math.max(w,h)*.61);
    vignette.addColorStop(0,'transparent');vignette.addColorStop(1,'#0c090586');
    wall.fillStyle=vignette;wall.fillRect(0,0,w,h);
    const light=wall.createRadialGradient(w*.84,edge,0,w*.84,edge,w*.81);
    light.addColorStop(0,'#ffb35544');light.addColorStop(1,'#0e11153a');
    wall.fillStyle=light;wall.fillRect(0,0,w,h);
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
    const f=sampleTurn(time,m,variant,playing?0:(now-started)/1000);
    bird.applyDealPose(f.pose,f.sideAngle);
    ctx.drawImage(bg,0,0);
    shadow(f.pose.root,.142,.69);
    for(const foot of f.pose.feet??[])shadow(foot.position.clone().setY(.002),.038,foot.planted?.68:.24);
    shadow(f.center.clone().setY(.002),.065,.6);
    const point=(u:number,v:number)=>project(new Vector3((u-.5)*m.width,0,(v-.5)*m.height).applyQuaternion(f.rotation).add(f.center));
    const face=time>(TURN.land+TURN.lift)*.5,art=face?front:back;
    for(let i=0;i<32;i++){
      const a=point(0,i/32),b=point(1,i/32),d=point(0,(i+1)/32);
      ctx.save();ctx.setTransform(b.x-a.x,b.y-a.y,d.x-a.x,d.y-a.y,a.x,a.y);
      ctx.drawImage(art,0,art.height*i/32,art.width,art.height/32,0,0,1,1.15);ctx.restore();
    }
    buf.depth.fill(0);buf.image.data.fill(0);
    for(const mesh of meshes)buf.draw(mesh,vp);
    fg.putImageData(buf.image,0,0);ctx.drawImage(layer,0,0);
    if(prev<TURN.touch&&time>=TURN.touch)audio.playContact('bill',bird.getBillGrip().toArray());
    if(prev<TURN.lift&&time>=TURN.lift)audio.playCardFlip(f.center.toArray());
    if(prev<TURN.land&&time>=TURN.land)audio.playCardSlide(f.center.toArray());
    if(prev<TURN.coo&&time>=TURN.coo)audio.playPigeonCoo(bird.getBillGrip().toArray());
    if(playing&&f.pose.done){playing=false;started=now;finish()}
  }
  host.replaceChildren(canvas);host.dataset.renderBackend='CPU';
  canvas.setAttribute('aria-label','Squiky et la carte Réussite, rendu 3D logiciel');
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
    time=0;started=performance.now();playing=true;audio.playHoverRustle();
  };
}
