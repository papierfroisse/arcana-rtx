import * as THREE from 'three/webgpu';
import {CLOTH_SURFACE} from './TableLayout.ts';

const clamp=(v:number)=>THREE.MathUtils.clamp(v,0,1);
const smooth=(v:number)=>{const a=clamp(v);return a*a*(3-2*a);};
const hash=(n:number,s:number)=>{const f=Math.sin(n*72.931+s*19.729)*43758.5453;return f-Math.floor(f);};

/** Metric cloth geometry. Wrinkles remain around the free edges; the actual
 * playing area and the bird's route stay level with the physical card surface. */
export function runnerSample(u:number,v:number):THREE.Vector3{
  const x0=u*.52,z0=v*.39-.01;
  const ex=smooth((Math.abs(u)-.79)/.21),ez=smooth((Math.abs(v)-.85)/.15);
  const x=x0+ex*(.005*Math.sin(v*11+.5)+.0031*Math.cos(v*24+1.6)+.0023*Math.sin(v*37));
  const z=z0+ez*(.004*Math.sin(u*9.4-.8)+.0041*Math.sin(u*19+.5)+.0018*Math.cos(u*32));
  const xl=smooth((-x-.397)/.125),xr=smooth((x-.335)/.185);
  const front=smooth((z-.254)/.125),back=smooth((-z-.366)/.035);
  const edge=Math.max(xl,xr,front,back);
  // Broad irregular folds with a couple of faint secondary ripples, not
  // a tiled sine wave. Never displace the inner card contact plane.
  const wave=.5+.5*Math.sin(20*x+15*z+1.4*Math.sin(z*12));
  const ridge=Math.exp(-(((x+.475-.019*Math.sin(z*8))/.025)**2));
  const frontRoll=Math.exp(-(((z-.34-.014*Math.sin(x*11))/.023)**2));
  const height=edge*(.0012+.0038*wave+.0045*ridge+.0042*frontRoll
    +.0011*(.5+.5*Math.sin(44*x-28*z)));
  return new THREE.Vector3(x,CLOTH_SURFACE+height,z);
}

/** One cloth surface plus its thin actual hem/skirt; realistic outline and UV.
 * The upper surface is outward-facing and single-sided-compatible. */
export function buildLinenRunnerGeometry(columns=76,rows=56):THREE.BufferGeometry{
  const p:number[]=[],uv:number[]=[],colors:number[]=[],idx:number[]=[];
  const add=(point:THREE.Vector3,u:number,v:number,shade:number)=>{
    const i=p.length/3;p.push(point.x,point.y,point.z);uv.push((u+1)*.5,(v+1)*.5);
    colors.push(shade,shade,shade);return i;
  };
  for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
    const u=i/columns*2-1,v=j/rows*2-1,point=runnerSample(u,v);
    // Mottled dye and wear, independent of lighting.
    const wear=.048*Math.sin(u*7.9+Math.cos(v*8.7))+.035*Math.sin(v*13.8-u*3.1);
    const hem=smooth((Math.max(Math.abs(u),Math.abs(v))-.94)/.06);
    const shade=.96+wear+.04*(hash(i,j)-.5)-.12*hem;
    add(point,u,v,shade);
    if(i<columns&&j<rows){
      const k=j*(columns+1)+i;
      idx.push(k,k+columns+1,k+1,k+1,k+columns+1,k+columns+2);
    }
  }
  const boundary:[number,number][]=[];
  for(let i=0;i<columns;i++)boundary.push([-1+2*i/columns,-1]);
  for(let j=0;j<rows;j++)boundary.push([1,-1+2*j/rows]);
  for(let i=0;i<columns;i++)boundary.push([1-2*i/columns,1]);
  for(let j=0;j<rows;j++)boundary.push([-1,1-2*j/rows]);
  for(let i=0;i<boundary.length;i++){
    const [u,v]=boundary[i]!,[a,b]=boundary[(i+1)%boundary.length]!;
    const start=runnerSample(u,v),end=runnerSample(a,b);
    const bottom=start.clone(),bottomEnd=end.clone();bottom.y-=.00135;bottomEnd.y-=.00135;
    const k=add(start,u,v,.91);add(end,a,b,.91);add(bottom,u,v,.79);add(bottomEnd,a,b,.79);
    idx.push(k,k+1,k+2,k+1,k+3,k+2);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(idx);geometry.computeVertexNormals();
  return geometry;
}

/** A sparse organic frayed edge; thread ends follow the deformed cloth. */
export function buildRunnerThreads():THREE.Mesh {
  const pos:number[]=[],colors:number[]=[],indices:number[]=[];
  for(const side of [-1,1]){
    for(let i=0;i<105;i++){
      if(hash(i,side)<.16)continue;
      const v=-.985+1.97*i/104;
      const start=runnerSample(side,v);
      const end=start.clone();
      end.x+=side*(.0025+hash(i,side+3)*.008);
      end.y=Math.max(.0015,start.y-hash(i,side+7)*.003);
      end.z+=(hash(i,side+9)-.5)*.004;
      const w=.00022+hash(i,side+12)*.00026,k=pos.length/3;
      pos.push(start.x,start.y+.0001,start.z-w,start.x,start.y+.0001,start.z+w,
        end.x,end.y,end.z-w*.35,end.x,end.y,end.z+w*.35);
      const c=new THREE.Color('#8D8466').multiplyScalar(.69+.28*hash(i,side+5));
      for(let j=0;j<4;j++)colors.push(c.r,c.g,c.b);
      indices.push(k,k+2,k+1,k+1,k+2,k+3);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,new THREE.MeshStandardNodeMaterial({vertexColors:true,roughness:.96,side:THREE.DoubleSide}));
  mesh.name='Cabin.linenThreads';mesh.receiveShadow=true;return mesh;
}
