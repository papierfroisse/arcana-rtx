// Diagnostic hors écran sur le prototype (Node 24, depuis la racine du dépôt).
// Aucun accès réseau, rendu GPU ou mesure de FPS. Exécuter avec node docs/mobile/mesure-vol.mjs
import * as T from 'three/webgpu';
import {MysticSceneEngine} from '../../src/renderer/MysticSceneEngine.ts';
import {WhitePigeonOracle} from '../../src/renderer/WhitePigeonOracle.ts';
import {buildPaintedRoom} from '../../src/renderer/PaintedRefuge.ts';
import {placePlate} from '../../src/renderer/RefugePlate.ts';
import {cardCorners,paintedPortraitFrame,nineConsultationFrame} from '../../src/renderer/ConsultationFraming.ts';
import {tablePlan,cardMetrics} from '../../src/renderer/TableLayout.ts';
import {loadReadings} from '../../src/engine/CardVoice.ts';
await loadReadings();
const gradient={addColorStop(){}};
const context=new Proxy({createRadialGradient:()=>gradient,createLinearGradient:()=>gradient},
  {get:(obj,key)=>obj[key]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>context})};
const bird=new WhitePigeonOracle(()=>.5,true);
const wings=bird.root.getObjectsByProperty('name','Squiky.foldedWingFeathers');
const tmp=new T.Vector3();
const series=[];
for(const [w,h] of [[320,568],[360,740],[390,844],[844,390],[802,293],[667,375],[768,1024]]){
  const a=w/h,m=cardMetrics([58,98]);
  const f=(a<1?paintedPortraitFrame:nineConsultationFrame)(a,m);
  const camera=new T.PerspectiveCamera(f.fov,a,.02,24);
  camera.position.set(...f.position);camera.lookAt(...f.look);camera.updateMatrixWorld();
  const scene=new T.Scene();
  const room=buildPaintedRoom(scene,(_,width,height,view,edge)=>{
    const portrait=width/height<.82;
    return {portrait,hasNest:true,...placePlate(width,height,portrait?852:1671,portrait?1846:941,portrait,edge)};
  });
  const plan=tablePlan('box_of_nine',m,a<1);
  room.layout(camera,'room',Math.max(...cardCorners(plan.slots,m).map(c=>c[2])));
  const engine=new MysticSceneEngine({}, {playContact(){},playWingClap(){}},{});
  Object.assign(engine,{scene,whitePigeon:bird,camera,painted:room,cameraPreset:'seer'});
  engine.setWelcome(true);
  if(!engine.flyPaper()){console.log(w,h,'hors cadre');continue}
  function extent(meshes){
    let l=Infinity,r=-Infinity,b=-Infinity,t=Infinity;
    for(const mesh of meshes){
      const p=mesh.geometry.attributes.position;
      for(let j=0;j<p.count;j++){
        tmp.fromBufferAttribute(p,j).applyMatrix4(mesh.matrixWorld).project(camera);
        const x=(tmp.x+1)*w/2,y=(1-tmp.y)*h/2;
        l=Math.min(l,x);r=Math.max(r,x);b=Math.max(b,y);t=Math.min(t,y);
      }
    }
    return {width:Math.round(r-l),height:Math.round(b-t),margin:Math.min(l,w-r,t,h-b)};
  }
  let cut=0,margin=Infinity,table,arrival,peak,eyesOut=0;
  const eyes=bird.root.getObjectsByProperty('name','Squiky.eye');
  const trace=[];
  for(let i=1;i<=173;i++){
    engine.advanceFlight(1/30);
    engine.paper.updateMatrixWorld(true);
    if(i===30)table=extent([engine.paper]).width;
    if(i===100)arrival=extent([engine.paper]);
    if(i<54||i>165)continue;
    if(eyes.some(e=>Math.abs(e.getWorldPosition(tmp).project(camera).y)>1||Math.abs(tmp.x)>1))eyesOut++;
    const edge=extent(wings).margin;
    if(edge<0)cut++;
    if(edge<margin){margin=edge;peak=(i/30).toFixed(2)}
    trace.push(Math.round(edge));
  }
  console.log(w,h,table,arrival.width,arrival.height,cut,eyesOut,Math.round(margin),peak);
  series.push({name:w+' × '+h,trace,cut});
  room.disposeRain();
}
if(process.argv.includes('--svg')){
  const {writeFileSync}=await import('node:fs');
  const rows=series.map(({name,trace,cut},i)=>{
    const x=j=>218+j*6;
    const points=trace.map((m,j)=>x(j)+','+(52-m*.25)).join(' ');
    return `<g transform="translate(0 ${106+i*109})">
      <text x="34" y="40" font-weight="bold">${name}</text>
      <text x="34" y="64" font-size="15" fill="#844330">${cut} / 112 hors cadre</text>
      <rect x="215" width="672" height="52" fill="#e1efe8"/>
      <rect x="215" y="52" width="672" height="45" fill="#fae3d8"/>
      <path d="M215 52h672" stroke="#996453" stroke-dasharray="4 3"/>
      <polyline points="${points}" fill="none" stroke="#214b4b" stroke-width="2.5"/>
      <circle cx="${x(trace.indexOf(Math.min(...trace)))}" cy="${52-Math.min(...trace)*.25}" r="4.5" fill="#b63f21"/>
    </g>`;
  }).join('');
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="920" height="826" viewBox="0 0 920 826">
  <rect width="920" height="826" fill="#fffcf6"/>
  <g font-family="DejaVu Sans,sans-serif" fill="#203637" font-size="17">
  <text x="34" y="39" font-size="25" font-weight="bold">Squiky · Marge entre les ailes et le bord de l’écran</text>
  <text x="34" y="71" font-size="16">En vert, les ailes tiennent dans le cadre. En rose, elles dépassent. Le point marque le pire écart.</text>
  ${rows}
  <text x="218" y="783">1,80 s</text><text x="308" y="783" text-anchor="middle" fill="#a03921">2,30 s</text>
  <text x="497" y="783" text-anchor="middle">3,35 s · dépôt</text><text x="884" y="783" text-anchor="end">5,50 s</text>
  <text x="34" y="812" font-size="14">Projection du modèle compact · 30 positions par seconde · 1 unité verticale pour 4 pixels CSS</text></g></svg>`;
  writeFileSync(new URL('./vol-cadrage.svg',import.meta.url),svg);
}
