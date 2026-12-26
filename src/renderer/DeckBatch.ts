import * as THREE from 'three/webgpu';
import {attribute,positionLocal} from 'three/tsl';

interface BatchCard {
  mesh:THREE.Mesh;
  state:'stack'|'fan'|'placed'|'macro';
  bendUniform:{value:number};
  frontLoaded:boolean;
  flying:boolean;
  flipping:boolean;
}

/** Draw undealt cards with individually animated curvature in one instance list. Keep the individual
 * meshes in the scene graph for picking and for the very next animated pose.
 * Geometry, textures and edge material remain owned by the deck. */
export class DeckBatch {
  readonly mesh:THREE.InstancedMesh;
  private readonly back:THREE.Material;
  private readonly edge:THREE.Material;
  private readonly lift:THREE.InstancedBufferAttribute;
  constructor(geometry:THREE.BufferGeometry,edge:THREE.Material,back:THREE.Material,capacity:number){
    this.back=back;
    this.edge=edge.clone();
    const sheet=geometry.clone();
    // NodeMaterial transforms the instance before applying positionNode.
    // Precompute the local arch once and pass its oriented lift per card.
    const pos=sheet.attributes.position;
    sheet.computeBoundingBox();
    const half=sheet.boundingBox!.max.z;
    const profile=new Float32Array(pos.count);
    for(let i=0;i<pos.count;i++)profile[i]=Math.cos(pos.getZ(i)/half*Math.PI*.5);
    sheet.setAttribute('paperArch',new THREE.BufferAttribute(profile,1));
    this.lift=new THREE.InstancedBufferAttribute(new Float32Array(3*capacity),3);
    this.lift.setUsage(THREE.DynamicDrawUsage);
    sheet.setAttribute('paperLift',this.lift);
    const flex=positionLocal.add(attribute('paperLift','vec3').mul(attribute('paperArch','float')));
    for(const material of [this.edge,back]){
      if(material instanceof THREE.NodeMaterial)material.positionNode=flex;
    }
    this.mesh=new THREE.InstancedMesh(sheet,[this.edge,this.edge,back,back,this.edge,this.edge],capacity);
    this.mesh.name='Squiky.undealt';
    this.mesh.castShadow=this.mesh.receiveShadow=true;
    this.mesh.frustumCulled=false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count=0;
  }
  sync(cards:readonly BatchCard[]):void {
    let count=0;
    for(const c of cards){
      const grouped=(c.state==='fan'||c.state==='stack') && !c.frontLoaded &&
        !c.flying && !c.flipping;
      c.mesh.visible=!grouped;
      if(!grouped)continue;
      c.mesh.updateMatrix();
      const m=c.mesh.matrix.elements, bend=c.bendUniform.value;
      this.lift.setXYZ(count,m[4]*bend,m[5]*bend,m[6]*bend);
      this.mesh.setMatrixAt(count++,c.mesh.matrix);
    }
    this.mesh.count=count;
    this.mesh.visible=count>0;
    if(count){this.mesh.instanceMatrix.needsUpdate=true;this.lift.needsUpdate=true;}
  }
  dispose():void {
    this.mesh.removeFromParent();
    this.mesh.dispose();
    this.mesh.geometry.dispose();
    this.edge.dispose();
    this.back.dispose();
  }
}
