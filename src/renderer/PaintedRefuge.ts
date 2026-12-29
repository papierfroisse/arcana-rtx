import {rainOffset,windowRain} from './WindowRain.ts';
import {cabinClock} from './CabinHours.ts';
/** The painted cabin used by every consultation. One picture carries walls,
 * cloth and still life; its flames move inside the picture, and Squiky and the
 * cards receive real light and cast real shadows on an invisible table. */
import * as THREE from 'three/webgpu';
import {Fn,If,exp,float,smoothstep,screenUV,sin,texture,uniform,vec2,vec3,vec4} from 'three/tsl';
import type {loadRefuge,PlateView} from './RefugePlate.ts';
import type {RhosgobelCabinHandles} from './RhosgobelCabin3D.ts';
import {candleOutput,hearthFlicker,TABLE_CANDLE} from './CabinLighting.ts';
import {PAINTED_HEARTH} from './TableContact.ts';
import {CANDLE_BASE} from './LinenLight.ts';
import {CLOTH_BACK,CLOTH_SURFACE} from './TableLayout.ts';
import {SQUIKY_PERCH} from './SquikyMotion.ts';

/** Centres and half-sizes measured on the two pictures, in picture fractions. */
const SPOTS={
  wide:{fire:[.945,.215,.062,.125],wax:[.1445,.262,.011,.044],ball:[.747,.292,.054,.088]},
  tall:{fire:[.945,.225,.095,.062],wax:[.0555,.327,.018,.020],ball:[.925,.348,.070,.032]},
} as const;

export interface PaintedRoom extends RhosgobelCabinHandles {
  /** Soft light on the card held up for reading, 0 to 1. */
  setReading(amount:number,camera:THREE.PerspectiveCamera):void;
  nestPoint():THREE.Vector2|null;
  setRain(enabled:boolean):void;
  setStillRain(still:boolean):void;
  disposeRain():void;
  layout(camera:THREE.PerspectiveCamera,view:PlateView,front?:number):void;
}

export function buildPaintedRoom(scene:THREE.Scene,paint:Awaited<ReturnType<typeof loadRefuge>>):PaintedRoom{
  const root=new THREE.Group();
  const plate=new THREE.CanvasTexture(document.createElement('canvas'));
  plate.colorSpace=THREE.SRGBColorSpace;
  plate.generateMipmaps=false;
  plate.minFilter=THREE.LinearFilter;
  const time=uniform(0),pulse=uniform(1),waxPulse=uniform(1),draft=uniform(0),glint=uniform(0);
  const wet=uniform(0),flow=uniform(new THREE.Vector2());
  let stillRain=false;
  const drops=new THREE.CanvasTexture(windowRain());
  drops.wrapT=THREE.RepeatWrapping;
  drops.generateMipmaps=false;drops.minFilter=THREE.LinearFilter;
  const reduced=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
  let rainy=false,roomVisible=false;
  const pane=uniform(new THREE.Vector4()),forest=uniform(new THREE.Vector3(1,1,1));
  const map=uniform(new THREE.Vector4(1,1,0,0));
  const fire=uniform(new THREE.Vector4()),wax=uniform(new THREE.Vector4()),ball=uniform(new THREE.Vector4());

  scene.backgroundNode=Fn(()=>{
    // Screen position -> position in the picture, both from the top left.
    const p=screenUV.mul(map.xy).add(map.zw);
    const inside=(spot:typeof fire)=>{
      const d=p.sub(spot.xy).div(spot.zw);
      return exp(d.dot(d).mul(-1.25));
    };
    const hearth=inside(fire),flame=inside(wax);
    // Height above the bottom of the flame: embers and wick hold still.
    const rise=fire.y.add(fire.w).sub(p.y).div(fire.w.mul(2)).clamp(0,1);
    const y=p.y.div(fire.w),x=p.x.div(fire.z);
    const sway=sin(y.mul(5.1).add(time.mul(7.3)).add(x.mul(2.1))).mul(.5)
      .add(sin(y.mul(9.7).add(time.mul(11.9)).sub(x.mul(3.7))).mul(.32))
      .add(sin(y.mul(17.3).add(time.mul(18.7)).add(x.mul(6.3))).mul(.18));
    const lick=sin(time.mul(5.3).add(x.mul(4.6))).mul(.6).add(sin(time.mul(8.9).sub(x.mul(7.9))).mul(.4));
    const waxRise=wax.y.add(wax.w).sub(p.y).div(wax.w.mul(2)).clamp(0,1);
    const breeze=sin(time.mul(2.3)).mul(.6).add(sin(time.mul(5.9)).mul(.4));
    const shift=vec2(
      sway.mul(hearth).mul(rise).mul(fire.z).mul(.26)
        .add(breeze.add(draft.mul(4.2)).mul(flame).mul(waxRise).mul(waxRise).mul(wax.z).mul(.55)),
      lick.mul(hearth).mul(rise).mul(fire.w).mul(.20)
        .add(sin(time.mul(7.1)).sub(draft.abs().mul(3)).mul(flame).mul(waxRise).mul(wax.w).mul(.10)));
    const at=screenUV.add(shift.div(map.xy)).clamp(.001,.999);
    const original=texture(plate,vec2(at.x,float(1).sub(at.y))).rgb;
    // The sill slopes in both paintings. Mask the cool glass, excluding
    // warm reflections, the candle in front of it and the timber surround.
    const inset=p.x.sub(pane.x).min(pane.y.sub(p.x)).min(pane.z.sub(p.x.mul(pane.w)).sub(p.y));
    const glass=smoothstep(float(0),float(.009),inset)
      .mul(smoothstep(float(.001),float(.022),original.b.sub(original.r.mul(.65))));
    const outside=original.mul(forest.sub(1).mul(glass).add(1));
    const colour=outside.toVar();
    // Explicit LOD keeps texture sampling valid inside divergent branches.
    If(wet.greaterThan(0).and(inset.greaterThan(0)),()=>{
      const u=p.x.sub(pane.x).div(pane.y.sub(pane.x)).clamp(.002,.998);
      const v=float(1).sub(p.y.div(pane.z.max(.01)));
      const layer=(index:number,offset:THREE.Node)=>{
        const water=texture(drops,vec2(u.add(index).div(3),v.add(offset))).level(float(0));
        const alpha=water.a.mul(glass).mul(.82);
        colour.assign(colour.mul(float(1).sub(alpha)).add(water.rgb.mul(alpha)));
      };
      layer(0,float(0));
      If(wet.greaterThan(1),()=>{
        layer(1,flow.x);
        layer(2,flow.y);
      });
    });
    // Firelight spreads around the hearth and candle with the same pulse.
    const far=(spot:typeof fire,reach:number)=>exp(p.sub(spot.xy).div(spot.zw.mul(reach)).length().mul(-1.6));
    const warm=far(fire,3.4).mul(pulse.sub(1)).mul(2.1).add(far(wax,7).mul(waxPulse.sub(1)).mul(1.35));
    const b=p.sub(ball.xy).div(ball.zw);
    const shine=exp(b.dot(b).mul(-1.7)).mul(glint);
    return vec4(colour.mul(warm.add(1).max(.55)).add(colour.add(.05).mul(vec3(1,.82,.5)).mul(shine)),1);
  })();

  // Table which only darkens where the window light is blocked.
  const ground=new THREE.ShadowNodeMaterial({color:0x080503,opacity:.40,transparent:true,depthWrite:false});
  const cloth=new THREE.Mesh(new THREE.PlaneGeometry(2.6,2.2),ground);
  cloth.rotation.x=-Math.PI/2;
  cloth.position.y=CLOTH_SURFACE;
  cloth.receiveShadow=true;
  cloth.renderOrder=-4;
  root.add(cloth);

  const window=new THREE.SpotLight('#B9D4EE',7.2,5.5,.42,.8,1.55);
  window.position.set(-.80,1.95,-1.35);
  window.target.position.set(-.05,0,-.03);
  window.castShadow=true;
  window.shadow.mapSize.setScalar(320); // Few texels: a wide, soft penumbra like the painted light.
  window.shadow.camera.near=.4;window.shadow.camera.far=4;
  window.shadow.bias=-.0002;window.shadow.normalBias=.0011;
  window.shadow.radius=5;
  const windowColour=window.color.clone();
  const clock=cabinClock(({forest:rgb,light,power})=>{
    forest.value.set(...rgb);
    window.color.setRGB(...light).multiply(windowColour);
    window.intensity=7.2*power;
  });
  const hearth=new THREE.SpotLight('#FF9A4E',7.8,4.2,.8,.9,1.7);
  hearth.position.set(...PAINTED_HEARTH);
  hearth.target.position.set(-.08,.06,-.08);
  const candle=new THREE.PointLight(TABLE_CANDLE.color,.42,1.3,TABLE_CANDLE.decay);
  candle.position.set(-.42,TABLE_CANDLE.lightY,-.25);
  const reading=new THREE.DirectionalLight('#FFE6C4',0);
  root.add(reading,reading.target);
  root.add(window,window.target,hearth,hearth.target,candle);

  // Same handles as the modelled cabin. The core is never drawn: its opacity
  // carries the reveal glint to the painted sphere.
  const crystalCore=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicNodeMaterial({transparent:true,opacity:0}));
  let key='';
  let nest:THREE.Vector2|null=null;
  let base:typeof CANDLE_BASE[keyof typeof CANDLE_BASE]=CANDLE_BASE.wide;
  return {
    root,crystalCore,linenMaterial:new THREE.MeshPhysicalNodeMaterial(),
    setNineLayout(){},
    nestPoint:()=>nest,
    setRain(on){rainy=on;},
    setStillRain(still){stillRain=still;},
    disposeRain(){drops.dispose();},
    update(t,wind=0){
      clock();
      wet.value=rainy&&roomVisible?(stillRain||reduced?.matches?1:2):0;
      if(wet.value===2)flow.value.set(rainOffset(t,false),rainOffset(t,true));
      draft.value=wind;
      time.value=t%1000;
      pulse.value=hearthFlicker(t);
      hearth.intensity=7.8*(1+(pulse.value-1)*.75);
      waxPulse.value=candleOutput(t,wind);
      candle.intensity=.42*waxPulse.value;
      glint.value=Math.max(0,(crystalCore.material as THREE.MeshBasicNodeMaterial).opacity-.012)*17;
    },
    setReading(amount,camera){
      reading.intensity=2.3*amount;
      reading.position.set(-.25,.35,1).applyQuaternion(camera.quaternion);
    },
    layout(camera,view,front){
      roomVisible=view==='room';
      const canvas=plate.image as HTMLCanvasElement;
      const h=Math.round(Math.min(1846,Math.sqrt(1800000/camera.aspect))),w=Math.round(h*camera.aspect);
      // The painted cloth must end behind the pigeon, never under her feet.
      camera.updateMatrixWorld();
      const line=(z:number)=>(1-new THREE.Vector3(SQUIKY_PERCH.x,0,z).project(camera).y)/2;
      const edge={far:line(CLOTH_BACK-.20),near:line(CLOTH_BACK),front:front===undefined?undefined:Math.min(1.02,line(front)+.012)};
      const next=[w,h,view,edge.far.toFixed(4),edge.near.toFixed(4),edge.front?.toFixed(4)].join(':');
      if(key!==next){
        key=next;
        // A resized canvas needs a new GPU texture, not an update in place.
        if(canvas.width!==w||canvas.height!==h){plate.dispose();canvas.width=w;canvas.height=h}
        const r=paint(canvas.getContext('2d')!,w,h,view,edge);
        const nx=(r.x+r.width*(r.portrait?.657:.623))/w;
        const ny=(r.y+r.height*(r.portrait?.158:.166)-r.width*(r.portrait?.204:.113)*.1)/h;
        nest=view==='room'&&nx>.04&&nx<.96&&ny>.01&&ny<.8&&r.hasNest!==false?
          new THREE.Vector2(nx*2-1,1-ny*2):null;
        plate.needsUpdate=true;
        map.value.set(w/r.width,h/r.height,-r.x/r.width,-r.y/r.height);
        if(view==='cloth')pane.value.set(2,-1,0,0);
        else if(r.portrait)pane.value.set(.063,.348,.283,.064);
        else pane.value.set(.078,.369,.318,.074);
        base=r.portrait?CANDLE_BASE.tall:CANDLE_BASE.wide;
        const spots:{fire:readonly number[];wax:readonly number[];ball:readonly number[]}=r.portrait?SPOTS.tall:SPOTS.wide;
        fire.value.fromArray(spots.fire);wax.value.fromArray(spots.wax);ball.value.fromArray(spots.ball);
      }
      // Put the real candle light over the painted wick, wherever it lands.
      if(view!=='room')return;
      const foot=new THREE.Vector3((base.x-map.value.z)/map.value.x*2-1,
        1-(base.y-map.value.w)/map.value.y*2,.5).unproject(camera).sub(camera.position);
      if(foot.y<-.01){
        foot.multiplyScalar(-camera.position.y/foot.y).add(camera.position);
        candle.position.set(THREE.MathUtils.clamp(foot.x,-.9,.9),TABLE_CANDLE.lightY,THREE.MathUtils.clamp(foot.z,-.9,.4));
      }
    },
  };
}
