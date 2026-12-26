import * as THREE from 'three/webgpu';

interface BatchCard {
  mesh:THREE.Mesh;
  state:'stack'|'fan'|'placed'|'macro';
  bendUniform:{value:number};
  frontLoaded:boolean;
  flying:boolean;
  flipping:boolean;
}

/** Draw identical, unbent backs in one instance list. Keep the individual
 * meshes in the scene graph for picking and for the very next animated pose.
 * Geometry, textures and edge material remain owned by the deck. */
export class DeckBatch {
  readonly mesh:THREE.InstancedMesh;
  private readonly back:THREE.Material;
  constructor(geometry:THREE.BufferGeometry,edge:THREE.Material,back:THREE.Material,capacity:number){
    this.back=back;
    this.mesh=new THREE.InstancedMesh(geometry,[edge,edge,back,back,edge,edge],capacity);
    this.mesh.name='Squiky.undealt';
    this.mesh.castShadow=this.mesh.receiveShadow=true;
    this.mesh.frustumCulled=false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count=0;
  }
  sync(cards:readonly BatchCard[]):void {
    let count=0;
    for(const c of cards){
      const flat=(c.state==='fan'||c.state==='stack') && !c.frontLoaded &&
        !c.flying && !c.flipping && c.bendUniform.value===0;
      c.mesh.visible=!flat;
      if(!flat)continue;
      c.mesh.updateMatrix();
      this.mesh.setMatrixAt(count++,c.mesh.matrix);
    }
    this.mesh.count=count;
    this.mesh.visible=count>0;
    if(count)this.mesh.instanceMatrix.needsUpdate=true;
  }
  dispose():void {
    this.mesh.removeFromParent();
    this.mesh.dispose();
    this.back.dispose();
  }
}
