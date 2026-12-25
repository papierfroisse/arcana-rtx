import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WINDOW_OPENING as opening,CABIN_WALL as wall,WINDOW_KEY as key,
  backWallPanels,windowTarget,windowRayAt,hearthFlicker,HEARTH_LIGHTING,
} from '../src/renderer/CabinLighting.ts';
import {GraphicsUnavailableError,isUnavailableWebGLBackend} from '../src/renderer/GraphicsSupport.ts';

test('back wall panels tile the rectangular cabin wall except for the actual window',()=>{
  const panels=backWallPanels();
  const area=(p)=>(p.right-p.left)*(p.top-p.bottom);
  assert.ok(panels.every(p=>area(p)>0));
  const expected=area(wall)-area(opening);
  assert.ok(Math.abs(panels.reduce((s,p)=>s+area(p),0)-expected)<1e-10);
  // Sample an array of points away from panel borders. Exactly one panel
  // covers every point outside the window, zero inside it.
  for(let x=wall.left+.013;x<wall.right;x+=.037){
    for(let y=wall.bottom+.017;y<wall.top;y+=.041){
      const inWindow=x>opening.left&&x<opening.right&&y>opening.bottom&&y<opening.top;
      const n=panels.filter(p=>x>=p.left&&x<p.right&&y>=p.bottom&&y<p.top).length;
      assert.equal(n,inWindow?0:1);
    }
  }
});

test('moving window key crosses both faces of the real aperture at all sampled phases',()=>{
  for(let t=0;t<100;t+=.25){
    for(const z of [opening.z-opening.depth/2,opening.z+opening.depth/2]){
      const [x,y]=windowRayAt(z,windowTarget(t));
      assert.ok(x>opening.left+.10&&x<opening.right-.10);
      assert.ok(y>opening.bottom+.10&&y<opening.top-.10);
    }
  }
  assert.ok(key.position[2]<opening.z-opening.depth/2);
  assert.ok(key.target[2]>opening.z+opening.depth/2);
});

test('hearth glow and interior-directed spill remain positive, coherent and bounded',()=>{
  for(let t=0;t<120;t+=.023){
    const f=hearthFlicker(t);
    assert.ok(f>.74&&f<1.26);
    assert.ok(HEARTH_LIGHTING.inner.intensity*f>0);
    assert.ok(HEARTH_LIGHTING.spill.intensity*f>0);
  }
  assert.ok(HEARTH_LIGHTING.target[2]>HEARTH_LIGHTING.position[2]);
});

test('missing WebGL2 context is diagnosed without hiding unrelated renderer errors',()=>{
  assert.equal(isUnavailableWebGLBackend({isWebGLBackend:true,gl:null}),true);
  assert.equal(isUnavailableWebGLBackend({isWebGLBackend:true,gl:{}}),false);
  assert.equal(isUnavailableWebGLBackend({isWebGPUBackend:true}),false);
  assert.equal(isUnavailableWebGLBackend(null),false);
  const cause=new TypeError('getSupportedExtensions');
  const error=new GraphicsUnavailableError(cause);
  assert.equal(error.cause,cause);
  assert.equal(error.name,'GraphicsUnavailableError');
});

import {CABIN_LOOK,FIREPLACE,TABLE_CANDLE,candleFlicker,crystalShimmer,
  REFLECTION_ORIGIN,cabinRadiance,reflectionDirection} from '../src/renderer/CabinLighting.ts';
function towards(p){
  const d=p.map((v,i)=>v-REFLECTION_ORIGIN[i]);
  const l=Math.hypot(...d);return d.map(v=>v/l);
}
test('indoor HDR probe places cool window panes and warm hearth in their actual directions',()=>{
  const window=cabinRadiance(towards([-.70,.49,opening.z]));
  const mullion=cabinRadiance(towards([-.92,.49,opening.z]));
  const wood=cabinRadiance(towards([0,.6,opening.z]));
  const fireplace=cabinRadiance(towards([FIREPLACE.position[0],FIREPLACE.position[1]+.31,FIREPLACE.position[2]+.24]));
  assert.ok(window[2]>window[0]*1.6&&window[2]>1);
  assert.ok(window[2]>mullion[2]*8);
  assert.ok(wood.every(v=>v<.2));
  assert.ok(fireplace[0]>2&&fireplace[0]>fireplace[2]*5);
  assert.ok(cabinRadiance([0,1,0]).every(v=>v<.2));
  assert.ok(cabinRadiance([0,0,1]).every(v=>v<.2));
  const [x,y,z]=TABLE_CANDLE.position;
  const candle=cabinRadiance(towards([x,y+.123,z]));
  assert.ok(candle[0]>5&&candle[0]>candle[2]*4);
  assert.ok(CABIN_LOOK.exposure>0&&CABIN_LOOK.exposure<1.3);
});
test('reflection sampling is finite, nonnegative, seamless and unit length',()=>{
  for(let y=0;y<=64;y++){
    const v=y/64;
    const a=reflectionDirection(0,v),b=reflectionDirection(1,v);
    assert.ok(a.every((n,i)=>Math.abs(n-b[i])<1e-10));
    for(let x=0;x<=128;x++){
      const d=reflectionDirection(x/128,v);
      assert.ok(Math.abs(Math.hypot(...d)-1)<1e-10);
      assert.ok(cabinRadiance(d).every(n=>Number.isFinite(n)&&n>=0&&n<=15));
    }
  }
});
test('candle intensity and crystal reveal have bounded natural transitions',()=>{
  for(let t=0;t<120;t+=.029)assert.ok(candleFlicker(t,.9)>.86&&candleFlicker(t,.9)<1.14);
  assert.equal(crystalShimmer(-Infinity),0);
  assert.equal(crystalShimmer(0),0);
  assert.equal(crystalShimmer(1),1);
  assert.equal(crystalShimmer(2),0);
  assert.equal(crystalShimmer(5),0);
});

import {CABIN_TABLE,forestWindowTransmission} from '../src/renderer/CabinLighting.ts';
import {createForestCanopyGoboTexture} from '../src/renderer/RhosgobelShadersTSL.ts';
test('tabletop probe responds to linen and oak before the room floor',()=>{
  const linen=cabinRadiance(towards([0,CABIN_TABLE.top,0]));
  const oak=cabinRadiance(towards([.68,CABIN_TABLE.top,.1]));
  const floor=cabinRadiance(towards([1.3,wall.bottom,0]));
  assert.ok(linen[1]/linen[0]>.87,'olive linen rather than orange room floor');
  assert.ok(oak[0]>linen[0]*1.3&&oak[1]/oak[0]<linen[1]/linen[0]);
  assert.ok(floor[0]<oak[0]);
  // Candle spill on linen has a small warm gradient, not emissive fabric.
  const [x,,z]=TABLE_CANDLE.position;
  const warm=cabinRadiance(towards([x,CABIN_TABLE.top,z]));
  assert.ok(warm[0]>linen[0]&&warm[0]<.25&&warm[0]/warm[2]>linen[0]/linen[2]);
});
test('window gobo retains a neutral broad modulation, not painted duplicate bars',()=>{
  const t=createForestCanopyGoboTexture();
  assert.equal(t.image.width,128);assert.equal(t.image.height,128);
  assert.equal(t.colorSpace,'');
  const pixels=t.image.data;let lo=255,hi=0;
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    const i=(y*128+x)*4,v=pixels[i];
    assert.equal(v,pixels[i+1]);assert.equal(v,pixels[i+2]);assert.equal(pixels[i+3],255);
    assert.equal(v,Math.round(255*forestWindowTransmission((x+.5)/128,(y+.5)/128)));
    lo=Math.min(lo,v);hi=Math.max(hi,v);
    if(x>0)assert.ok(Math.abs(v-pixels[i-4])<8,'no dark hard bar painted into the light map');
  }
  assert.ok(lo>=198&&hi-lo>20&&hi<=253);t.dispose();
});
