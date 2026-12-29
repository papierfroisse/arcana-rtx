import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {MysticSceneEngine} from '../src/renderer/MysticSceneEngine.ts';
import {cardMetrics,tablePlan} from '../src/renderer/TableLayout.ts';

// Camera and cue scheduling only. No DOM overlays, feather geometry or GPU.
for(const [w,h] of [[320,568],[360,740],[393,851],[390,844],[320,658],[393,727],[802,293],[390,664],[750,342]]){
  for(const [width,height] of [[w,h],[h,w]]){
    test('Tout révéler • Belline 1/9 • '+width+'×'+height,t=>{
      let sweeps=0,claps=0;
      const engine=new MysticSceneEngine({clientWidth:width,clientHeight:height},
        {playWingClap(){claps++;}}, {});
      engine.compactProfile=true;
      engine.camera=new THREE.PerspectiveCamera(45,width/height,.01,100);
      engine.cameraPreset='seer';
      engine.painted={layout(cam){cam.updateMatrixWorld();}};
      engine.readingStageMode='reveal';
      engine.activeSpread={id:'box_of_nine',cardCount:9};
      engine.metrics=cardMetrics([58,98]);
      engine.table=tablePlan('box_of_nine',engine.metrics,width<height);
      const position=new THREE.Vector3(-.134,.002,-.326);
      engine.whitePigeon={root:{position,visible:true},triggerSweep(){sweeps++;},
        getBillGrip:()=>position,resetAttention(){}};
      engine.cards=engine.table.slots.map((slot,i)=>({state:'placed',slotIndex:i,revealed:i===0,
        targetPos:new THREE.Vector3(slot.x,slot.y,slot.z)}));
      engine.ensureCardFrontLoaded=()=>{};
      const flips=[];
      engine.revealCard=card=>{flips.push(card.slotIndex);card.revealed=true;};
      engine.applyCameraPresetGeometry();
      assert.equal(engine.whitePigeon.root.visible,false);
      engine.revealAllPlaced();
      assert.equal(engine.whitePigeon.root.visible,true);
      const point=position.clone().add(new THREE.Vector3(0,.12,0)).project(engine.camera);
      assert.ok(point.toArray().every(n=>Math.abs(n)<1),JSON.stringify(point));
      for(let i=0;i<90;i++)engine.advanceGust(1/30);
      assert.equal(sweeps,1);
      assert.equal(claps,2);
      assert.deepEqual(flips.sort(),[1,2,3,4,5,6,7,8]);
      assert.ok(engine.gustOver());
      // Skip the temporary canvas crossfade only.
      const prev=globalThis.matchMedia;
      t.after(()=>{if(prev)globalThis.matchMedia=prev;else delete globalThis.matchMedia;});
      globalThis.matchMedia=()=>({matches:true});
      engine.finishTableTurn();
      assert.equal(engine.whitePigeon.root.visible,false);
    });
  }
}
