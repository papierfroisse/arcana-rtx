/** CPU top view of the actual animated contact decals and toe geometry.
 * Left: both feet planted. Right: one foot lifted during the real gait.
 * This deliberately omits the body and directional shadows for readability;
 * it is not a screenshot or a substitute for testing WebGPU/WebGL2. */
import * as THREE from 'three/webgpu';
import {writePng} from './png_codec.mjs';
import {WhitePigeonOracle} from '../src/renderer/WhitePigeonOracle.ts';
import {sampleGait} from '../src/renderer/SquikyGait.ts';
const bird=new WhitePigeonOracle(()=>.5),from={root:bird.root.position.clone(),yaw:bird.root.rotation.y};
const to={root:from.root.clone().add(new THREE.Vector3(-.06,0,.14)),yaw:-.3};
const W=440,H=360,metres=.00045,borders=4,image=new Uint8Array((W*2+borders)*H*3),stride=W*2+borders;
const cases=[0];let best=0;
for(let i=1;i<200;i++){
  const g=sampleGait(from,to,i/200),lift=Math.max(...g.feet.map(f=>f.position.y-from.root.y-.056*bird.root.scale.x));
  if(lift>best){cases[1]=i/200;best=lift;}
}
for(let k=0;k<cases.length;k++){
  const q=cases[k],gait=sampleGait(from,to,q),root=from.root.clone().lerp(to.root,q);
  bird.applyDealPose({phase:'carry',root,yaw:from.yaw+(to.yaw-from.yaw)*q,forward:.128,gripY:.155,
    jaw:0,walk:gait.activity,distance:q*.14,attached:true,placed:false,done:false,feet:gait.feet,gaitPhase:gait.phase});
  bird.root.updateMatrixWorld(true);
  const ox=k*(W+borders),idx=(x,y)=>(y*stride+x+ox)*3;
  const world=(x,y)=>new THREE.Vector3(root.x+(x-W/2)*metres,0,root.z+(y-H/2)*metres);
  const px=v=>[(v.x-root.x)/metres+W/2,(v.z-root.z)/metres+H/2];
  const decals=['Squiky.bodyContact','Squiky.leftContact','Squiky.rightContact'].map(name=>{
    const m=bird.root.getObjectByName(name);return {inverse:m.matrixWorld.clone().invert(),map:m.material.map.image,opacity:m.material.opacity};
  });
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const p=world(x+.5,y+.5);let light=1;
    for(const d of decals){
      const l=p.clone().applyMatrix4(d.inverse),u=l.x+.5,v=.5-l.z;
      if(u<0||u>1||v<0||v>1)continue;
      const a=d.map.data[(Math.round(v*(d.map.height-1))*d.map.width+Math.round(u*(d.map.width-1)))*4+3]/255;
      light*=1-a*d.opacity*.86;
    }
    const grain=.96+.04*Math.sin(x*1.6)*Math.sin(y*1.3),i=idx(x,y);
    image.set([124,115,91].map(c=>Math.round(c*light*grain)),i);
  }
  // Rasterize the actual low toe triangles from above; do not sketch feet.
  const depth=new Float32Array(W*H).fill(-Infinity);
  for(const name of ['Squiky.leftFoot','Squiky.rightFoot']){
    const foot=bird.root.getObjectByName(name);
    foot.traverse(m=>{
      if(!m.isMesh)return;
      const g=m.geometry,p=g.attributes.position,ii=g.index;
      if(!ii)return;
      const points=Array.from({length:p.count},(_,i)=>new THREE.Vector3().fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld));
      const uv=points.map(px),maxY=foot.getWorldPosition(new THREE.Vector3()).y-.039*bird.root.scale.x;
      for(let i=0;i<ii.count;i+=3){
        const a=ii.getX(i),b=ii.getX(i+1),c=ii.getX(i+2);
        if([a,b,c].some(j=>points[j].y>maxY))continue;
        const [ax,ay]=uv[a],[bx,by]=uv[b],[cx,cy]=uv[c];
        const det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(det)<.01)continue;
        const loX=Math.max(0,Math.floor(Math.min(ax,bx,cx))),hiX=Math.min(W-1,Math.ceil(Math.max(ax,bx,cx)));
        const loY=Math.max(0,Math.floor(Math.min(ay,by,cy))),hiY=Math.min(H-1,Math.ceil(Math.max(ay,by,cy)));
        const color=m.material.color,claw=color?.r>.60&&color?.g>.45;
        for(let y=loY;y<=hiY;y++)for(let x=loX;x<=hiX;x++){
          const u=((by-cy)*(x+.5-cx)+(cx-bx)*(y+.5-cy))/det;
          const v=((cy-ay)*(x+.5-cx)+(ax-cx)*(y+.5-cy))/det,w=1-u-v;
          if(Math.min(u,v,w)<0)continue;
          const z=u*points[a].y+v*points[b].y+w*points[c].y,j=y*W+x;
          if(z<depth[j])continue;depth[j]=z;
          const shade=.83+.17*Math.min(1,Math.max(0,(z-.0015)/.013));
          image.set((claw?[221,202,183]:[201,132,132]).map(c=>Math.round(c*shade)),idx(x,y));
        }
      }
    });
  }
}
writePng(process.argv[2]??'/tmp/squiky-contact.png',stride,H,image,'rgb');
bird.disposeContact();
console.log('Maximum sampled foot lift:',Math.round(best*1000),'mm');
