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
