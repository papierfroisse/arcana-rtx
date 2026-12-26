import * as THREE from 'three/webgpu';
import {mergeArtBatch} from './CabinArtDetails.ts';

const V=THREE.Vector3;
function paint(g:THREE.BufferGeometry,hex:string,amount=1){
  const c=new THREE.Color(hex).multiplyScalar(amount);
  const p=g.attributes.position;
  const colors=new THREE.BufferAttribute(new Float32Array(3*p.count),3);
  for(let i=0;i<p.count;i++)colors.setXYZ(i,c.r,c.g,c.b);
  g.setAttribute('color',colors);
  return g;
}

/** Ivy climbs the beam between the window and the shelves. The stems and
 * the individually cupped, five-lobed leaves use a single opaque material. */
export function makeWindowIvy(){
  const parts:THREE.BufferGeometry[]=[];
  for(const [x,y,z,drop,drift,seed] of [
    [-.4,.81,-1.508,.83,-.045,1],[-.44,.72,-1.529,.51,-.175,3],
    [.442,.682,-1.49,.47,-.02,6],[.455,.673,-1.48,.29,-.10,7],
  ]){
    const pts=Array.from({length:10},(_,i)=>{
      const t=i/9;
      return new V(x+drift*t+.022*Math.sin(t*9+seed),y-drop*t,z+.027*Math.sin(t*10+seed));
    });
    const vine=new THREE.CatmullRomCurve3(pts);
    parts.push(paint(new THREE.TubeGeometry(vine,32,.0026,5,false),'#57472b'));
    for(let i=0;i<drop*21;i++){
      const t=i/(drop*21),p=vine.getPoint(t),side=i%2?1:-1;
      const size=(.046+.015*Math.cos(i*13.7+seed))*(1-.38*t);
      const leaf=new THREE.PlaneGeometry(1,1,10,10);
      const pos=leaf.attributes.position,uv=leaf.attributes.uv;
      const col=new THREE.BufferAttribute(new Float32Array(pos.count*3),3);
      const tint=new THREE.Color(['#586932','#788144','#385634','#9a903d'][i%4]);
      for(let j=0;j<pos.count;j++){
        const s=2*uv.getX(j)-1,v=uv.getY(j);
        const width=Math.pow(Math.sin(Math.PI*v),.64)*(.63-.30*v+.15*Math.sin(5*Math.PI*v));
        const vein=Math.abs(s)<.01||Math.abs(v-.4-.4*Math.abs(s))<.021;
        const light=.63+.42*v+.12*s+(vein?.42:0);
        pos.setXYZ(j,s*width*size,-size*v,size*(.21*Math.sin(v*Math.PI)+.13*s*s-.1*Math.abs(s)));
        col.setXYZ(j,tint.r*light,tint.g*light,tint.b*light);
      }
      leaf.setAttribute('color',col);leaf.computeVertexNormals();
      leaf.rotateY(.6*Math.sin(seed+i*2.7));leaf.rotateZ(side*(.48+.38*Math.cos(i*7)+.42));
      leaf.translate(p.x,p.y,p.z+.004);parts.push(leaf);
    }
  }
  const ivy=mergeArtBatch(parts,new THREE.MeshStandardNodeMaterial({side:THREE.DoubleSide,roughness:.72,vertexColors:true}));
  ivy.name='Cabin.windowIvy';
  return ivy;
}

/** Tarnished brass mortar with an open bowl, rubbed rim and inclined pestle. */
export function makeMortar(){
  const profile=[[0,0],[.045,0],[.046,.005],[.041,.009],[.025,.013],[.03,.026],
    [.042,.041],[.051,.082],[.056,.085],[.056,.09],[.049,.091],[.043,.08],[.032,.04],[.018,.027],[0,.025]];
  const bowl=new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),36);
  const pos=bowl.attributes.position;
  const colors=new THREE.BufferAttribute(new Float32Array(pos.count*3),3);
  for(let i=0;i<pos.count;i++){
    const y=pos.getY(i),bright=y>.084||y<.009;
    const c=new THREE.Color(bright?'#f2cd84':'#b78746');
    const patina=.84+.16*Math.cos(pos.getX(i)*178+y*72+pos.getZ(i)*199);
    c.multiplyScalar(patina*(i%profile.length>=10?.46:1));
    colors.setXYZ(i,c.r,c.g,c.b);
  }
  bowl.setAttribute('color',colors);
  const pestle=new THREE.LatheGeometry([[0,0],[.016,.005],[.016,.023],[.007,.054],[.009,.143],[.012,.154],[.009,.16],[0,.162]].map(([r,y])=>new THREE.Vector2(r,y)),18);
  pestle.rotateZ(-.55);pestle.translate(-.012,.027,0);
  const mortar=mergeArtBatch([bowl,paint(pestle,'#c79854')],new THREE.MeshStandardNodeMaterial({vertexColors:true,metalness:.72,roughness:.36}));
  mortar.name='Cabin.mortar';mortar.position.set(.033,.146,-1.611);
  return mortar;
}

/** Forged dogs hold the logs behind a bowed iron rail. */
export function makeFireDogs(){
  const iron:THREE.BufferGeometry[]=[];
  for(const side of [-1,1]){
    const x=side*.19;
    iron.push(new THREE.CylinderGeometry(.009,.013,.142,9).translate(x,.202,.215));
    iron.push(new THREE.SphereGeometry(.016,12,8).translate(x,.277,.215));
    iron.push(new THREE.BoxGeometry(.021,.017,.32).translate(x,.159,.061));
    iron.push(new THREE.BoxGeometry(.073,.012,.048).translate(x,.136,.215));
  }
  const rail=new THREE.QuadraticBezierCurve3(new V(-.19,.188,.215),new V(0,.177,.235),new V(.19,.188,.215));
  iron.push(new THREE.TubeGeometry(rail,16,.007,7,false));
  const rack=mergeArtBatch(iron,new THREE.MeshStandardNodeMaterial({color:'#44352b',roughness:.61,metalness:.78}));
  rack.name='Cabin.fireDogs';
  return rack;
}
