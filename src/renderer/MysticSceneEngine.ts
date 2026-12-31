import {flight,paperBird,paperStart,pickup,delivery} from './NestFlight.ts';
import {nestStage} from '../storage/Nest.ts';
import {RainBudget} from './WindowRain.ts';
import {kernels,napAt,peckPose,seedPosition} from './SquikyBreak.ts';
import {loadRefuge,type PlateView} from './RefugePlate.ts';
import type {Mood} from '../audio/SquikyCall.ts';
import {buildPaintedRoom,type PaintedRoom} from './PaintedRefuge.ts';
/**
 * ARCANA RTX — Photorealistic 3D WebGPU / TSL Engine + kinematic card animation
 * Uses Three.js 0.180 WebGPURenderer (automatic WebGPU with WebGL2 fallback),
 * TSL PostProcessing with MRT (SSR + GTAO + Selective HDR Bloom + AgX ToneMapping),
 * dynamic flickering candles, refractive crystal ball, bevelled gilded tarot cards with
 * TSL vertex curvature, critically damped card movement, and 5 cinematic camera presets.
 */
import * as THREE from 'three/webgpu';
import {reactionToTone,type Reaction} from '../engine/DailyCard.ts';
import {faceOf} from '../engine/CardVoice.ts';
import {sampleTurn,turnFrame,TURN,type TableTurn} from './SquikyTurn.ts';
import {DeckBatch} from './DeckBatch.ts';
import {
  pass,
  mrt,
  output,
  transformedNormalView,
  metalness,
  roughness,
  vec2,
  vec3,
  float,
  uniform,
  positionLocal,
  cos,
  mix,
} from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ssr } from 'three/addons/tsl/display/SSRNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';

import type { DeckId, DeckMetadata, GrandTableauRelations, SpreadDefinition } from '../data/schema.ts';
import type { PreparedCard } from '../engine/divination/CryptoShuffler.ts';
import type { DeckDealLedger } from '../engine/divination/RitualEntropyEngine.ts';
import { globalRitualEntropyPool } from '../engine/divination/RitualEntropyEngine.ts';
import { createMysticSalonEnvironment } from './ProceduralHDRI.ts';
import {CABIN_LOOK,crystalShimmer,wickResponse} from './CabinLighting.ts';
import { buildRhosgobelCabin3D, type RhosgobelCabinHandles } from './RhosgobelCabin3D.ts';
import {buildCardGeometry} from './CardGeometry.ts';
import {CONTACT_Y,cardContactShrink} from './TableContact.ts';
import { cardMetrics, cardSurfaceY, stackLayerY, largeGrid, tablePlan, type TablePlan } from './TableLayout.ts';
import {readingTransition,cardCorners,nineConsultationFrame,dealFrame,tableFrame,synthesisFrame,paintedPortraitFrame,readingFrame,turnReadingFrame,macroComposition} from './ConsultationFraming.ts';
import {JOY_CLAPS,SWEEP_BEAT,SWEEP_TIME,SQUIKY_PERCH} from './SquikyMotion.ts';
import type {FreeArea} from './ConsultationFraming.ts';
import { WhitePigeonOracle } from './WhitePigeonOracle.ts';
import { SquikyDeal,SquikyHome,type DealPose, cardGripLocal, cardRotationForYaw, gripForCard } from './SquikyDeal.ts';
import {gustDelay,CARD_REVEAL_DURATION,sampleCardReveal,type RevealOrigin} from './CardReveal.ts';
import { GraphicsUnavailableError, isUnavailableWebGLBackend } from './GraphicsSupport.ts';
import { loadArtworkCatalog, resolveCabinAssetRoot, type CardArtSource } from './ArtworkAssets.ts';
import {
  buildDeckCardTextures,
  buildProceduralDeckBack,
  loadDiskPBRSetAsync,
  type CardPBRTextureSet,
} from './CardTextureFactory.ts';
import type { MysticAudioEngine } from '../audio/MysticAudioEngine.ts';

import {effectsFor,pixelRatio,FrameBudget,type QualityPreset,type Effects} from './QualityPolicy.ts';
export type {QualityPreset} from './QualityPolicy.ts';
export type CameraPreset = 'seer' | 'table' | 'zenith' | 'macro' | 'studio';

interface CardEntity {
  indexInDeck: number;
  prepared: PreparedCard;
  mesh: THREE.Mesh;
  bendUniform: ReturnType<typeof uniform<number>>;
  state: 'stack' | 'fan' | 'placed' | 'macro';
  slotIndex: number | null;
  revealed: boolean;
  // Target transform & real spring-damper velocity for zero-clipping physical motion
  targetPos: THREE.Vector3;
  targetQuat: THREE.Quaternion;
  targetBend: number;
  vel: THREE.Vector3;
  fanAngle: number;
  shingleRoll: number;
  // Ballistic arc flight when drawn from fan to spread slot
  flying: boolean;
  flightProgress: number;
  flightStartPos: THREE.Vector3;
  // Flip animation state
  flipProgress: number;
  flipping: boolean;
  /** Turned by the gust of her wings. */
  gust?:boolean;
  flipOrigin:RevealOrigin|null;
  frontLoaded: boolean;
}

interface CandleRig {
  light: THREE.PointLight;
  flame: THREE.Mesh;
  baseIntensity: number;
  basePos: THREE.Vector3;
  phase: number;
}

export interface FloatingCardTag {
  slotIndex: number;
  x: number;
  y: number;
  label: string;
  sublabel: string;
  isBlue: boolean;
}

export interface EngineCallbacks {
  onSpreadSettled?: () => void;
  onCardDrawn: (slotIndex: number, prepared: PreparedCard) => void;
  onCardRevealed: (slotIndex: number, prepared: PreparedCard) => void;
  onCardSelected?: (slotIndex: number, prepared: PreparedCard) => void;
  onCardInspected: (slotIndex: number, prepared: PreparedCard) => void;
  onFloatingTagUpdate?: (tag: FloatingCardTag | null) => void;
  onFrame?:(elapsed:number)=>void;
  onGestureFrame?:(phase:import('./PhoneTrace.ts').Gesture|null,pixels:number)=>void;
  onQuality?: (quality:QualityPreset|null,message:string)=>void;
  onFpsUpdate?: (fps: number, backendLabel: string) => void;
  onRenderFailure?: (error:unknown) => void;
}

const CAMERA_PRESETS: Record<Exclude<CameraPreset, 'macro'>, { pos: THREE.Vector3; look: THREE.Vector3; fov: number }> = {
  seer: { pos: new THREE.Vector3(0, 0.50, 0.94), look: new THREE.Vector3(0, 0.14, -0.38), fov: 45 },
  table: { pos: new THREE.Vector3(0, 0.62, 0.66), look: new THREE.Vector3(0, 0.02, -0.05), fov: 44 },
  zenith: { pos: new THREE.Vector3(0, 1.18, 0.08), look: new THREE.Vector3(0, 0.0, 0.01), fov: 42 },
  studio: { pos: new THREE.Vector3(0.42, 0.44, 0.58), look: new THREE.Vector3(0, 0.08, -0.14), fov: 40 },
};

/** Time for the lens to step back and show her before the wings open. */
const GUST_LEAD=.42,SECOND_BEAT_DELAY=.32;
// Peak of assets/sons/aile.mp3 measured 58 ms after the sample starts.
const CLAP_ATTACK=.058;
export class MysticSceneEngine {
  private container: HTMLElement;
  private audio: MysticAudioEngine;
  private callbacks: EngineCallbacks;

  private renderer!: THREE.WebGPURenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private postProcessing: THREE.PostProcessing | null = null;
  private quality: QualityPreset = 'balanced';
  private resources:{dispose():void}[]=[];
  private budget=new FrameBudget();
  private rainBudget=new RainBudget();
  private effects:Effects='direct';
  private qualityPending=true;
  private fallback=false;
  private savedRenderer?:ReturnType<typeof THREE.RendererUtils.saveRendererState>;
  private savedScene?:ReturnType<typeof THREE.RendererUtils.saveSceneState>;
  private backendLabel = 'WebGPU';

  // Shared card assets (multi-deck dynamic backs & gilded edges)
  private metrics = cardMetrics([58,98]);
  private deckBatch?:DeckBatch;
  private readonly nextPosition=new THREE.Vector3();
  private readonly nextRotation=new THREE.Quaternion();
  private readonly nextScale=new THREE.Vector3();
  private cardGeometry!: THREE.BufferGeometry;
  private reversedGeometry?: THREE.BufferGeometry;
  private backTexturesByDeck = new Map<DeckId, CardPBRTextureSet>();
  private backTextures!: CardPBRTextureSet;
  private edgeMaterial!: THREE.MeshPhysicalNodeMaterial;
  private velvetMaterial!: THREE.MeshPhysicalNodeMaterial;
  private frontTextureCache = new Map<string, CardPBRTextureSet>();
  private diskFronts = new Map<string, CardArtSource>();
  private pendingFronts = new Map<string, Promise<CardPBRTextureSet | null>>();
  private diskFrontCache = new Map<string, CardPBRTextureSet>();
  private alive = true;
  private contextLost = false;
  private compactProfile = false;
  private frontGeneration = 0;
  private ritualAnimationRevision = 0;
  private riffleAge:number|null=null;

  // Scene objects & animated elements
  private cards: CardEntity[] = [];
  private candles: CandleRig[] = [];
  private mysticRoom: RhosgobelCabinHandles | null = null;
  private whitePigeon: WhitePigeonOracle | null = null;
  private crystalCore!: THREE.Mesh;
  private crystalRevealTime=-Infinity;
  private smokeSprites: Array<{ sprite: THREE.Sprite; phase: number; speed: number; baseX: number; baseZ: number }> = [];
  private seerHands: { left: THREE.Group; right: THREE.Group; head: THREE.Group } | null = null;
  private slotMarkersGroup = new THREE.Group();
  private cardContactShadows!: THREE.InstancedMesh;
  private readonly shadowTransform = new THREE.Object3D();
  private grandTableauLinesGroup = new THREE.Group();
  private fanSelectionGlow!: THREE.Mesh;
  private hoveredCard: CardEntity | null = null;
  private selectedCard: CardEntity | null = null;
  private inspectedCard: CardEntity | null = null;
  private alignInspection=false;
  private readonly tmpProjVec = new THREE.Vector3();
  private lastTagKey = '';
  private pointerDownPos = new THREE.Vector2(0, 0);
  private pointerLastX = 0;
  private pointerMovedDist = 0;
  private fanFrozenByRitual = false;
  private isTouchScrubbingFan = false;
  private mobileCarouselIdx = 26;
  private mobileCarouselAccum = 0;
  private readonly tableHitPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.008);
  private readonly tmpRayHit = new THREE.Vector3();

  // Active spread & strict without-replacement deal ledger
  private activeSpread: SpreadDefinition | null = null;
  private dealLedger: DeckDealLedger | null = null;
  private nextSlotToFill = 0;
  private guidedShot=false;
  private watchedFlip:CardEntity|null=null;
  private pigeonDeal: {card:CardEntity;plan:SquikyDeal;raised:number;elapsed:number;source:THREE.Vector3;sourceQuat:THREE.Quaternion;landed:boolean}|null=null;
  private spreadCardScale = 1.0;
  private spreadOffsetZ = -0.06;
  /** Shared table of every spread dealt by Squiky; null for the larger ones. */
  private table:TablePlan|null=null;
  private homeWalk?:{plan:SquikyHome;raised:number;time:number};
  private awayFor=0;

  // Camera smooth spring state
  private cameraPreset: CameraPreset = 'table';
  private preMacroPreset: Exclude<CameraPreset,'macro'> = 'seer';
  private readingStageMode: 'intro' | 'draw' | 'reveal' | 'synthesis' = 'intro';
  private camTargetPos = CAMERA_PRESETS.table.pos.clone();
  private camTargetLook = CAMERA_PRESETS.table.look.clone();
  private camCurrentLook = CAMERA_PRESETS.table.look.clone();
  private pointerNdc = new THREE.Vector2(0, 0);
  private raycaster = new THREE.Raycaster();

  // Frame loop & metrics
  private clock = new THREE.Clock();
  private fpsFrames = 0;
  private fpsAccum = 0;
  private animFrameRunning = false;
  private resizeObserver: ResizeObserver | null = null;
  /** « Tout révéler »: one beat of her wings, and the air turns the cards from
   * her outwards. Runs on frame time, so a slow phone keeps wings and paper together. */
  private gust?:{time:number;todo:{card:CardEntity;at:number}[];beats:number};
  private greetingAge=Infinity;
  private candleWind(dt:number):number{
    // Use the animation clock (including its slow-frame cap), not wall time.
    if(this.gust){
      const age=this.gust.time+dt-GUST_LEAD-SWEEP_BEAT;
      return wickResponse(age)+.5*wickResponse(age-SECOND_BEAT_DELAY);
    }
    if(this.greetingAge>1.5)return 0;
    this.greetingAge+=dt;
    let wind=0;
    for(const beat of JOY_CLAPS)wind+=.34*wickResponse(this.greetingAge-beat);
    return wind;
  }
  private advanceGust(dt:number):void {
    const gust=this.gust!,bird=this.whitePigeon!,prev=gust.time,time=gust.time=prev+dt;
    const crosses=(at:number)=>prev<at&&time>=at;
    if(crosses(GUST_LEAD))bird.triggerSweep();
    for(const [at,force] of [[GUST_LEAD+SWEEP_BEAT,1],[GUST_LEAD+SWEEP_BEAT+SECOND_BEAT_DELAY,.5]] as const)
      if(crosses(at-CLAP_ATTACK))this.audio.playWingClap(bird.getBillGrip().toArray(),0,force);
    gust.todo=gust.todo.filter(({card,at})=>{
      if(time<at)return true;
      if(!card.revealed){card.gust=true;this.revealCard(card,false);}
      return false;
    });
  }
  private gustOver():boolean {
    return !!this.gust&&!this.gust.todo.length&&this.gust.time>GUST_LEAD+SWEEP_TIME+.5&&!this.cards.some(c=>c.flipping);
  }
  /** Each performance owns its lifted feet. Starting, skipping or replacing a
   * walk must never turn a resting foot into an audible landing. */
  private footfalls(state:{raised:number},pose:DealPose,audible=true):void {
    const feet=pose.feet;
    if(!feet)return;
    for(let i=0;i<feet.length;i++){
      const foot=feet[i]!,bit=1<<i;
      if(!foot.planted)state.raised|=bit;
      else if(state.raised&bit){
        state.raised&=~bit;
        if(audible&&this.whitePigeon?.root.visible)this.audio.playContact('foot',foot.position.toArray());
      }
    }
  }

  private paper?:ReturnType<typeof paperBird>;
  private flightTime:number|null=null;
  private flightSeen=false;
  private ambientFlight=false;
  public canFlyPaper(){
    return !!(this.welcome&&this.whitePigeon?.root.visible&&this.painted?.nestPoint()&&
      this.cameraPreset==='seer'&&!this.meal&&!this.turnTest&&!this.pigeonDeal&&!this.homeWalk&&
      this.flightTime===null&&!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  }
  public flyPaper(ambient=false){
    if(!this.canFlyPaper())return false;
    if(!this.paper){
      this.paper=paperBird(nestStage());
      this.scene.add(this.paper);
    }
    this.paper.visible=true;
    this.paper.position.copy(paperStart());
    this.paper.rotation.set(0,SQUIKY_PERCH.yaw,0);
    this.paper.scale.setScalar(0);
    this.whitePigeon!.beginDeal();
    this.flightSeen=true;
    this.ambientFlight=ambient;
    this.flightTime=0;
    // Keep the mobile idle frame cap during this ambient sequence.
    return true;
  }
  private stopFlight(){
    if(this.flightTime===null)return;
    this.flightTime=null;
    this.paper!.visible=false;
    const bird=this.whitePigeon!;
    bird.applyDealPose(flight(6).pose);
    bird.resetAttention();
    // A spontaneous flight is part of idle time. Allow at least two seconds
    // to settle after a slow landing, and a fresh cycle after a manual replay.
    const now=performance.now();
    this.quietSince=this.ambientFlight?Math.max(this.quietSince,now-18000):now;
    this.ambientFlight=false;
  }
  private advanceFlight(dt:number){
    const target=this.painted?.nestPoint();
    if(!target){this.stopFlight();return;}
    const bird=this.whitePigeon!,paper=this.paper!,prev=this.flightTime!;
    const t=this.flightTime=prev+dt;
    const f=flight(t);
    bird.applyDealPose(f.pose,0,f);
    if(f.lift){
      // Move the entire rig. The bill meets the shelf in camera space,
      // including after an orientation change on the way there.
      const shelf=new THREE.Vector3(target.x,target.y,.5).unproject(this.camera)
        .sub(this.camera.position).setLength(this.camera.position.distanceTo(f.pose.root)*2.25)
        .add(this.camera.position);
      const root=bird.root;
      root.position.addScaledVector(shelf.sub(bird.getBillGrip()),f.away);
      root.position.y+=f.lift*(1-f.away)*(.14+.009*Math.sin(f.wave));
      root.updateMatrixWorld(true);
    }
    if(f.pose.attached){
      paper.position.copy(bird.getBillGrip());
      paper.rotation.set(.24*Math.sin(t*7),f.pose.yaw,.12*Math.sin(t*10),'YXZ');
    }
    paper.visible=!f.pose.placed;
    paper.scale.setScalar(THREE.MathUtils.smoothstep(t,0,.26));
    if(prev<pickup&&t>=pickup)this.audio.playContact('bill',paper.position.toArray());
    if(prev<delivery&&t>=delivery)this.audio.playContact('bill',bird.getBillGrip().toArray());
    for(const beat of [2.03,2.38,3.8,4.8]){
      if(prev<beat&&t>=beat)this.audio.playWingClap(bird.getBillGrip().toArray(),0,.38);
    }
    if(f.pose.done)this.stopFlight();
  }
  private welcome=false;
  private quietSince=0;
  private meal?:{time:number;finish:()=>void};
  private grains?:THREE.InstancedMesh<THREE.SphereGeometry,THREE.MeshStandardMaterial>;
  public setWelcome(active:boolean){
    if(!active)this.stopFlight();
    this.welcome=active;
    this.quietSince=performance.now();
    if(!active&&this.meal){
      this.meal.finish();
      this.meal=undefined;
      if(this.grains)this.grains.visible=false;
      this.whitePigeon?.resetAttention();
    }
  }
  public offerGrains(finish:()=>void):boolean{
    const bird=this.whitePigeon;
    if(!this.welcome||!bird?.root.visible||this.meal||this.turnTest||this.pigeonDeal||this.homeWalk)return false;
    this.stopFlight();
    if(!this.grains){
      const seeds=new THREE.InstancedMesh(new THREE.SphereGeometry(1,10,7),
        new THREE.MeshStandardMaterial({color:0xe9b45e,roughness:.83}),kernels.length);
      seeds.frustumCulled=false;
      this.scene.add(seeds);
      this.grains=seeds;
    }
    bird.beginDeal();
    this.grains.visible=true;
    this.meal={time:0,finish};
    this.wakeMotion(3400);
    return true;
  }
  private advanceMeal(dt:number):void{
    const meal=this.meal!,seeds=this.grains!,bird=this.whitePigeon!;
    const prev=meal.time,t=meal.time+=dt;
    const pose=peckPose(t);
    bird.applyDealPose(pose);
    seeds.count=0;
    for(let i=0;i<kernels.length;i++){
      const hit=kernels[i]!.hit;
      if(prev<hit&&t>=hit)this.audio.playContact('bill',seedPosition(i,hit).toArray());
      if(t>=hit)continue;
      const matrix=new THREE.Matrix4().makeRotationY(.5+1.6*i);
      matrix.scale(new THREE.Vector3(.0033,.0024,.0055));
      matrix.setPosition(seedPosition(i,t));
      seeds.setMatrixAt(seeds.count++,matrix);
    }
    seeds.instanceMatrix.needsUpdate=true;
    if(pose.done){
      seeds.visible=false;
      this.meal=undefined;
      this.quietSince=performance.now();
      meal.finish();
    }
  }

  private tableTurn?:{card:CardEntity;plan:TableTurn;time:number;reaction:Reaction;raised:number};
  private advanceTableTurn(dt:number){
    const turn=this.tableTurn!,bird=this.whitePigeon!,card=turn.card;
    const prev=turn.time;
    // Longer walks towards the front rows keep the same natural pace.
    const far=Math.hypot(turn.plan.position.x-.08-turn.plan.start.root.x,
      turn.plan.position.z-this.metrics.height/2-.142-turn.plan.start.root.z);
    const pace=prev<.84?Math.min(1,.26/Math.max(.01,far)):1;
    const time=turn.time=Math.min(TURN.end,prev+dt*pace);
    const f=sampleTurn(time,this.metrics,card.slotIndex!,0,turn.reaction,turn.plan);
    bird.applyDealPose(f.pose,f.sideAngle);
    this.footfalls(turn,f.pose,(time>.22&&time<.84)||time>2.89);
    if(card.flipping){
      card.mesh.position.copy(f.center);
      card.mesh.quaternion.copy(f.rotation);
      card.bendUniform.value=0;
      if(prev<TURN.touch&&time>=TURN.touch)this.audio.playContact('bill',bird.getBillGrip().toArray());
      if(prev<TURN.lift&&time>=TURN.lift)this.audio.playCardFlip(f.center.toArray());
      if(time>=TURN.land){
        this.audio.playCardSlide(f.center.toArray());
        this.completeCardReveal(card);
      }
    }
    if(turn.reaction==='delight'&&prev<TURN.coo&&time>=TURN.coo)this.audio.playPigeonCoo(bird.getBillGrip().toArray());
    // Only the painted room needs the final pose through renderFrame.
    if(f.pose.done&&(!this.painted||this.cameraPreset!=='seer'))this.tableTurn=undefined;
  }

  private pullIn?:{start:number;eye:THREE.Vector3;look:THREE.Vector3;fov:number;targetFov:number;layer?:HTMLCanvasElement};
  private cancelPullIn(){
    if(!this.pullIn)return;
    this.pullIn.layer?.remove();
    this.camera.fov=this.pullIn.targetFov;
    this.camera.updateProjectionMatrix();
    this.pullIn=undefined;
    this.camera.position.copy(this.camTargetPos);
    this.camCurrentLook.copy(this.camTargetLook);
    this.camera.lookAt(this.camCurrentLook);
  }

  private finishTableTurn(){
    this.tableTurn=undefined;this.gust=undefined;
    if(!this.painted||this.cameraPreset!=='seer')return;
    if(this.readingStageMode!=='reveal'||matchMedia('(prefers-reduced-motion: reduce)').matches){
      this.applyCameraPresetGeometry();
      return;
    }
    const eye=this.camera.position.clone(),look=this.camCurrentLook.clone(),fov=this.camera.fov;
    // Copy once in the render callback, before the drawing buffer is cleared.
    // Cap the temporary layer at 0.6 MP even on high-DPI phones.
    const source=this.renderer.domElement;
    const scale=Math.min(1,Math.sqrt(600000/(source.width*source.height)));
    const layer=document.createElement('canvas');
    layer.width=Math.round(source.width*scale);
    layer.height=Math.round(source.height*scale);
    layer.style.cssText='position:absolute;inset:0;pointer-events:none';
    layer.setAttribute('aria-hidden','true');
    const ctx=layer.getContext('2d');
    if(ctx){
      try{
        ctx.drawImage(source,0,0,layer.width,layer.height);
        this.container.appendChild(layer);
      }catch{ /* The camera can move even if the buffer is unavailable. */ }
    }
    this.applyCameraPresetGeometry();
    this.pullIn={start:performance.now(),eye,look,fov,targetFov:this.camera.fov,layer};
    this.wakeMotion(450);
  }
  private turnTest?:{reaction:Reaction;card:CardEntity;time:number;variant:number;idle:number;raised:number;running:boolean;finish:()=>void};
  public prepareTurnTest(finish:()=>void,id='belline_05',reaction:Reaction='delight'){
    const card=this.cards.find(c=>c.prepared.card.id===id);
    if(!card||!this.whitePigeon)throw new Error('Scène inaccessible');
    this.ensureCardFrontLoaded(card);
    this.turnTest={reaction,card,time:0,variant:0,idle:0,raised:0,running:false,finish};
    this.slotMarkersGroup.visible=false;
    this.container.style.pointerEvents='none';
    this.frameTurn();
    this.camera.position.copy(this.camTargetPos);
    this.camCurrentLook.copy(this.camTargetLook);
    return ()=>{
      if(!this.turnTest||this.turnTest.running)return;
      this.audio.playHoverRustle();
      if(this.turnTest.time>=TURN.end)this.turnTest.variant=(this.turnTest.variant+1)%3;
      this.turnTest.time=0;
      this.turnTest.idle=0;
      this.turnTest.raised=0;
      this.turnTest.running=true;
    };
  }
  private painted?:PaintedRoom;
  public setRain(enabled:boolean):boolean{
    this.painted?.setRain(enabled);
    return !!this.painted;
  }
  private readingLight=0;
  private frameTurn(){
    const frame=turnFrame(this.camera.aspect);
    this.camTargetPos.set(...frame.position);
    this.camTargetLook.set(...frame.look);
    this.camera.fov=frame.fov;
    this.camera.updateProjectionMatrix();
    this.alignPainting('room');
  }
  /** The picture has one viewpoint: the camera goes there at once, no drift. */
  private alignPainting(view:PlateView){
    if(!this.painted)return;
    this.camera.position.copy(this.camTargetPos);
    this.camCurrentLook.copy(this.camTargetLook);
    this.camera.lookAt(this.camCurrentLook);
    const front=this.table?Math.max(...cardCorners(this.table.slots,this.metrics).map(p=>p[2])):undefined;
    this.painted.layout(this.camera,view,front);
  }
  private animateTurn(dt:number){
    const test=this.turnTest!,bird=this.whitePigeon!,c=test.card;
    const prev=test.time;
    if(test.running)test.time=Math.min(TURN.end,prev+dt);
    else test.idle+=dt;
    const frame=sampleTurn(test.time,this.metrics,test.variant,test.idle,test.reaction);
    bird.applyDealPose(frame.pose,frame.sideAngle);
    if(test.running)this.footfalls(test,frame.pose,(test.time>.22&&test.time<.9)||test.time>2.89);
    if(prev<TURN.touch&&test.time>=TURN.touch)this.audio.playContact('bill',bird.getBillGrip().toArray());
    c.mesh.quaternion.copy(frame.rotation);
    if(frame.pose.attached)c.mesh.position.copy(bird.getBillGrip()).sub(frame.corner.applyQuaternion(frame.rotation));
    else c.mesh.position.copy(frame.center);
    c.mesh.scale.setScalar(1);
    c.bendUniform.value=0;
    if(prev<TURN.lift&&test.time>=TURN.lift)this.audio.playCardFlip(c.mesh.position.toArray());
    if(prev<TURN.land&&test.time>=TURN.land)this.audio.playCardSlide(c.mesh.position.toArray());
    if(test.reaction==='delight'&&prev<TURN.coo&&test.time>=TURN.coo)this.audio.playPigeonCoo(bird.getBillGrip().toArray());
    if(test.running&&frame.pose.done){test.running=false;test.finish()}
  }


  constructor(container: HTMLElement, audio: MysticAudioEngine, callbacks: EngineCallbacks) {
    this.container = container;
    this.audio = audio;
    this.callbacks = callbacks;
  }

  public async init(forceWebGL=false,painted=false): Promise<void> {
    const w = Math.max(320, this.container.clientWidth);
    const h = Math.max(240, this.container.clientHeight);
    const mobile = matchMedia('(pointer: coarse)').matches || Math.min(w,h) <= 540;
    this.compactProfile = mobile;


    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#1B1710');
    this.scene.fog = new THREE.FogExp2('#1F1A12', 0.055);

    this.camera = new THREE.PerspectiveCamera(45, w / h, 0.02, 24);
    this.applyCameraPresetGeometry();
    this.camera.position.copy(this.camTargetPos);
    this.camera.lookAt(this.camTargetLook);

    // Three.js 0.180 native WebGPURenderer (auto WebGPU with transparent WebGL2 fallback)
    this.renderer = new THREE.WebGPURenderer({
      forceWebGL,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(pixelRatio(this.quality,mobile,w,h,window.devicePixelRatio));
    this.renderer.setSize(w, h);
    this.renderer.toneMapping = THREE.AgXToneMapping;
    this.renderer.toneMappingExposure = CABIN_LOOK.exposure;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // Halve transmission refraction buffer when exposed on the renderer backend for higher FPS
    const rExt = this.renderer as unknown as { transmissionResolutionScale?: number };
    if ('transmissionResolutionScale' in rExt) {
      rExt.transmissionResolutionScale = 0.5;
    }

    try {
      await this.renderer.init();
    } catch (error) {
      // Three's fallback cannot initialize if the browser returns null from
      // getContext('webgl2'). Keep real shader/asset failures distinct.
      if(isUnavailableWebGLBackend(this.renderer.backend))throw new GraphicsUnavailableError(error);
      throw error;
    }
    const isWebGpu = Boolean((this.renderer.backend as { isWebGPUBackend?: boolean })?.isWebGPUBackend);
    this.backendLabel = isWebGpu ? 'WebGPU' : 'WebGL2';
    this.container.dataset.renderBackend=this.backendLabel;
    const originalDeviceLoss=this.renderer.onDeviceLost.bind(this.renderer);
    this.renderer.onDeviceLost=(info)=>{
      originalDeviceLoss(info);
      this.animFrameRunning=false;
      this.contextLost=true;
      this.callbacks.onRenderFailure?.(new Error('Contexte graphique interrompu : '+info.message));
    };

    this.container.appendChild(this.renderer.domElement);

    // Start independent network/IBL work concurrently. The lightweight profile
    // uses compact cabin assets and the same camera and geometry as desktop.
    const environmentTask = createMysticSalonEnvironment(this.renderer, mobile);
    const compactAssets = mobile || document.documentElement.dataset.assets === 'compact';
    this.container.dataset.assetMode=compactAssets?'compact':'full';
    const artworkTask = loadArtworkCatalog(compactAssets);
    const cabinTask:Promise<RhosgobelCabinHandles> = painted
      ? loadRefuge().then(paint=>this.painted=buildPaintedRoom(this.scene,paint))
      : resolveCabinAssetRoot(compactAssets).then(assetRoot=>buildRhosgobelCabin3D(assetRoot,compactAssets));
    const backs=loadDiskPBRSetAsync('/oracle-art/quill','webp','/oracle-art/paper')
      .catch(()=>buildProceduralDeckBack('belline',this.compactProfile));
    const [environment,artwork,cabin,backPbr] = await Promise.all([environmentTask,artworkTask,cabinTask,backs]);
    this.scene.environment = environment;
    this.scene.environmentIntensity = CABIN_LOOK.environmentIntensity;
    this.diskFronts = artwork.cards;

    this.cardGeometry = buildCardGeometry(this.metrics);

    this.backTexturesByDeck.set('belline', backPbr);
    this.backTextures = backPbr;

    this.edgeMaterial = new THREE.MeshPhysicalNodeMaterial({
      color: new THREE.Color('#B5A68C'),
      metalness: 0.0,
      roughness: 0.88,
      clearcoat: 0.0,
      clearcoatRoughness: 0.75,
      iridescence: 0.0,
      iridescenceIOR: 1.4,
    });

    // Build 100% REAL 3D Rhosgobel Sanctuary (zero flat JPEG walls, real Poly Haven 2K PBR & glTF scans, live TSL fire!)
    this.mysticRoom = cabin;
    this.scene.add(this.mysticRoom.root);
    this.velvetMaterial = this.mysticRoom.linenMaterial;
    this.crystalCore = this.mysticRoom.crystalCore;

    // Mount our Animated 3D White Pigeon Oracle perched across the oak table facing the player!
    this.whitePigeon = new WhitePigeonOracle(Math.random,this.compactProfile);
    this.scene.add(this.whitePigeon.root);

    this.buildRhosgobelAmbientRig();
    this.seerHands = null;
    this.scene.add(this.slotMarkersGroup);
    // Single instanced, feathered contact shadow pass. It grounds each card
    // even on mobile where post-process ambient occlusion is turned off.
    const contactCanvas = document.createElement('canvas');
    contactCanvas.width=128;contactCanvas.height=192;
    const cc=contactCanvas.getContext('2d')!;
    cc.fillStyle='rgba(21,16,10,.53)';
    cc.filter='blur(8px)';
    cc.beginPath();cc.roundRect(15,17,98,158,9);cc.fill();
    const contactTexture=new THREE.CanvasTexture(contactCanvas);
    const contactGeometry=new THREE.PlaneGeometry(1,1);
    contactGeometry.rotateX(-Math.PI/2);
    this.cardContactShadows=new THREE.InstancedMesh(contactGeometry,
      new THREE.MeshBasicNodeMaterial({map:contactTexture,transparent:true,depthWrite:false,toneMapped:false}),128);
    this.cardContactShadows.name='Cards.linenContact';
    this.cardContactShadows.renderOrder=-2;
    this.cardContactShadows.count=0;
    this.cardContactShadows.frustumCulled=false;
    this.cardContactShadows.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(this.cardContactShadows);
    this.scene.add(this.grandTableauLinesGroup);

    // Soft golden velvet selection halo beneath the actively parted fan card
    const glowCanvas = document.createElement('canvas');
    glowCanvas.width = 128;
    glowCanvas.height = 128;
    const gCtx = glowCanvas.getContext('2d')!;
    const gGrad = gCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
    gGrad.addColorStop(0, 'rgba(244, 206, 102, 0.55)');
    gGrad.addColorStop(0.55, 'rgba(224, 174, 72, 0.22)');
    gGrad.addColorStop(1, 'rgba(224, 174, 72, 0.0)');
    gCtx.fillStyle = gGrad;
    gCtx.fillRect(0, 0, 128, 128);
    const glowTex = new THREE.CanvasTexture(glowCanvas);
    glowTex.colorSpace = THREE.SRGBColorSpace;
    this.fanSelectionGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(1,1),
      new THREE.MeshBasicNodeMaterial({
        map: glowTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.fanSelectionGlow.rotation.x = -Math.PI / 2;
    this.fanSelectionGlow.position.set(0, 0.0018, 0.28);
    this.scene.add(this.fanSelectionGlow);

    // Configure TSL PostProcessing (SSR + GTAO + Selective HDR Bloom)
    this.setQuality(this.quality);
    if (this.contextLost) throw new GraphicsUnavailableError();
    this.bindInputEvents();
    this.animFrameRunning = true;
    this.renderer.setAnimationLoop(() => this.tick());
  }

  private createCardSideMaterial(
    texSet: CardPBRTextureSet,
    iridescenceAmount: number,
    bendUniform?: ReturnType<typeof uniform<number>>,
  ): THREE.MeshPhysicalNodeMaterial {
    const mat = new THREE.MeshPhysicalNodeMaterial({
      map: texSet.albedo,
      normalMap: texSet.normal,
      normalScale: new THREE.Vector2(1.15, 1.15),
      aoMap: texSet.orm,
      roughnessMap: texSet.orm,
      metalnessMap: texSet.orm,
      roughness: 1.0, // Driven by green channel of ORM
      metalness: 1.0, // Driven by blue channel of ORM
      envMapIntensity: 0.48, // Prevents overhead forest HDRI from washing out matte vellum card faces!
      clearcoat: 0.05,
      clearcoatRoughness: 0.56,
      iridescence: iridescenceAmount,
      iridescenceIOR: 1.38,
      iridescenceThicknessRange: [180, 460],
    });

    if(bendUniform)this.applyCardBend(mat,bendUniform);
    return mat;
  }
  /** All three surfaces of the same thin card share the same flex uniform.
   * Otherwise the faces bow away from the straight paper edge. */
  private applyCardBend(mat:THREE.MeshPhysicalNodeMaterial,bendUniform:ReturnType<typeof uniform<number>>):void {
    const normZ=positionLocal.z.div(float(this.metrics.height*.5));
    const arch=cos(normZ.mul(float(Math.PI*.5))).mul(bendUniform);
    mat.positionNode=positionLocal.add(vec3(float(0),arch,float(0)));
  }

  private releaseEffects(){
    this.postProcessing=null;
    for(const resource of this.resources.reverse()){
      try{resource.dispose()}catch(e){console.warn('Nettoyage des effets',e)}
    }
    this.resources=[];
  }
  private resizeQuality(){
    const ratio=pixelRatio(this.quality,this.compactProfile,Math.max(320,this.container.clientWidth),
      Math.max(240,this.container.clientHeight),window.devicePixelRatio,this.budget.scale);
    if(this.renderer.getPixelRatio()!==ratio)this.renderer.setPixelRatio(ratio);
    this.qualityPending=true;
  }
  private publishQuality(){
    if(!this.qualityPending)return;
    const {width,height}=this.renderer.domElement;
    const effect=this.effects==='cinema'?'Reflets écran, occlusion et halo':this.effects==='bloom'?'Halo lumineux':'3D directe';
    const textures=this.container.dataset.assetMode==='compact'?'textures compactes':'textures HD';
    this.container.dataset.quality=this.quality;
    this.container.dataset.effects=this.effects;
    this.callbacks.onQuality?.(this.quality,(this.fallback?'Effets indisponibles. Profil Éco activé. ':'')+
      effect+' · '+width+' × '+height+' · '+textures);
    this.qualityPending=false;
  }
  public setQuality(preset: QualityPreset): void {
    this.releaseEffects();
    this.quality=preset;
    this.rainBudget=new RainBudget();
    this.painted?.setStillRain(preset==='performance');
    this.fallback=false;
    this.budget=new FrameBudget(this.compactProfile&&preset==='balanced'?.85:1);
    this.effects=effectsFor(preset,this.compactProfile,this.backendLabel==='WebGPU');
    this.callbacks.onQuality?.(null,'Application de la qualité…');
    this.resizeQuality();
    if(this.effects==='direct')return;
    try {
      const pp = new THREE.PostProcessing(this.renderer);
      const scenePass = pass(this.scene, this.camera,{samples:this.painted&&this.effects!=='cinema'?4:0});
      this.resources.push(pp,scenePass);
      if (this.effects==='cinema') {
        // Full MRT single-pass pipeline: SSR + GTAO + HDR Bloom
        scenePass.setMRT(
          mrt({
            output,
            normal: transformedNormalView,
            metalrough: vec2(metalness, roughness),
          }),
        );

        const colorNode = scenePass.getTextureNode('output');
        const depthNode = scenePass.getTextureNode('depth');
        const normalNode = scenePass.getTextureNode('normal');
        const metalRoughNode = scenePass.getTextureNode('metalrough');

        const ssrPass = ssr(
          colorNode,
          depthNode,
          normalNode,
          metalRoughNode.x,
          metalRoughNode.y,
          this.camera,
        );
        this.resources.push(ssrPass);
        ssrPass.resolutionScale = 0.5;
        ssrPass.maxDistance.value = 1.6;
        ssrPass.opacity.value = 0.52;

        const gtaoPass = ao(depthNode, normalNode, this.camera);
        this.resources.push(gtaoPass);
        gtaoPass.resolutionScale = 0.5;
        gtaoPass.radius.value = 0.14;
        gtaoPass.scale.value = 1.1;

        const aoApplied = colorNode.mul(mix(float(1.0), gtaoPass.getTextureNode().r, float(0.55)));
        const withSSR = mix(aoApplied, ssrPass, ssrPass.a.mul(float(0.65)));
        const bloomPass = bloom(colorNode, 0.24, 0.36, 1.85);

        this.resources.push(bloomPass);
        pp.outputNode = withSSR.add(bloomPass);
      } else {
        // Balanced 60 FPS Full HD: crisp single-pass beauty + Selective HDR Bloom (flames & gold glints only)
        const colorNode = scenePass.getTextureNode('output');
        const bloomPass = bloom(colorNode, 0.22, 0.35, 1.85);
        this.resources.push(bloomPass);
        pp.outputNode = colorNode.add(bloomPass);
      }

      this.postProcessing = pp;
    } catch (err) {
      this.useDirectAfterError(err);
    }
  }

  private useDirectAfterError(err:unknown){
    console.warn('Effets indisponibles, maintien de la scène en 3D',err);
    this.setQuality('performance');
    this.fallback=true;
  }

  private renderFrame(){
    const r=this.renderer,fx=this.postProcessing;
    if(fx){
      const utils=THREE.RendererUtils;
      this.savedRenderer=utils.saveRendererState(r,this.savedRenderer);
      this.savedScene=utils.saveSceneState(this.scene,this.savedScene);
      const xr=r.xr.enabled;
      try{fx.render();return}
      catch(e){
        if(this.contextLost)throw e;
        utils.restoreRendererState(r,this.savedRenderer);
        utils.restoreSceneState(this.scene,this.savedScene);
        r.xr.enabled=xr;
        this.useDirectAfterError(e);
      }
    }
    r.render(this.scene,this.camera);
  }

  /**
   * Adds gentle warm forest-sky hemisphere bounce & soft herbal incense wisps rising from the
   * scanned Poly Haven carved wooden plate on the left rim (all heavy 3D architecture, fire,
   * candles, lantern, glass & oak table live in RhosgobelCabin3D.ts!).
   */
  private buildRhosgobelAmbientRig(): void {
    // Low-energy bounce only. The physical window and hearth supply the
    // directional modelling; no extra unmotivated studio key.
    const hemi = new THREE.HemisphereLight(CABIN_LOOK.sky,CABIN_LOOK.ground,CABIN_LOOK.hemisphere);
    const warmFill = new THREE.DirectionalLight(CABIN_LOOK.bounce.color,CABIN_LOOK.bounce.intensity);
    warmFill.position.set(...CABIN_LOOK.bounce.position);
    this.scene.add(hemi,warmFill);
    if(this.painted)return;

    // Subtle rising herbal sage smoke wisps above the scanned carved wooden plate at (-0.54, 0, 0.07)
    const smokeCanvas = document.createElement('canvas');
    smokeCanvas.width = 128;
    smokeCanvas.height = 128;
    const sCtx = smokeCanvas.getContext('2d')!;
    const sGrad = sCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
    sGrad.addColorStop(0, 'rgba(226, 224, 214, 0.34)');
    sGrad.addColorStop(0.45, 'rgba(196, 194, 186, 0.14)');
    sGrad.addColorStop(1, 'rgba(190, 188, 180, 0.0)');
    sCtx.fillStyle = sGrad;
    sCtx.fillRect(0, 0, 128, 128);
    const smokeTex = new THREE.CanvasTexture(smokeCanvas);
    smokeTex.colorSpace = THREE.SRGBColorSpace;

    for (let s = 0; s < 8; s++) {
      const spMat = new THREE.SpriteMaterial({
        map: smokeTex,
        transparent: true,
        opacity: 0.15,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(spMat);
      sprite.position.set(-0.54, 0.05 + s * 0.036, 0.07);
      sprite.scale.set(0.055, 0.055, 1);
      this.scene.add(sprite);
      this.smokeSprites.push({
        sprite,
        phase: s * 0.78,
        speed: 0.15 + (s % 3) * 0.035,
        baseX: -0.54,
        baseZ: 0.07,
      });
    }
  }

  /**
   * Dynamically switches card back PBR textures, gilded edge alloy color & velvet tablecloth sheen
   * to match the selected official deck (Belline, Tarot de Marseille, Petit Lenormand...).
   */
  public configureDeckVisuals(meta: DeckMetadata): void {
    this.metrics = cardMetrics(meta.physicalDimensionsMm);
    const id = meta.deckId === 'marseille' || meta.deckId === 'lenormand' ? meta.deckId : 'belline';
    let deckBack = this.backTexturesByDeck.get(id);
    if (!deckBack) {
      deckBack = buildProceduralDeckBack(id,this.compactProfile);
      this.backTexturesByDeck.set(id, deckBack);
    }
    if (this.backTextures !== deckBack) {
      this.backTextures = deckBack;
    }
    this.edgeMaterial.color.set(meta.deckId==='marseille'?'#B7A183':'#B5A68C');

    if (this.velvetMaterial) {
      if (meta.deckId === 'marseille') {
        this.velvetMaterial.sheenColor.set('#2D546E'); // Deep woodland twilight-indigo sheen for Marseille
      } else if (meta.deckId === 'lenormand') {
        this.velvetMaterial.sheenColor.set('#4D7A3C'); // Warm herbalist olive-emerald sheen for Lenormand
      } else {
        this.velvetMaterial.sheenColor.set('#386E42'); // Lush enchanted forest-moss sheen for Belline
      }
    }
  }

  /**
   * Draws luminous 3D golden arcs (Mirrors) & sapphire arcs (Chess Knight's Moves) above the
   * 36-card Petit Lenormand Grand Tableau so spatial relationships pop visually!
   */
  public showGrandTableauRelations3D(relations?: GrandTableauRelations): void {
    while (this.grandTableauLinesGroup.children.length > 0) {
      this.grandTableauLinesGroup.remove(this.grandTableauLinesGroup.children[0]);
    }
    if (!relations || !this.activeSpread || this.activeSpread.id !== 'grand_tableau') return;

    const getPos = (slotIdx: number): THREE.Vector3 | null => {
      const s = this.activeSpread?.slots[slotIdx];
      return s ? this.getSlotWorldTransform(s.index).pos.setY(.012) : null;
    };

    const origin = getPos(relations.significatorSlot);
    if (!origin) return;

    const addArc = (targetSlot: number, hexColor: string, archHeight: number) => {
      const dest = getPos(targetSlot);
      if (!dest) return;
      const mid = origin.clone().lerp(dest, 0.5);
      mid.y += archHeight;
      const curve = new THREE.QuadraticBezierCurve3(origin, mid, dest);
      const pts = curve.getPoints(24);
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({
        color: new THREE.Color(hexColor),
        transparent: true,
        opacity: 0.82,
      });
      this.grandTableauLinesGroup.add(new THREE.Line(geo, mat));
    };

    // Mirrors in warm antique gold
    for (const mSlot of [relations.mirrorHorizontalSlot, relations.mirrorVerticalSlot, relations.mirrorDiagonalSlot]) {
      if (mSlot !== null) addArc(mSlot, '#F0CA60', 0.055);
    }
    // Knight's moves in celestial sapphire-cyan
    for (const kSlot of relations.knightsMoveSlots) {
      addArc(kSlot, '#64B2FF', 0.036);
    }
  }

  /**
   * Populates the 3D table from a strict without-replacement DeckDealLedger.
   * Every physical 3D card corresponds 1-to-1 to a unique card in the deal ledger.
   */
  public loadPreparedDeck(ledger: DeckDealLedger, spread: SpreadDefinition): void {
    this.showGrandTableauRelations3D(undefined);
    this.ritualAnimationRevision++;
    this.guidedShot=false;
    this.pigeonDeal=null;
    this.greetingAge=Infinity;
    this.tableTurn=undefined;this.gust=undefined;
    this.watchedFlip=null;
    this.dealLedger = ledger;
    const preparedDeck = ledger.getRemainingSnapshot();
    this.riffleAge=null;
    // A repeat shuffle replaces card identities, including reversed flags.
    // Reuse only a complete, untouched shoe from the same deck and spread.
    const incomingIds=new Set(preparedDeck.map(p=>p.card.id));
    const reuse=this.activeSpread?.id===spread.id && this.nextSlotToFill===0 &&
      preparedDeck.length===this.cards.length && preparedDeck.length>0 &&
      this.cards.every(c=>incomingIds.has(c.prepared.card.id) &&
        (c.state==='stack'||c.state==='fan')&&!c.frontLoaded&&!c.flying&&!c.flipping);
    if(reuse){
      this.hoveredCard=null;
      this.fanFrozenByRitual=false;
      this.cards.forEach((card,i)=>{card.prepared=preparedDeck[i];});
      this.arrangeFan();
      return;
    }
    // Release the previous reading before creating its replacement.
    for (const c of this.cards) {
      this.scene.remove(c.mesh);
      const mats = c.mesh.material as THREE.Material[];
      for(const mat of new Set(mats))mat.dispose();
    }
    this.deckBatch?.dispose();
    this.cards = [];
    this.cardGeometry.dispose();
    this.reversedGeometry?.dispose();
    this.cardGeometry = buildCardGeometry(this.metrics);
    this.reversedGeometry = buildCardGeometry(this.metrics,true);
    this.releaseFronts();
    if(this.cardContactShadows)this.cardContactShadows.count=0;
    this.hoveredCard = null;
    this.selectedCard = null;
    this.inspectedCard = null;
    this.activeSpread = spread;
    this.crystalRevealTime=-Infinity;
    this.whitePigeon?.resetAttention();
    this.mysticRoom?.setNineLayout(spread.id === 'box_of_nine',this.isPortraitViewport());
    this.nextSlotToFill = 0;

    // Adaptive card scale & table centering (boosts card scale generously on Portrait Smartphones!)
    this.recomputeSpreadScaleAndMarkers(spread);
    this.mobileCarouselIdx = Math.floor(preparedDeck.length / 2);

    this.deckBatch=new DeckBatch(buildCardGeometry(this.metrics,false,1,6),this.edgeMaterial,this.createCardSideMaterial(this.backTextures,.02),preparedDeck.length);
    this.scene.add(this.deckBatch.mesh);
    const faceDownQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI));

    preparedDeck.forEach((prepared, idx) => {
      const bendUniform = uniform(0);
      const backMatWithBend = this.createCardSideMaterial(this.backTextures, .02, bendUniform);
      // Lazy-load front texture on reveal for instant 60 FPS startup (pre-build Carte Bleue)
      const placeholderFront=backMatWithBend;
      const paperEdge=this.edgeMaterial.clone();
      this.applyCardBend(paperEdge,bendUniform);

      const materials = [
        paperEdge,
        paperEdge,
        placeholderFront, // +Y = Front (Recto)
        backMatWithBend,  // -Y = Back (Verso)
        paperEdge,
        paperEdge,
      ];

      const mesh = new THREE.Mesh(this.cardGeometry, materials);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.scale.setScalar(this.spreadCardScale);

      const stackPos = new THREE.Vector3(-0.24, stackLayerY(preparedDeck.length-1-idx,this.metrics.thickness), 0.25);
      mesh.position.copy(stackPos);
      mesh.quaternion.copy(faceDownQuat);
      mesh.userData.cardIndex = idx;

      this.scene.add(mesh);
      this.cards.push({
        indexInDeck: idx,
        prepared,
        mesh,
        bendUniform,
        state: 'stack',
        slotIndex: null,
        revealed: false,
        targetPos: stackPos.clone(),
        targetQuat: faceDownQuat.clone(),
        targetBend: 0,
        vel: new THREE.Vector3(),
        fanAngle: 0,
        shingleRoll: 0,
        flying: false,
        flightProgress: 0,
        flightStartPos: stackPos.clone(),
        flipProgress: 0,
        flipping: false,
        flipOrigin:null,
        frontLoaded: false,
      });
    });

    // Immediately spread the deck into a collision-free shingled velvet ribbon
    this.fanFrozenByRitual = false;
    this.arrangeFan();
  }

  private isPortraitViewport(): boolean {
    return (this.camera?.aspect ?? 1.6) < 1;
  }

  /**
   * Computes exact world 3D slot position with dedicated Portrait Smartphone scaling & spacing
   * so cards on mobile are 2.4x larger, readable at a glance, and never clipped horizontally!
   */
  private getSlotWorldTransform(slotIdx: number): { pos: THREE.Vector3; rotY: number } {
    const spread = this.activeSpread;
    const isPortrait = this.isPortraitViewport();
    if (!spread || spread.slots.length === 0) {
      const cols = isPortrait ? 3 : 6;
      const col = slotIdx % cols;
      const row = Math.floor(slotIdx / cols);
      const dx = isPortrait ? 0.105 : 0.11;
      const dz = isPortrait ? 0.145 : 0.145;
      return {
        pos: new THREE.Vector3((col - (cols - 1) * 0.5) * dx, 0.004, (row - 0.6) * dz - 0.02),
        rotY: 0,
      };
    }

    const slot = spread.slots[slotIdx];
    let x = slot.position3D[0];
    let z = slot.position3D[2] + this.spreadOffsetZ;

    const tf=this.table?.slots[slotIdx];
    if (tf) {
      return {pos:new THREE.Vector3(tf.x,tf.y,tf.z),rotY:tf.yaw};
    }
    const place=largeGrid(spread.id,slotIdx,this.metrics,isPortrait);
    if(place){
      x=place.x;z=place.z;
    } else if (isPortrait) {
      if (spread.cardCount <= 5) {
        // Portrait-native tight X / generous Z separation -> BIG readable cards with crisp spacing on 390x844 phones!
        x *= 0.66;
        z = slot.position3D[2] * 1.05 - 0.01;
      } else if (spread.cardCount <= 10) {
        x *= 0.72;
        z = slot.position3D[2] * 0.92;
      }
    }

    return {
      pos: new THREE.Vector3(x, cardSurfaceY(this.metrics.thickness*this.spreadCardScale), z),
      rotY: slot.rotationYRad,
    };
  }

  private recomputeSpreadScaleAndMarkers(spread: SpreadDefinition): void {
    if(this.pigeonDeal)this.finishPigeonDeal();
    const isPortrait = this.isPortraitViewport();
    this.homeWalk=undefined;
    this.table=tablePlan(spread.id,this.metrics,isPortrait);
    if (this.table) {
      this.spreadCardScale = 1.0;
      this.spreadOffsetZ = 0;
    } else if (largeGrid(spread.id,0,this.metrics,isPortrait)) {
      this.spreadCardScale = 1.0;
      this.spreadOffsetZ = 0;
    } else if (spread.cardCount >= 36) {
      this.spreadCardScale = isPortrait ? 0.56 : 0.62;
      this.spreadOffsetZ = 0.0;
    } else if (spread.cardCount >= 9) {
      this.spreadCardScale = isPortrait ? 0.76 : 0.84;
      this.spreadOffsetZ = 0.0;
    } else if (isPortrait) {
      // Portrait smartphones: large, readable tactile cards with crisp gaps between top/center/bottom!
      this.spreadCardScale = spread.cardCount <= 3 ? 1.18 : 1.04;
      this.spreadOffsetZ = -0.01;
    } else {
      this.spreadCardScale = 1.0;
      this.spreadOffsetZ = -0.02;
    }

    // Keep white pigeon neatly visible on small/medium spreads, step aside for 36-card Grand Tableau
    this.whitePigeon?.setVisible(spread.cardCount < 13 && this.readingStageMode !== 'synthesis');

    this.rebuildSlotMarkers(spread);

    // Reposition any already-placed cards cleanly if viewport switched between Desktop & Mobile!
    for (const c of this.cards) {
      if (c.state === 'placed' && c.slotIndex !== null) {
        const tf = this.getSlotWorldTransform(c.slotIndex);
        c.targetPos.copy(tf.pos);
        const flipZ = c.revealed ? 0 : Math.PI;
        c.targetQuat.setFromEuler(new THREE.Euler(0, tf.rotY, flipZ));
      }
    }
  }

  private rebuildSlotMarkers(spread: SpreadDefinition): void {
    const oldMaterials = new Set<THREE.Material>();
    for(const obj of this.slotMarkersGroup.children){
      if(obj instanceof THREE.Mesh){
        obj.geometry.dispose();
        oldMaterials.add(obj.material as THREE.Material);
      }
    }
    for(const mat of oldMaterials)mat.dispose();
    this.slotMarkersGroup.clear();
    const markerMat = new THREE.MeshBasicNodeMaterial({
      color: new THREE.Color('#E0B84C'),
      transparent: true,
      opacity: 0.34,
    });
    const tight=!this.table&&!!largeGrid(spread.id,0,this.metrics,true);
    const ringInner = tight ? this.metrics.width*.36 : 0.032 * this.spreadCardScale;
    const ringOuter = ringInner + 0.0035 * this.spreadCardScale;
    for (const slot of spread.slots) {
      const tf = this.getSlotWorldTransform(slot.index);
      const outline = new THREE.Mesh(
        new THREE.RingGeometry(ringInner, ringOuter, 32),
        markerMat,
      );
      outline.visible = !this.table && slot.index >= this.nextSlotToFill;
      outline.rotation.x = -Math.PI / 2;
      outline.position.set(tf.pos.x, 0.0022, tf.pos.z);
      this.slotMarkersGroup.add(outline);
    }
  }

  private static readonly AXIS_X = new THREE.Vector3(1, 0, 0);
  private static readonly AXIS_Y = new THREE.Vector3(0, 1, 0);
  private static readonly AXIS_Z = new THREE.Vector3(0, 0, 1);
  private static readonly QUAT_FACE_DOWN = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI));

  /**
   * Composes exact non-penetrating world orientation for a face-down shingled card:
   *  1) Face-down flip around Z (π)
   *  2) Shingle roll around lengthwise Z (-α -> left edge rests cleanly atop card i-1, right edge kisses velvet!)
   *  3) Ergonomic presentation pitch around local X (only when physically clear of neighbors!)
   *  4) Radial fan yaw around world Y (-ang)
   */
  private buildFanCardQuaternion(ang: number, shingleRoll: number, presentationPitch: number): THREE.Quaternion {
    const qYaw = new THREE.Quaternion().setFromAxisAngle(MysticSceneEngine.AXIS_Y, -ang);
    const qPitch = new THREE.Quaternion().setFromAxisAngle(MysticSceneEngine.AXIS_X, presentationPitch);
    const qShingle = new THREE.Quaternion().setFromAxisAngle(MysticSceneEngine.AXIS_Z, -shingleRoll);
    return qYaw.multiply(qPitch).multiply(qShingle).multiply(MysticSceneEngine.QUAT_FACE_DOWN);
  }

  /**
   * Computes mathematically collision-free shingled ribbon targets + live accordion parting
   * around the hovered card. Because `spacing * sin(α) >= 1.45 * this.metrics.thickness` on both wings and
   * hovered card `k` receives a full open pocket (`> this.metrics.width`) plus clearance-gated lift,
   * cards NEVER clip or pass through each other statically, on hover, or on draw!
   */
  public arrangeFan(): void {
    const fanCards = this.cards.filter((c) => c.state === 'stack' || c.state === 'fan');
    const count = fanCards.length;
    if (count === 0) return;

    const table=this.table;
    const aside=this.readingStageMode==='synthesis'||(this.painted&&table&&this.readingStageMode==='reveal');
    if(this.readingStageMode==='intro'&&(this.ritualShown||(this.painted&&this.isPortraitViewport()))){
      // Until the deal, the deck rests where it is shuffled and cut.
      const spot=this.ritualSpot();
      fanCards.forEach((c,i)=>{
        c.state='fan';
        c.targetPos.set(spot.x,stackLayerY(count-1-i,this.metrics.thickness*this.spreadCardScale),spot.z);
        c.targetQuat.setFromEuler(new THREE.Euler(0,0,Math.PI));
        c.targetBend=0;c.shingleRoll=0;
      });
      return;
    }
    if (table || aside || (this.activeSpread?.cardCount ?? 0) >= 9) {
      const stack=aside?{x:-1.5,z:0,yaw:0}:table?.stack??{x:-.44,z:.30,yaw:.22};
      // Ledger index 0 is physically on top; only that card glides on hover
      fanCards.forEach((c, i) => {
        c.state = 'fan';
        const isTopHovered = i === 0 && this.hoveredCard === c;
        const slideOut = isTopHovered ? 0.028 : 0;
        const lift = isTopHovered ? 0.008 : 0;
        c.targetPos.set(
          stack.x + slideOut * 0.25 + (i % 3) * 0.00015,
          stackLayerY(count-1-i,this.metrics.thickness*this.spreadCardScale) + lift,
          stack.z + slideOut,
        );
        c.targetQuat.setFromEuler(new THREE.Euler(isTopHovered ? -0.08 : 0, stack.yaw, Math.PI));
        c.targetBend = 0;
        c.shingleRoll = 0;
      });
      return;
    }

    // MOBILE-FIRST TACTILE 3D THUMB CAROUSEL (replaces 53 tiny 3px slivers on smartphones!)
    if (this.isPortraitViewport()) {
      const totalSlots = this.activeSpread?.slots.length ?? 0;
      const spreadComplete = totalSlots > 0 && this.nextSlotToFill >= totalSlots;

      if (spreadComplete) {
        // Tuck remaining unplaced deck cleanly to far-left off-screen edge so 85%+ of phone screen showcases the LARGE revealed cards!
        fanCards.forEach((c, i) => {
          c.state = 'fan';
          c.targetPos.set(-0.62, stackLayerY(i,this.metrics.thickness), 0.16);
          c.targetQuat.setFromEuler(new THREE.Euler(0, 0.25, Math.PI));
          c.targetBend = 0;
          c.shingleRoll = 0;
        });
        return;
      }

      // Active Draw Phase on Smartphone: 7 LARGE tactile thumb-sized cards centered symmetrically across 390px!
      this.mobileCarouselIdx = THREE.MathUtils.clamp(this.mobileCarouselIdx, 0, count - 1);
      const centerIdx = Math.round(this.mobileCarouselIdx);
      const halfWindow = 3; // 7 large tactile cards spanning symmetrically edge-to-edge!

      fanCards.forEach((c, i) => {
        c.state = 'fan';
        const rel = i - centerIdx;
        if (Math.abs(rel) <= halfWindow) {
          const isCenter = rel === 0;
          const x = -0.022 + rel * 0.044;
          const z = 0.165 + Math.abs(rel) * 0.012 - (isCenter ? 0.022 : 0);
          const y = 0.016 + (halfWindow - Math.abs(rel)) * 0.003 + (isCenter ? 0.018 : 0);
          const yaw = -rel * 0.11;
          const pitch = isCenter ? 0.30 : 0.14;
          c.fanAngle = -yaw;
          c.shingleRoll = 0;
          c.targetPos.set(x, y, z);
          c.targetQuat.copy(this.buildFanCardQuaternion(-yaw, 0, pitch));
          c.targetBend = isCenter ? 0.004 : 0;
        } else {
          // Neatly tucked left/right side stacks far out of the portrait frame (zero interpenetration!)
          const side = rel < 0 ? -1 : 1;
          const stackRank = Math.abs(rel) - halfWindow;
          c.targetPos.set(side * 0.66, stackLayerY(stackRank,this.metrics.thickness), 0.22);
          c.targetQuat.setFromEuler(new THREE.Euler(0, side * -0.35, Math.PI));
          c.targetBend = 0;
          c.shingleRoll = 0;
        }
      });
      return;
    }

    const radius = 0.50;
    const centerZ = 0.785;
    const hoveredIdx =
      this.hoveredCard && this.hoveredCard.state === 'fan' && !this.inspectedCard
        ? fanCards.indexOf(this.hoveredCard)
        : -1;

    const arcSpanIdle = Math.min(Math.PI * 0.46, Math.max(0.001, (count - 1) * 0.042));

    // Resting state: uniform shingled casino ribbon flush on the velvet (zero interpenetration!)
    if (hoveredIdx === -1 || count === 1) {
      const spacingM = count <= 1 ? 0.12 : (arcSpanIdle / (count - 1)) * radius;
      const alpha = count <= 1 ? 0 : Math.min(0.18, Math.atan2(this.metrics.thickness * 1.45, spacingM));
      const baseY = this.metrics.width * 0.5 * Math.sin(alpha) + this.metrics.thickness * 0.65;

      fanCards.forEach((c, i) => {
        const t = count === 1 ? 0.5 : i / (count - 1);
        const ang = (t - 0.5) * arcSpanIdle;
        const x = Math.sin(ang) * radius;
        const z = centerZ - Math.cos(ang) * radius;

        c.state = 'fan';
        c.fanAngle = ang;
        c.shingleRoll = alpha;
        c.targetPos.set(x, baseY, z);
        c.targetQuat.copy(this.buildFanCardQuaternion(ang, alpha, 0));
        c.targetBend = 0;
      });
      return;
    }

    // Active hover: accordion parting opens a true physical pocket (> this.metrics.width) on BOTH sides of card k!
    const arcSpan = Math.min(Math.PI * 0.55, Math.max(arcSpanIdle + 0.16, (count - 1) * 0.045 + 0.18));
    const gapAngle = (this.metrics.width * 1.08) / radius; // > 100% card width clearance on BOTH left and right!
    const minStep = 0.0185; // ~9.25mm minimum shingle spacing on dense wing

    const leftCount = hoveredIdx;
    const rightCount = count - 1 - hoveredIdx;
    const naturalK = (hoveredIdx / (count - 1) - 0.5) * arcSpanIdle;
    const leftMinBound = -arcSpan * 0.5 + (leftCount > 0 ? (leftCount - 1) * minStep + gapAngle : 0);
    const rightMaxBound = arcSpan * 0.5 - (rightCount > 0 ? (rightCount - 1) * minStep + gapAngle : 0);
    const angK = THREE.MathUtils.clamp(naturalK, Math.min(leftMinBound, rightMaxBound), Math.max(leftMinBound, rightMaxBound));

    // Left wing (0 .. hoveredIdx - 1)
    if (leftCount > 0) {
      const leftStart = -arcSpan * 0.5;
      const leftEnd = angK - gapAngle;
      const stepL = leftCount === 1 ? 0 : (leftEnd - leftStart) / (leftCount - 1);
      const spacingL = leftCount === 1 ? 0.12 : Math.max(0.0085, stepL * radius);
      const alphaL = leftCount === 1 ? 0 : Math.min(0.19, Math.atan2(this.metrics.thickness * 1.45, spacingL));
      const baseYL = this.metrics.width * 0.5 * Math.sin(alphaL) + this.metrics.thickness * 0.65;

      for (let i = 0; i < leftCount; i++) {
        const c = fanCards[i];
        const ang = leftCount === 1 ? leftEnd : leftStart + i * stepL;
        c.state = 'fan';
        c.fanAngle = ang;
        c.shingleRoll = alphaL;
        c.targetPos.set(Math.sin(ang) * radius, baseYL, centerZ - Math.cos(ang) * radius);
        c.targetQuat.copy(this.buildFanCardQuaternion(ang, alphaL, 0));
        c.targetBend = 0;
      }
    }

    // Right wing (hoveredIdx + 1 .. count - 1)
    if (rightCount > 0) {
      const rightStart = angK + gapAngle;
      const rightEnd = arcSpan * 0.5;
      const stepR = rightCount === 1 ? 0 : (rightEnd - rightStart) / (rightCount - 1);
      const spacingR = rightCount === 1 ? 0.12 : Math.max(0.0085, stepR * radius);
      const alphaR = rightCount === 1 ? 0 : Math.min(0.19, Math.atan2(this.metrics.thickness * 1.45, spacingR));
      const baseYR = this.metrics.width * 0.5 * Math.sin(alphaR) + this.metrics.thickness * 0.65;

      for (let j = 0; j < rightCount; j++) {
        const c = fanCards[hoveredIdx + 1 + j];
        const ang = rightCount === 1 ? rightStart : rightStart + j * stepR;
        c.state = 'fan';
        c.fanAngle = ang;
        c.shingleRoll = alphaR;
        c.targetPos.set(Math.sin(ang) * radius, baseYR, centerZ - Math.cos(ang) * radius);
        c.targetQuat.copy(this.buildFanCardQuaternion(ang, alphaR, 0));
        c.targetBend = 0;
      }
    }

    // Hovered card k: compute LIVE physical clearance from actual current 3D neighbor positions!
    // Card k glides radially forward along the velvet first, then lifts & tilts ONLY once physically clear!
    const hc = fanCards[hoveredIdx];
    let minLiveDist = Infinity;
    if (hoveredIdx > 0) {
      const p = fanCards[hoveredIdx - 1].mesh.position;
      minLiveDist = Math.min(minLiveDist, Math.hypot(hc.mesh.position.x - p.x, hc.mesh.position.z - p.z));
    }
    if (hoveredIdx < count - 1) {
      const n = fanCards[hoveredIdx + 1].mesh.position;
      minLiveDist = Math.min(minLiveDist, Math.hypot(hc.mesh.position.x - n.x, hc.mesh.position.z - n.z));
    }
    const clearance = THREE.MathUtils.clamp((minLiveDist - this.metrics.width * 0.80) / (this.metrics.width * 0.24), 0, 1);

    const pullIn = 0.038; // Slide cleanly INWARD onto the open velvet (fully above bottom HUD & 100% clear of neighbors!)
    const hx = Math.sin(angK) * (radius + pullIn);
    const hz = centerZ - Math.cos(angK) * (radius + pullIn);
    const restAlpha = hc.shingleRoll;
    const activeAlpha = restAlpha * (1 - clearance);
    const hy = this.metrics.width * 0.5 * Math.sin(activeAlpha) + this.metrics.thickness * 0.7 + 0.016 * clearance;
    const pitch = 0.14 * clearance; // Gentle tilt up toward the camera so gilded back gleams in candlelight!

    hc.state = 'fan';
    hc.fanAngle = angK;
    hc.targetPos.set(hx, hy, hz);
    hc.targetQuat.copy(this.buildFanCardQuaternion(angK, activeAlpha, pitch));
    hc.targetBend = 0.004 * clearance;
  }

  /** One place for shuffling and cutting: mid-table, clear of the dock. */
  private ritualShown=false;
  private ritualSpot():{x:number;z:number} {
    const portrait=this.isPortraitViewport();
    if(!this.painted)return {x:0,z:portrait?.085:.045};
    const eye=this.camera.position;
    const ray=new THREE.Vector3(portrait?0:this.compactProfile?-.24:-.04,portrait?-.10:-.30,.5).unproject(this.camera).sub(eye);
    if(ray.y>-.01)return {x:-.045,z:0};
    ray.multiplyScalar(-eye.y/ray.y).add(eye);
    // Squiky stands at the back: the cards never reach her feet.
    return {x:ray.x,z:Math.max(-.19+this.metrics.height/2,ray.z)};
  }

  /**
   * Animated 3D riffle shuffle cascade with strict non-intersecting vertical spacing & cardstock arch.
   */
  public playShuffleAnimation(): void {
    this.ritualShown=true;
    this.ritualAnimationRevision++;
    this.hoveredCard=null;
    this.audio.playRiffleShuffle();
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){
      this.fanFrozenByRitual=false;
      this.riffleAge=null;
      this.arrangeFan();
      return;
    }
    this.fanFrozenByRitual=true;
    this.riffleAge=0;
  }

  private advanceRiffle(dt:number):void {
    if(this.riffleAge===null)return;
    const age=this.riffleAge+=dt;
    if(age>=1.02){
      this.riffleAge=null;
      this.fanFrozenByRitual=false;
      return;
    }
    const count=this.cards.length;
    const portrait=this.isPortraitViewport();
    const halfGap=portrait?.062:.087;
    const spot=this.ritualSpot();
    for(let i=0;i<count;i++){
      const c=this.cards[i];
      if(c.state!=='stack'&&c.state!=='fan')continue;
      // The ledger's first card belongs on top. Release bottom pairs first.
      const depth=count-1-i, side=i%2===0?-1:1;
      const progress=THREE.MathUtils.smoothstep(age,.26+.36*depth/count,.43+.36*depth/count);
      const offset=side*halfGap*(1-progress);
      const layer=THREE.MathUtils.lerp(Math.floor(depth/2),depth,progress);
      const flex=.009*(1-progress)*THREE.MathUtils.smoothstep(age,0,.24);
      c.targetPos.set(spot.x+offset,stackLayerY(layer,this.metrics.thickness*this.spreadCardScale)+
        .012*Math.sin(Math.PI*progress),spot.z);
      c.targetQuat.setFromEuler(new THREE.Euler(0,side*.11*(1-progress),Math.PI));
      // Face-down local Y points at the cloth. Negative flex lifts the arch.
      c.targetBend=-flex;
    }
  }

  /**
   * Animated physical deck cut into two strictly non-intersecting halves and restack.
   */
  public playCutAnimation(): void {
    this.riffleAge=null;
    this.ritualShown=true;
    const revision = ++this.ritualAnimationRevision;
    this.audio.playCardSlide([0, 0.02, 0.22]);
    this.hoveredCard = null;
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){
      this.fanFrozenByRitual=false;
      this.arrangeFan();
      return;
    }
    this.fanFrozenByRitual = true;
    // First card on top. The packet which ends on top is set aside, the other
    // comes back to the middle, then the first one is laid over it.
    const unplaced = this.cards.filter((c) => c.state !== 'placed' && c.state !== 'macro');
    const mid = Math.max(1, Math.floor(unplaced.length / 2));
    const low = unplaced.length-mid;
    const pose=(over:number,under:number,lift:number)=>{
      const spot=this.ritualSpot();
      unplaced.forEach((c, i) => {
        const top=i<mid,layer=top?mid-1-i+(lift?low:0):unplaced.length-1-i;
        c.targetPos.set(spot.x+(top?over:under),stackLayerY(layer,this.metrics.thickness*this.spreadCardScale)+(top?lift:0),spot.z);
        c.targetQuat.setFromEuler(new THREE.Euler(0, 0, Math.PI));
        c.targetBend = 0;
      });
    };
    const later=(ms:number,act:()=>void)=>setTimeout(()=>{
      if(this.alive&&revision===this.ritualAnimationRevision)act();
    },ms);
    const gap=this.metrics.width*.5+.014;
    pose(-gap,gap,0);
    later(560,()=>pose(-gap,0,.045));
    later(840,()=>pose(0,0,.045));
    later(1130,()=>{
      this.audio.playCardSlide([0, 0.02, 0.22]);
      this.fanFrozenByRitual = false;
      this.arrangeFan();
    });
  }

  /**
   * Re-synchronizes the exact physical order of remaining unplaced 3D cards after a real
   * ritual cut (`ledger.cutRemainingShoe()`), preserving 1-to-1 correspondence between 3D fan and ledger!
   */
  public syncRemainingOrderFromLedger(): void {
    if (!this.dealLedger) return;
    const orderedIds = this.dealLedger.getRemainingSnapshot().map((p) => p.card.id);
    const rankById = new Map<string, number>();
    orderedIds.forEach((id, rank) => rankById.set(id, rank));

    const placed = this.cards.filter((c) => c.state === 'placed' || c.state === 'macro');
    const unplaced = this.cards
      .filter((c) => c.state === 'stack' || c.state === 'fan')
      .sort((a, b) => (rankById.get(a.prepared.card.id) ?? 0) - (rankById.get(b.prepared.card.id) ?? 0));

    this.cards = [...unplaced, ...placed];
    this.cards.forEach((c, idx) => {
      c.indexInDeck = idx;
      c.mesh.userData.cardIndex = idx;
    });
  }

  /**
   * Draws a specific card (or the next top shoe card) STRICTLY through DeckDealLedger
   * so drawing the same card twice or exceeding the remaining shoe is mathematically impossible.
   */
  public isPigeonDelivering():boolean {return this.pigeonDeal!==null;}
  public drawCardWithSquiky():boolean {
    if(!this.table||!this.whitePigeon ||
      (typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches))
      return this.drawCardIntoNextSlot();
    if(this.pigeonDeal||this.fanFrozenByRitual||this.cards.some(c=>c.flying))return false;
    const top=this.dealLedger?.getRemainingSnapshot()[0];
    const candidate=this.cards.find(c=>c.prepared.card.id===top?.card.id&&(c.state==='fan'||c.state==='stack'));
    if(!candidate)return false;
    this.hoveredCard=null;
    this.arrangeFan();
    // Wait until the physical top is at rest, including after a shuffle or hover.
    if(candidate.mesh.position.distanceTo(candidate.targetPos)>.002||
      candidate.mesh.quaternion.angleTo(candidate.targetQuat)>.035)return false;
    candidate.mesh.position.copy(candidate.targetPos);
    candidate.mesh.quaternion.copy(candidate.targetQuat);
    return this.drawCardIntoNextSlot(undefined,true);
  }
  public finishPigeonDeal():void {
    const deal=this.pigeonDeal;
    if(!deal)return;
    const c=deal.card;
    c.mesh.position.copy(c.targetPos);c.mesh.quaternion.copy(c.targetQuat);
    c.bendUniform.value=0;c.flying=false;
    this.pigeonDeal=null;
    this.whitePigeon?.resetAttention();
    this.announceSettled();
  }
  private announceSettled():void {
    if(this.table&&this.nextSlotToFill===this.table.slots.length&&!this.cards.some(card=>card.flying))
      this.callbacks.onSpreadSettled?.();
  }
  public drawCardIntoNextSlot(cardEntity?: CardEntity,guided=false): boolean {
    if(this.pigeonDeal)return false;
    if((this.riffleAge!==null||this.fanFrozenByRitual) && this.readingStageMode==='draw'){
      // Also calls off the pending steps of a cut: they would move this card back.
      this.ritualAnimationRevision++;
      this.riffleAge=null;
      this.fanFrozenByRitual=false;
      this.arrangeFan();
    }
    if (!this.alive || this.readingStageMode !== 'draw' || !this.activeSpread || !this.dealLedger) return false;
    const totalSlots = this.activeSpread.slots.length;
    if (totalSlots > 0 && this.nextSlotToFill >= totalSlots) return false;
    if (this.dealLedger.getRemainingCount() === 0) return false;

    const requestedId = cardEntity && cardEntity.state === 'fan' ? cardEntity.prepared.card.id : undefined;
    if (requestedId && !this.dealLedger.isCardStillAvailable(requestedId)) {
      return false;
    }

    const slotIdx = this.nextSlotToFill;
    // Confirm an actual available mesh before mutating the exclusive ledger.
    const expectedId=requestedId??this.dealLedger.getRemainingSnapshot()[0]?.card.id;
    const physical=this.cards.find(c=>(c.state==='fan'||c.state==='stack')&&c.prepared.card.id===expectedId);
    if(!physical)return false;
    const source=physical.mesh.position.clone(),sourceQuat=physical.mesh.quaternion.clone();
    // Commit deal atomically in the strict without-replacement ledger FIRST!
    const dealtPrepared = this.dealLedger.dealCard(slotIdx, requestedId);

    const candidate = this.cards.find(
      (c) => (c.state === 'fan' || c.state === 'stack') && c.prepared.card.id === dealtPrepared.card.id,
    );
    if (!candidate) return false;

    const marker = this.slotMarkersGroup.children[slotIdx];
    if (marker) marker.visible=false;
    this.nextSlotToFill += 1;

    const tf = this.getSlotWorldTransform(slotIdx);
    const destPos = tf.pos;
    const rotY = tf.rotY;

    candidate.state = 'placed';
    candidate.slotIndex = slotIdx;
    candidate.flying = true;
    candidate.flightProgress = 0;
    candidate.flightStartPos.copy(candidate.mesh.position);
    candidate.vel.set(0, 0, 0);
    candidate.targetPos.copy(destPos);
    candidate.targetQuat.setFromEuler(new THREE.Euler(0, rotY, Math.PI));
    candidate.targetBend = 0;

    if (this.hoveredCard === candidate) {
      this.hoveredCard = null;
    }

    if(guided&&this.whitePigeon&&this.table){
      // Hold the wider shot between successive cards, including short pauses.
      if(!this.guidedShot){
        this.guidedShot=true;
        if(this.painted&&this.isPortraitViewport())this.applyCameraPresetGeometry();
      }
      // Attach to the real edge at pickup, using the very same local edge at delivery.
      const sourceGrip=gripForCard(source,sourceQuat,this.metrics.height);
      const targetGrip=gripForCard(destPos,candidate.targetQuat,this.metrics.height);
      this.whitePigeon.beginDeal();
      this.pigeonDeal={card:candidate,raised:0,elapsed:0,source,sourceQuat,landed:false,
        plan:new SquikyDeal(this.whitePigeon.root.position,this.whitePigeon.root.rotation.y,
          sourceGrip,this.table.stack.yaw,targetGrip,rotY,this.nextSlotToFill===totalSlots,this.metrics.height,this.table.footLift(slotIdx),this.table.lane)};
    }else{
      this.whitePigeon?.triggerCardPick(candidate.flightStartPos, destPos);
    }

    void this.prefetchCardFront(candidate);
    if(!guided)this.audio.playCardSlide([destPos.x, destPos.y, destPos.z]);
    this.callbacks.onCardDrawn(slotIdx, candidate.prepared);
    this.arrangeFan();
    return true;
  }

  /**
   * Ensures the card's front 3-map PBR texture set is built and bound before revealing.
   */
  private prefetchCardFront(c: CardEntity): Promise<CardPBRTextureSet | null> {
    const id = c.prepared.card.id;
    const cached = this.diskFrontCache.get(id);
    if(cached) return Promise.resolve(cached);
    const source = this.diskFronts.get(id);
    if(!source) return Promise.resolve(null);
    const pending = this.pendingFronts.get(id);
    if(pending) return pending;
    const generation = this.frontGeneration;
    const request = loadDiskPBRSetAsync(source.prefix,source.extension,source.materialPrefix).then(texSet => {
      if(!this.alive || generation !== this.frontGeneration) {
        texSet.albedo.dispose();texSet.normal.dispose();texSet.orm.dispose();
        return null;
      }
      this.diskFrontCache.set(id,texSet);
      return texSet;
    }).catch(() => null).finally(() => {
      if (this.pendingFronts.get(id) === request) this.pendingFronts.delete(id);
    });
    this.pendingFronts.set(id,request);
    return request;
  }

  private applyFront(c: CardEntity, texSet: CardPBRTextureSet): void {
    const mats = c.mesh.material as THREE.Material[];
    const old = mats[2];
    mats[2] = this.createCardSideMaterial(texSet,c.prepared.card.pbrAssets.iridescence,c.bendUniform);
    if(c.frontLoaded) old.dispose();
    // The orientation is printed on the hidden side, never shown by the back.
    c.mesh.geometry = c.prepared.orientation==='reversed'&&this.reversedGeometry?this.reversedGeometry:this.cardGeometry;
    c.frontLoaded = true;
  }

  private ensureCardFrontLoaded(c: CardEntity): void {
    if(c.frontLoaded) return;
    const id = c.prepared.card.id;
    const disk = this.diskFrontCache.get(id);
    if(disk) {
      this.applyFront(c,disk);
      return;
    }
    let texSet = this.frontTextureCache.get(id);
    if(!texSet) {
      texSet = buildDeckCardTextures(c.prepared.card,this.frontTextureCache,this.compactProfile);
      this.frontTextureCache.set(id,texSet);
    }
    this.applyFront(c,texSet);
    // Reveal immediately. Swap to the preserved disk illustration once decoded.
    void this.prefetchCardFront(c).then(high => {
      if(high && this.alive && this.cards.includes(c) && c.frontLoaded) {
        this.applyFront(c,high);
        const temporary = this.frontTextureCache.get(id);
        if(temporary){temporary.albedo.dispose();temporary.normal.dispose();temporary.orm.dispose();this.frontTextureCache.delete(id);}
      }
    });
  }

  /**
   * Reserve the card immediately (no duplicate reveal), but publish the
   * interpretation and Squiky's reaction only when the paper has landed.
   */
  public revealCard(c: CardEntity,individual=true): void {
    if (!this.alive || this.readingStageMode !== 'reveal' || c.state !== 'placed' || c.revealed || c.slotIndex === null || !this.cards.includes(c)) return;
    if(this.tableTurn?.card.flipping||(individual&&this.gust))return;
    const interrupted=!!this.tableTurn;
    const solo=individual&&!this.watchedFlip&&!this.inspectedCard&&!this.pigeonDeal;
    this.tableTurn=undefined;
    this.ensureCardFrontLoaded(c);
    c.revealed=true;
    c.flipping=true;
    c.flying=false;
    c.flipProgress=0;
    c.flipOrigin={position:c.mesh.position.clone(),rotation:c.mesh.quaternion.clone()};
    this.watchedFlip=c;
    const baseRotY=this.getSlotWorldTransform(c.slotIndex).rotY;
    c.targetQuat.setFromEuler(new THREE.Euler(0,baseRotY,0));
    const reduced=typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(solo&&!reduced&&this.table&&Math.abs(baseRotY)<.5&&this.whitePigeon){
      this.homeWalk=undefined;
      const bird=this.whitePigeon;
      bird.beginDeal();
      this.tableTurn={card:c,time:0,raised:0,reaction:reactionToTone(faceOf(c.prepared).tone),
        plan:{position:c.targetPos.clone(),yaw:baseRotY,
          start:{root:bird.root.position.clone(),yaw:bird.root.rotation.y}}};
      if(this.painted&&this.cameraPreset==='seer')this.applyCameraPresetGeometry();
      return;
    }
    if(interrupted&&this.painted&&this.cameraPreset==='seer')this.applyCameraPresetGeometry();
    this.audio.playCardFlip([c.targetPos.x,c.targetPos.y,c.targetPos.z]);
    if(reduced){
      this.completeCardReveal(c);
    }else{
      this.whitePigeon?.triggerCardTurning(c.targetPos,CARD_REVEAL_DURATION);
    }
  }

  private completeCardReveal(c:CardEntity):void{
    if(!c.flipping||c.slotIndex===null||!this.cards.includes(c))return;
    c.flipping=false;
    c.flipOrigin=null;
    c.flipProgress=1;
    c.mesh.position.copy(c.targetPos);
    c.mesh.quaternion.copy(c.targetQuat);
    c.bendUniform.value=0;
    c.mesh.scale.setScalar(this.spreadCardScale);
    if(this.watchedFlip===c)this.watchedFlip=this.cards.find(card=>card.flipping)??null;
    // The interpretation is published once per card. In a rapid batch,
    // finish watching the remaining paper before performing a reaction.
    this.callbacks.onCardRevealed(c.slotIndex,c.prepared);
    // The side counts: a reversed Success is no reason to rejoice.
    const tone=faceOf(c.prepared).tone,special=tone>=2;
    if(special)this.audio.playMysticChime([c.targetPos.x,c.targetPos.y,c.targetPos.z]);
    if(this.tableTurn?.card===c){this.crystalRevealTime=this.clock.elapsedTime;return}
    if(this.watchedFlip?.flipping)return;
    this.whitePigeon?.triggerCardReveal(c.targetPos,special?true:tone<=-2?'study':false);
    if(special)this.audio.playPigeonCoo(this.whitePigeon?.getBillGrip().toArray());
    this.crystalRevealTime=this.clock.elapsedTime;
  }

  public revealAllPlaced(): void {
    if(this.gust)return;
    if(this.tableTurn?.card.flipping)this.completeCardReveal(this.tableTurn.card);
    const interrupted=!!this.tableTurn;
    this.tableTurn=undefined;
    if(interrupted&&this.painted&&this.cameraPreset==='seer')this.applyCameraPresetGeometry();
    const placed = this.cards
      .filter((c) => c.state === 'placed' && !c.revealed)
      .sort((a, b) => (a.slotIndex ?? 0) - (b.slotIndex ?? 0));

    const reduced=typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(this.whitePigeon&&!reduced&&placed.length>1){
      this.homeWalk=undefined;
      const from=this.whitePigeon.root.position;
      this.gust={time:0,todo:placed.map(card=>({card,at:GUST_LEAD+SWEEP_BEAT+gustDelay(card.targetPos,from)})),beats:0};
      for(const c of placed)this.ensureCardFrontLoaded(c);
      this.applyCameraPresetGeometry();
      return;
    }
    const stepMs = placed.length > 13 ? 55 : placed.length > 7 ? 130 : 220;
    placed.forEach((c, idx) => {
      setTimeout(() => this.revealCard(c,false), idx * stepMs);
    });
  }

  /**
   * Reveals the next single face-down placed card in slot order — paired with the White Pigeon
   * leaning over to flip and explain one card at a time!
   */
  public revealNextPlacedCard(): boolean {
    if(this.tableTurn?.card.flipping||this.gust)return false;
    if (!this.alive || this.readingStageMode !== 'reveal') return false;
    const next = this.cards
      .filter((c) => c.state === 'placed' && !c.revealed)
      .sort((a, b) => (a.slotIndex ?? 0) - (b.slotIndex ?? 0))[0];
    if (!next) return false;
    this.revealCard(next);
    return true;
  }

  /**
   * Lets the White Pigeon Oracle happily greet or react during narrative steps!
   */
  public triggerPigeonGreeting(mood:Mood='song'): void {
    this.greetingAge=mood==='song'&&this.whitePigeon?.root.visible&&
      !(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches)?0:Infinity;
    if(mood==='song')this.whitePigeon?.triggerJoy();else this.whitePigeon?.triggerCelebrate();
    const at=this.whitePigeon?.getBillGrip().toArray();
    // Her wings beat first, then she calls, as in the recording.
    if(mood==='song')JOY_CLAPS.forEach((s,i)=>this.audio.playWingClap(at,s-CLAP_ATTACK,.55-.12*i));
    this.audio.playPigeonCoo(at,mood,mood==='song'?1:.25);
  }

  public selectCardBySlot(slotIndex: number | null): void {
    if (slotIndex === null) {
      this.selectedCard = null;
      return;
    }
    const target = this.cards.find((c) => c.slotIndex === slotIndex && c.revealed && !c.flipping);
    if(target&&target!==this.selectedCard&&!this.watchedFlip?.flipping)this.whitePigeon?.triggerCardStudy(target.targetPos);
    this.selectedCard = target ?? null;
  }

  /**
   * Brings a revealed card into 360° Macro Inspection hovering in front of the camera
   * so mouse tilts sweep real candlelight reflections across the metallic gold foil & emboss.
   */
  public inspectCardBySlot(slotIndex: number): void {
    const target = this.cards.find((c) => c.slotIndex === slotIndex);
    if (!this.alive || (this.readingStageMode !== 'reveal' && this.readingStageMode !== 'synthesis') || !target?.revealed || target.flipping) return;

    if (this.inspectedCard && this.inspectedCard !== target) {
      this.exitMacroInspection();
    }

    if(!target.flipping)this.whitePigeon?.triggerCardStudy(target.targetPos);
    if(this.cameraPreset!=='macro')this.preMacroPreset=this.cameraPreset;
    this.wakeMotion(800);
    if(this.lens.k!==1)this.setLens(1,0,0);
    this.alignInspection=typeof matchMedia!=='undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.inspectedCard = target;
    target.state = 'macro';
    this.cancelPullIn();
    this.cameraPreset = 'macro';
    this.syncShotVisibility();
    this.callbacks.onCardInspected(slotIndex, target.prepared);
  }

  public exitMacroInspection(): void {
    if (!this.inspectedCard) return;
    const c = this.inspectedCard;
    this.inspectedCard = null;
    c.state = 'placed';
    if (c.slotIndex !== null) {
      const tf = this.getSlotWorldTransform(c.slotIndex);
      c.targetPos.copy(tf.pos);
      c.targetQuat.setFromEuler(new THREE.Euler(0, tf.rotY, 0));
      c.targetBend = 0;
    }
    this.setCameraPreset(this.preMacroPreset);
  }

  /**
   * Adapts framing seamlessly between Intro/Draw and Guided Card Reveal so all revealed cards,
   * the White Pigeon Oracle, and the live animated fireplace stay cleanly unobstructed above/beside the dialogue!
   */
  public setStoryCameraMode(mode: 'intro' | 'draw' | 'reveal' | 'synthesis'): void {
    if (this.readingStageMode === mode) return;
    const above=this.readingStageMode==='synthesis'||mode==='synthesis';
    this.readingStageMode = mode;
    this.guidedShot=false;
    if(above){
      // The closing view belongs to the cards: Squiky and the pile step aside.
      this.homeWalk=undefined;this.tableTurn=undefined;this.gust=undefined;
      if(mode==='synthesis')this.selectedCard=null;
      this.whitePigeon?.setVisible(mode!=='synthesis'&&(this.activeSpread?.cardCount??0)<13);
    }
    if(above||(this.painted&&this.table))this.arrangeFan();
    this.applyCameraPresetGeometry();
  }

  /** Keep the animated rig intact while the lens is on the cards. */
  private syncShotVisibility():void {
    if(!this.painted||!this.whitePigeon||this.turnTest)return;
    const close=this.cameraPreset==='macro'||(this.cameraPreset==='seer'&&this.readingStageMode==='reveal'&&this.table&&this.cards.length!==1&&!this.tableTurn&&!this.gust);
    // Visibility is a framing choice. setVisible(false) would also reset the
    // animated skeleton, breaking a turn interrupted by an inspection.
    this.whitePigeon.root.visible=!close&&this.readingStageMode!=='synthesis'&&(this.activeSpread?.cardCount??9)<13;
  }
  private applyCameraPresetGeometry(): void {
    this.cancelPullIn();
    this.syncShotVisibility();
    if (this.cameraPreset === 'macro') return;
    this.computeCamera();
    // Views from above, and the 36-card table without Squiky, use the linen only.
    const view=this.cameraPreset==='seer'&&this.readingStageMode!=='synthesis'&&(this.activeSpread?.cardCount??9)<13?'room':'cloth';
    this.seenFromAbove=view==='cloth';
    this.alignPainting(view);
  }
  private scaledMetrics(){
    const k=this.spreadCardScale;
    return {...this.metrics,width:this.metrics.width*k,height:this.metrics.height*k};
  }
  /** What the reading panel leaves of the window, whatever its side. */
  private freeArea():FreeArea {
    const view=this.container.getBoundingClientRect();
    const bar=document.querySelector('.game-topbar')?.getBoundingClientRect();
    const panel=document.getElementById('pigeon-stage')?.getBoundingClientRect();
    const area={left:.025,right:.975,top:Math.min(.2,((bar?.bottom??0)-view.top)/view.height+.02),bottom:.97};
    if(!panel?.width||!panel.height)return area;
    const besides=(panel.left-view.left)/view.width-.02,above=(panel.top-view.top)/view.height-.02;
    if(besides>.3)area.right=besides;
    else if(above>area.top+.15)area.bottom=above;
    return area;
  }
  /** The reading panel changed size: give its room back to the cards. */
  public refreshFraming():void {
    this.wakeMotion(800);
    this.applyCameraPresetGeometry();
  }
  private seenFromAbove=false;
  /** Two fingers enlarge the cards seen from above, one finger slides them.
   * Only the picture is cropped, so taps still land on the right card. */
  private lens={k:1,x:0,y:0};
  private setLens(k:number,x:number,y:number):void {
    const w=this.container.clientWidth,h=this.container.clientHeight;
    k=THREE.MathUtils.clamp(k,1,5);
    x=THREE.MathUtils.clamp(x,0,w-w/k);y=THREE.MathUtils.clamp(y,0,h-h/k);
    this.lens={k,x,y};
    if(k===1)this.camera.clearViewOffset();else this.camera.setViewOffset(w,h,x,y,w/k,h/k);
  }
  private bindZoom(dom:HTMLElement):void {
    const fingers=new Map<number,{x:number;y:number}>();
    const at=(ev:PointerEvent)=>{const r=dom.getBoundingClientRect();return {x:ev.clientX-r.left,y:ev.clientY-r.top}};
    dom.addEventListener('pointerdown',ev=>{if(ev.pointerType==='touch')fingers.set(ev.pointerId,at(ev))});
    dom.addEventListener('pointermove',ev=>{
      if(!fingers.has(ev.pointerId))return;
      const middle=()=>{const p=[...fingers.values()];return {
        x:p.reduce((s,q)=>s+q.x,0)/p.length,y:p.reduce((s,q)=>s+q.y,0)/p.length,
        d:p.length>1?Math.hypot(p[0]!.x-p[1]!.x,p[0]!.y-p[1]!.y):0}};
      const before=middle();
      fingers.set(ev.pointerId,at(ev));
      if(!this.seenFromAbove||this.inspectedCard)return;
      const after=middle(),{k,x,y}=this.lens;
      const next=before.d>0?THREE.MathUtils.clamp(k*after.d/before.d,1,5):k;
      // The point of the cloth between the fingers stays between them.
      if(next>1||k>1)this.setLens(next,x+before.x/k-after.x/next,y+before.y/k-after.y/next);
    });
    for(const type of ['pointerup','pointercancel','pointerleave'] as const)
      dom.addEventListener(type,ev=>{fingers.delete(ev.pointerId)});
  }
  private computeCamera(): void {
    this.setLens(1,0,0);
    if (this.cameraPreset === 'macro') return;
    const cfg = CAMERA_PRESETS[this.cameraPreset];
    const aspect = this.camera.aspect || 1.6;
    const isPortrait = aspect < 1;

    const placed=this.readingStageMode==='synthesis'?this.cards.filter(c=>c.slotIndex!==null&&c.state!=='fan'&&c.state!=='stack'):[];
    const plan=this.table;
    const dealing=this.painted&&this.readingStageMode==='draw'&&this.cameraPreset==='seer';
    const reading=this.painted&&this.readingStageMode==='reveal'&&this.cameraPreset==='seer';
    // Without Squiky, the whole spread is seen from above, as large as it fits.
    const large=!plan&&this.painted&&(this.cameraPreset==='seer'||this.cameraPreset==='zenith')&&
      ((isPortrait&&this.readingStageMode==='draw')||this.readingStageMode==='reveal')&&!!largeGrid(this.activeSpread?.id??'',0,this.metrics,isPortrait);
    const bird=this.gust&&reading&&plan?this.whitePigeon?.root.position:undefined;
    const turn=reading&&plan?(bird?{start:{root:bird},position:{x:bird.x+.08,z:bird.z+this.metrics.height/2+.142}}:this.tableTurn?.plan):undefined;
    const frame=turn&&plan?turnReadingFrame(aspect,this.metrics,plan,turn.start.root,turn.position,this.compactProfile?.65:.76,!!bird)
      :large?synthesisFrame(aspect,this.metrics,this.activeSpread!.slots.map(s=>{
        const {pos,rotY}=this.getSlotWorldTransform(s.index);
        return {x:pos.x,y:pos.y,z:pos.z,yaw:rotY};
      }),isPortrait?{left:.02,right:.98,top:.09,bottom:.77}:{left:.03,right:this.compactProfile?.62:.74,top:.09,bottom:.96}):(dealing||(reading&&this.cards.length===1))&&plan?dealFrame(aspect,this.metrics,plan,this.compactProfile?.66:.97):reading&&plan?readingFrame(aspect,this.metrics,plan,this.compactProfile?.65:.76):placed.length
      ? synthesisFrame(aspect,this.scaledMetrics(),placed.map(c=>{
          const {pos,rotY}=this.getSlotWorldTransform(c.slotIndex!);
          return {x:pos.x,y:pos.y,z:pos.z,yaw:rotY};
        }),this.freeArea())
      : plan&&this.cameraPreset==='seer'&&this.activeSpread?.id!=='box_of_nine'?tableFrame(aspect,this.metrics,plan):null;
    if(frame){
      this.camTargetPos.set(...frame.position);
      this.camTargetLook.set(...frame.look);
      this.camera.fov=frame.fov;
      this.camera.updateProjectionMatrix();
      return;
    }
    if (isPortrait && this.cameraPreset === 'seer' && this.activeSpread?.id === 'box_of_nine') {
      const frame=(this.painted?paintedPortraitFrame:nineConsultationFrame)(aspect,this.metrics);
      this.camTargetPos.set(...frame.position);
      this.camTargetLook.set(...frame.look);
      this.camera.fov=frame.fov;
      this.camera.updateProjectionMatrix();
      return;
    }
    if (!isPortrait) {
      if (this.cameraPreset === 'seer' && this.activeSpread?.id === 'box_of_nine') {
        // A closer seated view projects a larger square without altering physical size.
        // Leave the right-hand corner for the short interaction dock.
        const frame=nineConsultationFrame(aspect,this.metrics);
        this.camTargetPos.set(...frame.position);
        this.camTargetLook.set(...frame.look);
        this.camera.fov=frame.fov;
      } else if (this.cameraPreset === 'seer' && this.readingStageMode === 'reveal') {
        // Desktop Reveal Framing: frames Pigeon + Fire + ALL 5 revealed cards slightly left-of-center
        // so the sleek bottom-right White Pigeon explanation card covers ZERO cards!
        this.camTargetPos.set(-0.04, 0.58, 0.84);
        this.camTargetLook.set(0.08, 0.03, -0.05);
        this.camera.fov = 46;
      } else {
        this.camTargetPos.copy(cfg.pos);
        this.camTargetLook.copy(cfg.look);
        this.camera.fov = cfg.fov;
      }
      this.camera.updateProjectionMatrix();
      return;
    }

    if (this.cameraPreset === 'seer') {
      if (this.readingStageMode === 'reveal') {
        // Portrait Reveal Framing: Fireplace + White Pigeon cleanly at top (y~65..185px),
        // ALL 5 BIG revealed cards cleanly in upper-middle band (y~225..520px),
        // 100% ABOVE the compact bottom Pigeon explanation card (y~580..834px)!
        this.camTargetPos.set(-0.05, 0.61, 0.68);
        this.camTargetLook.set(0.01, -0.01, 0.07);
        this.camera.fov = 54;
      } else {
        // Portrait Cabane Hero: close-up oak tabletop + BIG readable cards + White Pigeon + live 3D stone fireplace fire!
        this.camTargetPos.set(-0.08, 0.56, 0.72);
        this.camTargetLook.set(0.03, 0.07, -0.24);
        this.camera.fov = 52;
      }
    } else if (this.cameraPreset === 'table') {
      // Portrait Table Close-Up: pure crisp tabletop overhead-tilted angle (maximum card size!)
      this.camTargetPos.set(0, 0.66, 0.36);
      this.camTargetLook.set(0, 0.0, 0.02);
      this.camera.fov = 46;
    } else if (this.cameraPreset === 'zenith') {
      this.camTargetPos.set(0, 1.38, 0.04);
      this.camTargetLook.set(0, 0.0, 0.0);
      this.camera.fov = 52;
    } else {
      // Portrait Studio 3/4 view featuring crystal ball refraction, White Pigeon & fireplace
      this.camTargetPos.set(0.32, 0.44, 0.56);
      this.camTargetLook.set(0, 0.08, -0.14);
      this.camera.fov = 48;
    }
    this.camera.updateProjectionMatrix();
  }

  public setCameraPreset(preset: CameraPreset): void {
    this.wakeMotion(800);
    if(preset!=='seer')this.stopFlight();
    if (preset !== 'macro' && this.inspectedCard) {
      const c = this.inspectedCard;
      this.inspectedCard = null;
      c.state = 'placed';
      if (c.slotIndex !== null && this.activeSpread?.slots[c.slotIndex]) {
          c.targetPos.copy(this.getSlotWorldTransform(c.slotIndex).pos);
        c.targetQuat.setFromEuler(new THREE.Euler(0, this.getSlotWorldTransform(c.slotIndex).rotY, 0));
      }
    }
    this.cameraPreset = preset;
    if (preset === 'macro') {
      const firstRevealed = this.cards.find((c) => c.state === 'placed' && c.revealed);
      if (firstRevealed && firstRevealed.slotIndex !== null) {
        this.inspectCardBySlot(firstRevealed.slotIndex);
      } else {
        this.cameraPreset = 'table';
        this.applyCameraPresetGeometry();
      }
      return;
    }
    this.applyCameraPresetGeometry();
  }

  public getCameraPreset(): CameraPreset {
    return this.cameraPreset;
  }

  /**
   * Smart anti-jitter card picker:
   * - Direct raycast hits placed cards & fan cards accurately.
   * - While hovering inside the parted fan pocket (the open air gap right beside the active card),
   *   holds the selection smoothly instead of flickering back and forth!
   */
  private pickCardAtClientPos(clientX: number, clientY: number, allowStickyGap = true): CardEntity | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    const hits = this.raycaster.intersectObjects(this.cards.map((c) => c.mesh), false);
    if (hits.length > 0) {
      return this.cards[hits[0].object.userData.cardIndex as number];
    }

    // Expand the touch target into the gaps without changing the camera.
    // Always give an actual mesh hit priority, then resolve ties by proximity.
    if (this.table && this.readingStageMode === 'reveal' &&
        this.cameraPreset === 'seer' && (rect.height <= 540 || this.isPortraitViewport())) {
      let nearest: CardEntity | null = null;
      let distance = 22;
      for (const card of this.cards) {
        if (card.state !== 'placed') continue;
        const p = this.tmpProjVec.copy(card.mesh.position).project(this.camera);
        const d = Math.hypot((p.x - this.pointerNdc.x) * rect.width / 2, (p.y - this.pointerNdc.y) * rect.height / 2);
        if (d < distance) {
          nearest = card;
          distance = d;
        }
      }
      if (nearest) return nearest;
    }

    // The pile is small on a phone: a finger beside it still means the pile.
    if (this.table && this.readingStageMode === 'draw') {
      const top=this.cards.find(c=>c.state==='fan'&&c.prepared.card.id===this.dealLedger?.getRemainingSnapshot()[0]?.card.id);
      if(top){
        const p=this.tmpProjVec.copy(top.mesh.position).project(this.camera);
        if(Math.hypot((p.x-this.pointerNdc.x)*rect.width/2,(p.y-this.pointerNdc.y)*rect.height/2)<46)return top;
      }
    }

    // Hysteresis guard: if cursor sits in the freshly opened 4mm air pocket around the hovered fan card, keep it steady!
    if (allowStickyGap && this.hoveredCard && this.hoveredCard.state === 'fan') {
      if (this.raycaster.ray.intersectPlane(this.tableHitPlane, this.tmpRayHit)) {
        const d = Math.hypot(
          this.tmpRayHit.x - this.hoveredCard.mesh.position.x,
          this.tmpRayHit.z - this.hoveredCard.mesh.position.z,
        );
        if (d < this.metrics.height * 0.62) {
          return this.hoveredCard;
        }
      }
    }
    return null;
  }

  private updateHoveredCard(hitCard: CardEntity | null): void {
    if (hitCard === this.hoveredCard) return;
    this.hoveredCard = hitCard;
    this.renderer.domElement.style.cursor = hitCard ? 'pointer' : 'default';
    if (hitCard && hitCard.state === 'fan') {
      this.audio.playHoverRustle([hitCard.mesh.position.x, 0.02, hitCard.mesh.position.z]);
    }
  }

  private bindInputEvents(): void {
    const dom = this.renderer.domElement;
    this.bindZoom(dom);

    dom.addEventListener('pointerdown', (ev) => {
      this.wakeMotion(400);
      globalRitualEntropyPool.feedHumanEvent(ev.clientX, ev.clientY, ev.buttons || 1);
      this.pointerDownPos.set(ev.clientX, ev.clientY);
      this.pointerLastX = ev.clientX;
      this.pointerMovedDist = 0;
      const rect = dom.getBoundingClientRect();
      this.pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;

      if (ev.pointerType === 'touch' && !this.inspectedCard) {
        if (!this.table && this.isPortraitViewport() && ev.clientY > rect.height * 0.56) {
          this.isTouchScrubbingFan = true;
          this.mobileCarouselAccum = 0;
        } else {
          const hit = this.pickCardAtClientPos(ev.clientX, ev.clientY, false);
          if (hit && hit.state === 'fan') {
            this.isTouchScrubbingFan = true;
            this.updateHoveredCard(hit);
          }
        }
      }
    });

    dom.addEventListener('pointermove', (ev) => {
      if(ev.buttons || ev.pointerType==='touch')this.wakeMotion(400);
      // Continuously feed subtle physical pointer jitter & sub-ms timing into the SHA-256 Ritual Entropy Pool!
      globalRitualEntropyPool.feedHumanEvent(ev.clientX, ev.clientY, ev.buttons);
      const dx = ev.clientX - this.pointerLastX;
      this.pointerLastX = ev.clientX;
      this.pointerMovedDist = Math.max(
        this.pointerMovedDist,
        Math.hypot(ev.clientX - this.pointerDownPos.x, ev.clientY - this.pointerDownPos.y),
      );

      const rect = dom.getBoundingClientRect();
      this.pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;

      if (this.inspectedCard) return;

      if (ev.pointerType === 'touch') {
        // Mobile Portrait 3D Thumb Carousel swipe: drag finger left/right to browse all 53 cards smoothly!
        if (this.isTouchScrubbingFan && this.isPortraitViewport()) {
          this.mobileCarouselAccum -= dx;
          if (Math.abs(this.mobileCarouselAccum) > 26) {
            const step = Math.trunc(this.mobileCarouselAccum / 26);
            this.mobileCarouselAccum -= step * 26;
            const fanCount = this.cards.filter((c) => c.state === 'fan').length;
            if (fanCount > 1) {
              const prev = this.mobileCarouselIdx;
              this.mobileCarouselIdx = THREE.MathUtils.clamp(this.mobileCarouselIdx + step, 0, fanCount - 1);
              if (this.mobileCarouselIdx !== prev) {
                this.audio.playHoverRustle([0, 0.02, 0.28]);
              }
            }
          }
          return;
        }
        if (this.isTouchScrubbingFan) {
          const hit = this.pickCardAtClientPos(ev.clientX, ev.clientY, true);
          if (hit && hit.state === 'fan') {
            this.updateHoveredCard(hit);
          }
        }
        return;
      }

      const hitCard = this.pickCardAtClientPos(ev.clientX, ev.clientY, true);
      this.updateHoveredCard(hitCard);
    });

    dom.addEventListener('pointerup', () => {
      if (this.isTouchScrubbingFan) {
        this.isTouchScrubbingFan = false;
      }
    });

    dom.addEventListener('pointerleave', () => {
      if (!this.inspectedCard) {
        this.updateHoveredCard(null);
      }
    });

    dom.addEventListener('click', (ev) => {
      // Allow 1-finger touch drag to inspect gold foil in Macro mode without accidentally closing!
      // Only the shared "Reposer la lame" action exits inspection. A canvas tap
      // must not desynchronize the engine's macro state and the narrative UI.
      if (this.inspectedCard) return;

      const c = this.pickCardAtClientPos(ev.clientX, ev.clientY, true) ?? this.hoveredCard;
      if (!c) return;

      if (c.state === 'fan') {
        this.drawCardIntoNextSlot(c);
      } else if (c.state === 'placed') {
        // From the closing view too, a tap opens the card in large.
        if (this.readingStageMode !== 'reveal' && !(this.readingStageMode === 'synthesis' && c.revealed && ev.pointerType === 'touch')) return;
        if (!c.revealed) {
          // Your finger turns the card. Squiky only does it from her button.
          this.revealCard(c,false);
        } else if (c.slotIndex !== null && !c.flipping) {
          // Touch or compact landscape: the next tap on a revealed card opens
          // its readable close-up; desktop clicks keep selecting the card.
          this.selectCardBySlot(c.slotIndex);
          this.audio.playHoverRustle([c.mesh.position.x, 0.02, c.mesh.position.z]);
          if(this.readingStageMode!=='synthesis')this.callbacks.onCardSelected?.(c.slotIndex, c.prepared);
          if(ev.pointerType==='touch'||matchMedia('(pointer:coarse), (orientation:landscape) and (max-height:540px)').matches){
            this.inspectCardBySlot(c.slotIndex);
          }
        }
      }
    });

    dom.addEventListener('dblclick', (ev) => {
      if (this.inspectedCard) return;
      const c = this.pickCardAtClientPos(ev.clientX, ev.clientY, true);
      if (c && c.state === 'placed' && c.revealed && !c.flipping && c.slotIndex !== null) {
        this.inspectCardBySlot(c.slotIndex);
      }
    });

    this.resizeObserver = new ResizeObserver(() => {
      const w = Math.max(320, this.container.clientWidth);
      const h = Math.max(240, this.container.clientHeight);
      this.camera.aspect = w / h;
      this.alignInspection=!!this.inspectedCard;
      // Macro bypasses computeCamera. Update projection even with the drawer open.
      this.camera.updateProjectionMatrix();
      this.wakeMotion(800);
      this.resizeQuality();
      this.renderer.setSize(w, h);
      if(this.turnTest){this.frameTurn();return}
      if (this.activeSpread) {
        this.mysticRoom?.setNineLayout(this.activeSpread.id==='box_of_nine',this.isPortraitViewport());
        this.recomputeSpreadScaleAndMarkers(this.activeSpread);
        if (!this.fanFrozenByRitual) this.arrangeFan();
      }
      // Fit the new orientation's pile and lane, never the previous plan.
      this.applyCameraPresetGeometry();
    });
    this.resizeObserver.observe(this.container);
  }

  private shadowLights?:THREE.Light[];
  private shadowTurn=0;
  /** Phones: the shadow map redraws every caster. While only her breath moves,
   * one refresh in five is enough; any real gesture brings it back at once. */
  private refreshShadows(now:number):void {
    if(!this.compactProfile||!this.scene)return;
    if(!this.shadowLights){
      const lights:THREE.Light[]=[];
      this.scene.traverse(o=>{const l=o as THREE.Light;if(l.isLight&&l.castShadow&&l.shadow)lights.push(l)});
      this.shadowLights=lights;
      for(const l of lights)l.shadow!.autoUpdate=false;
    }
    if(this.isMoving(now)||this.shadowTurn++%5===0)for(const l of this.shadowLights)l.shadow!.needsUpdate=true;
  }
  private lastFrame=0;
  private busyUntil=0;
  private wakeMotion(ms:number):void {
    if(this.compactProfile)this.busyUntil=Math.max(this.busyUntil,performance.now()+ms);
  }
  private isMoving(now:number):boolean {
    if(this.turnTest||this.gust||this.pigeonDeal||this.tableTurn||this.homeWalk||this.fanFrozenByRitual||
      this.cards.some(c=>c.flying||c.flipping))this.busyUntil=Math.max(this.busyUntil,now+400);
    return now<this.busyUntil;
  }
  private tick(): void {
    if (!this.animFrameRunning) return;
    // Phones: 30 images a second are plenty for breathing and firelight. The
    // full rate comes back for every gesture, so nothing that moves stutters.
    const now=performance.now();
    if(this.compactProfile&&!this.isMoving(now)&&now-this.lastFrame<30)return;
    this.lastFrame=now;
    // Sample before advancing the final frame of a gesture. Opt-in only.
    const phase=!this.callbacks.onGestureFrame?null:
      this.cameraPreset==='macro'?'Lecture':this.gust?'Tout révéler':
      this.riffleAge!==null?'Mélange':this.fanFrozenByRitual?'Coupe':
      this.pigeonDeal?'Distribution':this.tableTurn?'Révélation':null;
    const elapsed = this.clock.getDelta();
    const dt = Math.min(0.05, elapsed);
    const t = this.clock.elapsedTime;

    // 2. Organic multi-octave flickering candlelight
    for (const c of this.candles) {
      const f =
        Math.sin(t * 7.3 + c.phase) * 0.065 +
        Math.sin(t * 17.1 + c.phase * 1.7) * 0.035 +
        Math.cos(t * 3.2 + c.phase) * 0.04;
      c.light.intensity = c.baseIntensity * (1.0 + f);
      c.light.position.x = c.basePos.x + Math.sin(t * 6.1 + c.phase) * 0.0025;
      c.light.position.z = c.basePos.z + Math.cos(t * 5.4 + c.phase) * 0.0025;
      c.flame.scale.set(1.0 + f * 0.5, 1.0 + f * 1.4, 1.0 + f * 0.5);
    }

    // 3. Incense soft feathered wisps drifting upward
    for (const s of this.smokeSprites) {
      const cycle = (t * s.speed + s.phase) % 1.0;
      s.sprite.position.y = 0.055 + cycle * 0.36;
      s.sprite.position.x = s.baseX + Math.sin(t * 1.1 + s.phase * 3) * (0.012 + cycle * 0.032);
      s.sprite.position.z = s.baseZ + Math.cos(t * 0.8 + s.phase * 2) * (0.010 + cycle * 0.025);
      const sz = 0.042 + cycle * 0.11;
      s.sprite.scale.set(sz, sz, 1);
      s.sprite.material.opacity = Math.sin(cycle * Math.PI) * 0.24;
    }

    // A restrained reveal glint which naturally fades back to clear glass.
    if(this.crystalCore){
      const m=this.crystalCore.material as THREE.MeshBasicNodeMaterial;
      m.opacity=.012+.067*crystalShimmer(t-this.crystalRevealTime);
    }
    this.mysticRoom?.update(t,this.candleWind(dt));
    if(this.painted){
      this.readingLight=THREE.MathUtils.lerp(this.readingLight,this.inspectedCard?1:this.compactProfile&&this.readingStageMode==='reveal'?.5:0,1-Math.exp(-dt*5));
      this.painted.setReading(this.readingLight,this.camera);
    }

    if (this.whitePigeon) {
      const movingFocus=this.watchedFlip?.flipping?this.watchedFlip:this.inspectedCard;
      const focus=movingFocus??this.hoveredCard??this.selectedCard;
      if(this.gust)this.advanceGust(dt);
      if(this.welcome&&!this.flightSeen&&now-this.quietSince>5000&&!focus){
        if(!document.querySelector('dialog[open]'))this.flyPaper(true);
        this.flightSeen=true;
      }
      if(this.flightTime!==null)this.advanceFlight(dt);else if(this.meal)this.advanceMeal(dt);else if(this.turnTest)this.animateTurn(dt);else if(this.tableTurn)this.advanceTableTurn(dt);else if(this.pigeonDeal) {
        const deal=this.pigeonDeal;
        deal.elapsed+=dt;
        const pose=deal.plan.sample(deal.elapsed);
        this.whitePigeon.applyDealPose(pose);
        this.footfalls(deal,pose);
        const c=deal.card;
        if(pose.placed){
          c.bendUniform.value=0;
          c.mesh.position.copy(c.targetPos);c.mesh.quaternion.copy(c.targetQuat);
          if(!deal.landed){
            deal.landed=true;
            this.audio.playCardSlide([c.targetPos.x,c.targetPos.y,c.targetPos.z]);
          }
        }else if(pose.attached){
          c.bendUniform.value=.0018*Math.sin((pose.cardPitch??0)/.19*Math.PI*.5);
          c.mesh.quaternion.copy(cardRotationForYaw(pose.yaw,pose.cardPitch??0));
          c.mesh.position.copy(this.whitePigeon.getBillGrip())
            .sub(cardGripLocal(this.metrics.height).applyQuaternion(c.mesh.quaternion));
        }else{
          c.mesh.position.copy(deal.source);c.mesh.quaternion.copy(deal.sourceQuat);
        }
        if(pose.done){
          c.flying=false;
          this.pigeonDeal=null;
          this.announceSettled();
        }
      } else if(this.homeWalk){
        const walk=this.homeWalk;
        const pose=walk.plan.sample(walk.time+=dt);
        this.whitePigeon.applyDealPose(pose);
        this.footfalls(walk,pose);
        if(pose.done){this.homeWalk=undefined;this.whitePigeon.resetAttention();}
      } else {
        // Never stay on the cards: once the look is over, walk back behind them.
        const root=this.whitePigeon.root,away=Math.hypot(root.position.x-SQUIKY_PERCH.x,root.position.z-SQUIKY_PERCH.z)>.03;
        this.awayFor=away&&!movingFocus&&!this.gust&&this.table?this.awayFor+dt:0;
        if(this.awayFor>.7){
          this.awayFor=0;
          this.whitePigeon.beginDeal();
          this.homeWalk={raised:0,plan:new SquikyHome(root.position,root.rotation.y),time:0};
        }
        const nap=this.welcome&&!focus&&!away?napAt((now-this.quietSince)/1000):0;
        this.whitePigeon.update(dt, this.camera.position, focus?.mesh.position ?? null,movingFocus?'live':'passive',nap);
      }
    }

    // 5. Madame Séléné subtle breathing & graceful idle motion
    if (this.seerHands) {
      const breath = Math.sin(t * 1.35) * 0.006;
      this.seerHands.head.position.y = 0.60 + breath;
      this.seerHands.head.rotation.y = Math.sin(t * 0.45) * 0.08 + this.pointerNdc.x * 0.08;
      this.seerHands.head.rotation.x = 0.16 + Math.sin(t * 0.6) * 0.03;
      this.seerHands.left.position.y = 0.12 + breath * 0.7;
      this.seerHands.right.position.y = 0.12 + Math.sin(t * 1.35 + 0.5) * 0.005;
    }

    // 6. Smooth Camera transitions + gentle subtle parallax (portrait-aware Macro framing!)
    const isPortrait = this.camera.aspect < 0.95;
    if (this.cameraPreset === 'macro' && this.inspectedCard && !this.painted) {
      if (isPortrait) {
        this.camTargetPos.set(0, 0.31, 0.44);
        this.camTargetLook.set(0, 0.24, 0.08);
      } else {
        this.camTargetPos.set(0.03, 0.36, 0.41);
        this.camTargetLook.set(0.03, 0.265, 0.04);
      }
    }
    const camLerp = 1 - Math.exp(-dt * 5.2);
    const desiredCamPos = this.camTargetPos.clone();
    if (!this.turnTest && !this.painted && this.cameraPreset !== 'macro' && this.cameraPreset !== 'zenith') {
      const square=this.activeSpread?.id==='box_of_nine';
      desiredCamPos.x += this.pointerNdc.x * (square?.008:isPortrait?.018:.035);
      desiredCamPos.y += this.pointerNdc.y * (square?.006:isPortrait?.012:.02);
    }
    const shot=this.pullIn;
    if(shot){
      const {travel,opacity}=readingTransition(now-shot.start);
      if(shot.layer){
        if(opacity>0)shot.layer.style.opacity=String(opacity);
        else {shot.layer.remove();shot.layer=undefined;}
      }
      this.camera.position.lerpVectors(shot.eye,desiredCamPos,travel);
      this.camCurrentLook.lerpVectors(shot.look,this.camTargetLook,travel);
      this.camera.fov=THREE.MathUtils.lerp(shot.fov,shot.targetFov,travel);
      this.camera.updateProjectionMatrix();
      if(travel>=1)this.cancelPullIn();
    }else{
      this.camera.position.lerp(desiredCamPos, camLerp);
      this.camCurrentLook.lerp(this.camTargetLook, camLerp);
    }
    this.camera.lookAt(this.camCurrentLook);

    this.advanceRiffle(dt);
    // 7. Recompute live collision-free shingled fan parting targets every frame (clearance-gated!)
    if (!this.turnTest && !this.fanFrozenByRitual) {
      this.arrangeFan();
    }

    // Update subtle golden velvet halo under hovered fan card
    if (this.fanSelectionGlow) {
      const glowMat = this.fanSelectionGlow.material as THREE.MeshBasicNodeMaterial;
      if (this.hoveredCard && this.hoveredCard.state === 'fan' && !this.inspectedCard) {
        this.fanSelectionGlow.scale.set(this.metrics.width*1.65,this.metrics.height*1.45,1);
        this.fanSelectionGlow.position.lerp(
          new THREE.Vector3(this.hoveredCard.mesh.position.x, 0.0018, this.hoveredCard.mesh.position.z),
          1 - Math.exp(-dt * 14),
        );
        this.fanSelectionGlow.rotation.z = this.hoveredCard.fanAngle;
        glowMat.opacity = THREE.MathUtils.lerp(glowMat.opacity, 0.72, 1 - Math.exp(-dt * 10));
      } else {
        glowMat.opacity = THREE.MathUtils.lerp(glowMat.opacity, 0, 1 - Math.exp(-dt * 10));
      }
    }

    // 8. Update all physical 3D cards (critically-damped spring physics, parabolic flight arc, flip, macro 360°)
    const moveLerp = 1 - Math.exp(-dt * 9.5);
    const rotLerp = 1 - Math.exp(-dt * 10.5);
    const macroBaseQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI/2, 0, 0));
    const hoveredIdxForWave =
      this.hoveredCard && this.hoveredCard.state === 'fan' ? this.hoveredCard.indexInDeck : -1;

    for (const c of this.cards) {
      if(this.turnTest||this.pigeonDeal?.card===c||(this.tableTurn?.card===c&&c.flipping))continue;
      const desiredPos = this.nextPosition.copy(c.targetPos);
      let desiredQuat = this.nextRotation.copy(c.targetQuat);
      let desiredBend = c.targetBend;

      if (!this.table && !this.pigeonDeal && c.state === 'placed' && (c === this.hoveredCard || c === this.selectedCard) && !this.inspectedCard && !c.flying) {
        // Gentle elevation on hovered/selected placed card (strictly vertical so neighboring spread cards never clip!)
        desiredPos.y += c === this.hoveredCard ? 0.008 : 0.0045;
      } else if (c.state === 'macro') {
        const layout=macroComposition(this.camera.aspect,this.metrics);
        const halfHeight=layout.distance*Math.tan(THREE.MathUtils.degToRad(this.camera.fov/2));
        // Position relative to the actual camera, so the real mesh stays in the
        // empty left-hand area during resize, rotation and the camera transition.
        desiredPos.set(layout.x*halfHeight*this.camera.aspect,layout.y*halfHeight,-layout.distance)
          .applyQuaternion(this.camera.quaternion).add(this.camera.position);
        const tiltQ=new THREE.Quaternion().setFromEuler(new THREE.Euler(
          THREE.MathUtils.clamp(this.pointerNdc.y*.20,-.20,.20),
          THREE.MathUtils.clamp((this.pointerNdc.x-layout.x)*.24,-.24,.24),0));
        desiredQuat=this.camera.quaternion.clone().multiply(tiltQ).multiply(macroBaseQuat);
        desiredBend=0;
      }

      if(c.flipping&&c.flipOrigin){
        c.flipProgress=Math.min(1,c.flipProgress+dt/CARD_REVEAL_DURATION);
        const pose=sampleCardReveal(c.flipOrigin,{position:c.targetPos,rotation:c.targetQuat},
          this.metrics,this.spreadCardScale,c.flipProgress,c.gust);
        c.mesh.position.copy(pose.position);
        c.mesh.quaternion.copy(pose.rotation);
        c.mesh.scale.setScalar(this.spreadCardScale);
        c.bendUniform.value=pose.bend;
        if(pose.done)this.completeCardReveal(c);
        continue;
      }

      if (c.state === 'macro') {
        const layout=macroComposition(this.camera.aspect,this.metrics);
        const visibleHeight=2*layout.distance*Math.tan(THREE.MathUtils.degToRad(this.camera.fov/2));
        this.nextScale.setScalar(visibleHeight*layout.heightFraction/this.metrics.height);
        if(this.alignInspection && !c.flying){
          this.alignInspection=false;
          c.mesh.position.copy(desiredPos);
          c.mesh.quaternion.copy(desiredQuat);
          c.mesh.scale.copy(this.nextScale);
          c.bendUniform.value=0;
          continue;
        }
        c.mesh.scale.lerp(this.nextScale,moveLerp);
      } else {
        c.mesh.scale.lerp(this.nextScale.setScalar(this.spreadCardScale), moveLerp);
      }

      if (c.flying) {
        // Real parabolic ballistic arc from parted fan pocket -> spread slot (clears every obstacle!)
        c.flightProgress = Math.min(1, c.flightProgress + dt * 2.35);
        const ease = c.flightProgress < 0.5
          ? 2 * c.flightProgress * c.flightProgress
          : 1 - Math.pow(-2 * c.flightProgress + 2, 2) / 2;
        const arch = Math.sin(c.flightProgress * Math.PI);
        c.mesh.position.lerpVectors(c.flightStartPos, desiredPos, ease);
        c.mesh.position.y += arch * 0.095;
        desiredBend = arch * 0.012;
        if (c.flightProgress >= 1) {
          c.flying = false;
          c.mesh.position.copy(desiredPos);
          this.announceSettled();
        }
      } else if (c.state === 'fan' || c.state === 'stack') {
        // Critically-damped Hooke's law spring-damper with organic domino cascade wave from cursor!
        const distFromHovered = hoveredIdxForWave >= 0 ? Math.abs(c.indexInDeck - hoveredIdxForWave) : 0;
        const stiffness = hoveredIdxForWave >= 0 ? Math.max(135, 240 - distFromHovered * 4.5) : 185;
        const damping = 2.05 * Math.sqrt(stiffness); // Critically damped = zero jittery bounce!
        const ax = (desiredPos.x - c.mesh.position.x) * stiffness - c.vel.x * damping;
        const ay = (desiredPos.y - c.mesh.position.y) * stiffness - c.vel.y * damping;
        const az = (desiredPos.z - c.mesh.position.z) * stiffness - c.vel.z * damping;
        c.vel.x += ax * dt;
        c.vel.y += ay * dt;
        c.vel.z += az * dt;
        c.mesh.position.x += c.vel.x * dt;
        c.mesh.position.y = Math.max(cardSurfaceY(this.metrics.thickness * this.spreadCardScale), c.mesh.position.y + c.vel.y * dt);
        c.mesh.position.z += c.vel.z * dt;
      } else {
        c.mesh.position.lerp(desiredPos, moveLerp);
      }

      c.mesh.quaternion.slerp(desiredQuat, rotLerp);
      const bend=THREE.MathUtils.lerp(c.bendUniform.value, desiredBend, moveLerp);
      c.bendUniform.value=desiredBend===0 && Math.abs(bend)<1e-7 ? 0 : bend;


    }

    // 8. Project diegetic 3D floating card pill above hovered (or selected) revealed card!
    if (this.callbacks.onFloatingTagUpdate) {
      const tagCard =
        !this.inspectedCard && this.hoveredCard?.state === 'placed' && this.hoveredCard.revealed && !this.hoveredCard.flipping
          ? this.hoveredCard
          : !this.inspectedCard && this.selectedCard?.state === 'placed' && this.selectedCard.revealed && !this.selectedCard.flipping
            ? this.selectedCard
            : null;

      if (tagCard && tagCard.slotIndex !== null) {
        this.tmpProjVec.copy(tagCard.mesh.position);
        this.tmpProjVec.y += 0.014;
        this.tmpProjVec.z -= this.metrics.height * this.spreadCardScale * 0.52;
        this.tmpProjVec.project(this.camera);

        if (this.tmpProjVec.z < 1) {
          const rect = this.renderer.domElement.getBoundingClientRect();
          const sx = Math.round((this.tmpProjVec.x * 0.5 + 0.5) * rect.width);
          const sy = Math.round((-this.tmpProjVec.y * 0.5 + 0.5) * rect.height);
          const num = tagCard.prepared.card.displayNumeral ? `n°${tagCard.prepared.card.displayNumeral} · ` : '';
          const label = `${num}${tagCard.prepared.card.nameFr}`;
          const sublabel = tagCard.prepared.card.groupOrSuit ?? 'Talisman';
          const key = `${tagCard.slotIndex}:${sx}:${sy}`;
          if (key !== this.lastTagKey) {
            this.lastTagKey = key;
            this.callbacks.onFloatingTagUpdate({
              slotIndex: tagCard.slotIndex,
              x: sx,
              y: sy,
              label,
              sublabel,
              isBlue: tagCard.prepared.card.id === 'belline_00',
            });
          }
        }
      } else if (this.lastTagKey !== '') {
        this.lastTagKey = '';
        this.callbacks.onFloatingTagUpdate(null);
      }
    }

    // Keep contact shadows level with the runner, independent of the card's
    // flip or bend. Skip airborne / macro cards; respect adaptive slot scale.
    let shadowCount=0,revealedSettled=0,placedCount=0;
    let pileBottom:CardEntity|null=null;
    let leftBase:CardEntity|null=null,rightBase:CardEntity|null=null;
    const writeShadow=(c:CardEntity,yaw:number,shrink=1)=>{
      if(shadowCount>=128)return;
      this.shadowTransform.position.set(c.mesh.position.x,CONTACT_Y,c.mesh.position.z);
      this.shadowTransform.rotation.set(0,yaw,0);
      this.shadowTransform.scale.set(this.metrics.width*1.38*this.spreadCardScale*shrink,1,
        this.metrics.height*1.26*this.spreadCardScale*shrink);
      this.shadowTransform.updateMatrix();
      this.cardContactShadows.setMatrixAt(shadowCount++,this.shadowTransform.matrix);
    };
    const compactPile=(!!this.table||(this.activeSpread?.cardCount??0)>=9)&&!this.fanFrozenByRitual;
    for(const c of this.cards){
      if(this.fanFrozenByRitual && (c.state==='fan'||c.state==='stack')){
        if(c.mesh.position.x<0){
          if(!leftBase||c.mesh.position.y<leftBase.mesh.position.y)leftBase=c;
        }else if(!rightBase||c.mesh.position.y<rightBase.mesh.position.y)rightBase=c;
      }
      if(compactPile&&(c.state==='fan'||c.state==='stack')&&(!pileBottom||c.mesh.position.y<pileBottom.mesh.position.y))
        pileBottom=c;
      if(c.state!=='placed'||(c.flying&&!(this.pigeonDeal?.card===c&&this.pigeonDeal.landed))||c.slotIndex===null)continue;
      placedCount++;
      if(c.revealed&&!c.flipping)revealedSettled++;
      const lift=Math.max(0,c.mesh.position.y-c.targetPos.y);
      // Near-contact occlusion diminishes continuously as a card rises.
      // Its directional shadow is still rendered by the window light.
      const shrink=cardContactShrink(lift);
      if(shrink>.02)writeShadow(c,this.table?.slots[c.slotIndex]?.yaw ?? this.getSlotWorldTransform(c.slotIndex).rotY,shrink);
    }
    if(leftBase)writeShadow(leftBase,-.11);
    if(rightBase){
      const separation=leftBase?Math.abs(rightBase.mesh.position.x-leftBase.mesh.position.x):1;
      const weight=THREE.MathUtils.smoothstep(separation,.004,this.metrics.width);
      if(weight>.02)writeShadow(rightBase,.11,weight);
    }
    if(pileBottom){
      const near=1-THREE.MathUtils.smoothstep(pileBottom.mesh.position.y,.004,.018);
      if(near>.02)writeShadow(pileBottom,this.table?.stack.yaw??.22,near);
    }
    this.cardContactShadows.count=shadowCount;
    if(shadowCount)this.cardContactShadows.instanceMatrix.needsUpdate=true;

    if(this.turnTest){
      if(this.deckBatch)this.deckBatch.mesh.visible=false;
      for(const c of this.cards)c.mesh.visible=c===this.turnTest.card;
      const testCard=this.turnTest.card;
      shadowCount=0;
      writeShadow(testCard,0,cardContactShrink(testCard.mesh.position.y-cardSurfaceY(this.metrics.thickness)));
      this.cardContactShadows.count=shadowCount;
      this.cardContactShadows.instanceMatrix.needsUpdate=true;
    }else this.deckBatch?.sync(this.cards);
    // 9. Render frame via TSL PostProcessing (SSR/GTAO/Bloom) or direct WebGPU AgX
    this.refreshShadows(now);
    try {
      this.renderFrame();
      if((this.tableTurn && this.tableTurn.time>=TURN.end)||this.gustOver())this.finishTableTurn();
      this.publishQuality();
    } catch (error) {
      this.animFrameRunning=false;
      this.contextLost=true;
      this.callbacks.onRenderFailure?.(error);
      return;
    }

    // DOM-visible, non-sensitive render markers for the screenshot/QA tool.
    // Publish only after a frame succeeds, not when the deal ledger changes.
    const ds=this.container.dataset;
    const placed=String(placedCount),revealed=String(revealedSettled);
    if(ds.placedCards!==placed)ds.placedCards=placed;
    if(ds.revealedCards!==revealed)ds.revealedCards=revealed;

    // 9. FPS telemetry
    this.callbacks.onGestureFrame?.(phase,this.renderer.domElement.width*this.renderer.domElement.height);
    this.callbacks.onFrame?.(elapsed);
    if(document.hidden||elapsed>1){this.fpsFrames=this.fpsAccum=0;return}
    this.fpsFrames += 1;
    this.fpsAccum += elapsed;
    if (this.fpsAccum >= 0.5) {
      const fps = Math.round(this.fpsFrames / this.fpsAccum);
      if(this.compactProfile&&this.quality==='balanced'){
        this.painted?.setStillRain(this.rainBudget.sample(fps));
        if(this.budget.sample(fps))this.resizeQuality();
      }
      this.callbacks.onFpsUpdate?.(fps, this.backendLabel);
      this.fpsFrames = 0;
      this.fpsAccum = 0;
    }
  }

  private releaseFronts(): void {
    this.frontGeneration++;
    this.pendingFronts.clear();
    for(const cache of [this.frontTextureCache,this.diskFrontCache]){
      for(const set of cache.values()){
        set.albedo.dispose();set.normal.dispose();set.orm.dispose();
      }
      cache.clear();
    }
  }

  public dispose(): void {
    this.cancelPullIn();
    
    this.alive = false;
    if(this.animFrameRunning)this.renderer?.setAnimationLoop(null);
    this.animFrameRunning = false;
    this.resizeObserver?.disconnect();
    for(const c of this.cards)for(const mat of new Set(c.mesh.material as THREE.Material[]))mat.dispose();
    this.cards=[];
    this.deckBatch?.dispose();
    this.cardGeometry?.dispose();
    this.reversedGeometry?.dispose();
    this.edgeMaterial?.dispose();
    this.releaseFronts();
    for (const set of this.backTexturesByDeck.values()) {
      set.albedo.dispose();set.normal.dispose();set.orm.dispose();
    }
    this.backTexturesByDeck.clear();
    this.painted?.disposeRain();
    this.paper?.geometry.dispose();this.paper?.material.dispose();
    this.grains?.geometry.dispose();this.grains?.material.dispose();this.grains?.dispose();
    this.whitePigeon?.disposeContact();
    if(this.cardContactShadows){
      this.cardContactShadows.geometry.dispose();
      const mat=this.cardContactShadows.material as THREE.MeshBasicNodeMaterial;
      mat.map?.dispose();mat.dispose();this.cardContactShadows.dispose();
    }
    this.releaseEffects();
    this.renderer?.dispose();
  }
}
export {softwareTurn} from './SoftwareTurn.ts';
