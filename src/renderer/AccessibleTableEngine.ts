/**
 * DOM compatibility renderer. No WebGPU, WebGL, canvas or hardware GPU required.
 * The same strict ledger, card callbacks and narrative drive both renderers.
 */
import type {Mood} from '../audio/SquikyCall.ts';
import type { DeckMetadata, DrawnCard, GrandTableauRelations, SpreadDefinition } from '../data/schema.ts';
import type { DeckDealLedger, PreparedCard } from '../engine/divination/RitualEntropyEngine.ts';
import type { MysticAudioEngine } from '../audio/MysticAudioEngine.ts';
import { buildFlatCardFace, drawDeckBack } from './CardCanvasArt.ts';
import { loadArtworkCatalog } from './ArtworkAssets.ts';
import type { CameraPreset, EngineCallbacks, QualityPreset } from './MysticSceneEngine.ts';

type Mode = 'intro' | 'draw' | 'reveal';
type Placed = { prepared: PreparedCard; revealed: boolean };

export class AccessibleTableEngine {
  private ledger: DeckDealLedger | null = null;
  private spread: SpreadDefinition | null = null;
  private placement: (Placed|undefined)[] = [];
  private get placedCount():number{return this.placement.filter(Boolean).length;}
  private mode: Mode = 'intro';
  private selected: number | null = null;
  private revision = 0;
  private macro = false;
  private faces = new Map<string, string>();
  private backs = new Map<string,string>();
  private root = document.createElement('section');
  private fan = document.createElement('div');
  private table = document.createElement('div');
  private stack = document.createElement('div');
  private inspect = document.createElement('div');
  private count = document.createElement('span');

  constructor(private container: HTMLElement, private audio: MysticAudioEngine, private callbacks: EngineCallbacks) {}

  async init(): Promise<void> {
    this.root.className = 'lite-scene';
    this.root.setAttribute('aria-label', 'Table de tirage en mode compatibilité');
    const status = document.createElement('div'); status.className = 'lite-status';
    const url=new URL(location.href);
    const illustrated=url.searchParams.get('decor')==='illustre';
    status.textContent = illustrated?'':'Mode compatibilité · 2D';
    const retry = document.createElement('button'); retry.type='button'; retry.textContent=illustrated?'Ouvrir en 3D':'Réessayer la 3D';
    retry.addEventListener('click',()=>{
      if(!illustrated){location.reload();return;}
      url.searchParams.delete('decor');
      location.assign(url.href);
    });
    status.append(retry);
    this.fan.className = 'lite-fan'; this.fan.setAttribute('aria-label','Cartes disponibles');
    this.stack.className='lite-stack';this.stack.setAttribute('aria-hidden','true');
    this.table.className = 'lite-spread'; this.table.setAttribute('aria-label','Cartes du tirage');
    this.inspect.className = 'lite-inspection'; this.inspect.hidden = true;
    this.count.className='lite-count';
    this.root.append(status,this.table,this.stack,this.fan,this.count,this.inspect);
    this.container.replaceChildren(this.root);
    this.container.dataset.renderBackend = 'DOM';
    this.container.setAttribute('aria-label','Table de tirage en mode compatibilité 2D');
    // Optional illustrations must not delay the accessible game's first frame.
    void loadArtworkCatalog(true).then(art => {
      for(const [id,source] of art.cards) this.faces.set(id,`${source.prefix}_albedo.${source.extension}`);
      if (this.placement.some(p => p?.revealed)) this.render();
    });
    this.callbacks.onFpsUpdate?.(0,'DOM');
    this.render();
  }

  configureDeckVisuals(meta: DeckMetadata): void {
    this.root.dataset.deck=meta.deckId;
    if(meta.deckId==='belline'||meta.deckId==='marseille'||meta.deckId==='lenormand'){
      try{
        let url=meta.deckId==='belline'?'/oracle-art/quill_albedo.webp':this.backs.get(meta.deckId);
        if(!url){url=drawDeckBack(meta.deckId).albedo.toDataURL('image/webp',.88);this.backs.set(meta.deckId,url);}
        this.root.style.setProperty('--lite-back-art',`url("${url}")`);
      }catch{this.root.style.removeProperty('--lite-back-art')}
    }
  }
  setQuality(_q: QualityPreset): void {}
  setCameraPreset(_p: CameraPreset): void {}
  showGrandTableauRelations3D(_r?: GrandTableauRelations): void {}

  loadPreparedDeck(ledger: DeckDealLedger, spread: SpreadDefinition): void {
    this.revision++;
    this.ledger=ledger; this.spread=spread; this.placement=[]; this.selected=null; this.macro=false;
    this.render();
  }

  restore(ledger:DeckDealLedger,spread:SpreadDefinition,drawn:DrawnCard[],revealed:Set<number>):void{
    this.loadPreparedDeck(ledger,spread);
    for(const d of drawn)this.placement[d.slotIndex]={
      prepared:{card:d.card,orientation:d.orientation},revealed:revealed.has(d.slotIndex),
    };
    this.render();
  }

  setStoryCameraMode(mode:Mode|'synthesis'):void {
    this.root.dataset.closing=String(mode==='synthesis');
    this.mode=mode==='synthesis'?'reveal':mode; this.render();
  }
  playShuffleAnimation():void { this.animateFan(); }
  playCutAnimation():void { this.animateFan(); }
  syncRemainingOrderFromLedger():void { this.render(); }
  triggerPigeonGreeting(mood:Mood='song'):void { this.audio.playPigeonCoo(undefined,mood); }

  private animateFan():void{
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
      this.fan.animate([{opacity:.55,transform:'translateY(3px)'},{opacity:1,transform:'none'}],{duration:270});
  }

  drawCardWithSquiky():boolean {return this.drawCardIntoNextSlot();}
  isPigeonDelivering():boolean {return false;}
  finishPigeonDeal():void {}
  drawCardIntoNextSlot(cardId?:string):boolean {
    if(!this.ledger||!this.spread||this.mode!=='draw'||!this.ledger.getRemainingCount())return false;
    const count=this.placedCount;
    if(this.spread.cardCount>0&&count>=this.spread.cardCount)return false;
    const slot=count;
    if(cardId&&!this.ledger.isCardStillAvailable(cardId))return false;
    const prepared=this.ledger.dealCard(slot,cardId);
    this.placement[slot]={prepared,revealed:false};this.audio.playCardSlide();
    this.render();this.callbacks.onCardDrawn(slot,prepared);
    if(this.spread.cardCount>0&&this.spread.cardCount<13&&this.placedCount===this.spread.cardCount)this.callbacks.onSpreadSettled?.();
    return true;
  }

  private reveal(index:number):boolean {
    const placed=this.placement[index];
    if(this.mode!=='reveal'||!placed||placed.revealed)return false;
    placed.revealed=true;this.selected=index;
    this.audio.playCardFlip(undefined,placed.prepared.card.id==='belline_00');
    this.render();this.callbacks.onCardRevealed(index,placed.prepared);return true;
  }
  revealNextPlacedCard():boolean {
    return this.reveal(this.placement.findIndex(p=>p&&!p.revealed));
  }
  revealAllPlaced():void {
    const revision=this.revision;
    this.audio.playWingClap();
    this.placement.forEach((p,i)=>{
      if(p&&!p.revealed)setTimeout(()=>{if(revision===this.revision)this.reveal(i)},i*100);
    });
  }
  selectCardBySlot(index:number|null):void {this.selected=index;this.updateSelection();}
  inspectCardBySlot(index:number):void{
    if(this.mode!=='reveal'||!this.placement[index]?.revealed)return;
    this.macro=true;this.selected=index;this.render();
    this.callbacks.onCardInspected(index,this.placement[index]!.prepared);
  }
  exitMacroInspection():void{this.macro=false;this.render();}

  private cardFace(prepared:PreparedCard):HTMLElement {
    const card=prepared.card;
    const face=document.createElement('span');face.className='lite-face';
    let art=this.faces.get(card.id);
    if(!art){
      try{
        const original=buildFlatCardFace(card);
        const reduced=document.createElement('canvas');reduced.width=240;
        reduced.height=Math.round(original.height*240/original.width);
        const ctx=reduced.getContext('2d');
        if(ctx){
          ctx.drawImage(original,0,0,reduced.width,reduced.height);
          art=reduced.toDataURL('image/webp',.88);this.faces.set(card.id,art);
        }
      }catch{/* A text face is still playable if Canvas2D is forbidden. */}
    }
    if(art){
      const img=document.createElement('img');img.src=art;img.alt='';img.loading='lazy';if(art.startsWith('/oracle-art/'))img.classList.add('illustrated-art');if(prepared.orientation==='reversed')img.classList.add('reverse-art');
      img.addEventListener('error',()=>img.remove());face.append(img);
    }
    const numeral=document.createElement('small');numeral.textContent=card.displayNumeral;
    const title=document.createElement('strong');title.textContent=card.nameFr;
    const detail=document.createElement('small');detail.textContent=prepared.orientation==='reversed'?'Renversée':card.groupOrSuit??'';
    const ornament=document.createElement('i');ornament.textContent='✦';ornament.setAttribute('aria-hidden','true');
    face.append(numeral,ornament,title,detail);
    return face;
  }

  private updateSelection():void{
    this.table.querySelectorAll<HTMLButtonElement>('[data-slot]').forEach(btn=>{
      const active=Number(btn.dataset.slot)===this.selected;
      btn.classList.toggle('selected',active);btn.setAttribute('aria-pressed',String(active));
    });
  }

  private render():void{
    this.root.dataset.mode=this.mode;
    this.root.dataset.macro=String(this.macro);
    this.root.dataset.spread=this.spread?.id??'box_of_nine';
    const slots=Math.max(this.spread?.cardCount??0,this.placement.length);
    const total=slots||Math.min(3,this.ledger?.getRemainingCount()??0);
    const columns=this.spread?.id==='box_of_nine'||total===3?3:this.spread?.id==='grand_tableau'?9:Math.min(6,Math.max(1,Math.ceil(Math.sqrt(total))));
    this.table.style.setProperty('--lite-cols',String(columns));
    this.table.style.setProperty('--lite-rows',String(Math.max(1,Math.ceil(total/columns))));
    this.table.replaceChildren();
    for(let i=0;i<total;i++){
      const p=this.placement[i], label=this.spread?.slots[i]?.labelFr??`Carte ${i+1}`;
      const btn=document.createElement('button');btn.type='button';btn.className='lite-card';btn.dataset.slot=String(i);
      const plate=document.createElement('span');plate.className='lite-card-visual';
      if(!p){
        btn.classList.add('empty');btn.disabled=true;plate.textContent=String(i+1);
        btn.setAttribute('aria-label',`Emplacement ${i+1} : ${label}`);
      }else if(!p.revealed){
        btn.classList.add('back');btn.disabled=this.mode!=='reveal';btn.setAttribute('aria-label',`Retourner la carte ${i+1} : ${label}`);
        plate.textContent='✧';btn.addEventListener('click',()=>this.reveal(i));
      }else{
        btn.classList.add('revealed');plate.append(this.cardFace(p.prepared));
        btn.setAttribute('aria-label',`${i+1} : ${p.prepared.card.nameFr}, ${label}`);
        btn.addEventListener('click',()=>{
          if(this.root.dataset.closing==='true'){
            this.inspectCardBySlot(i);
            return;
          }
          this.selectCardBySlot(i);this.callbacks.onCardSelected?.(i,p.prepared);
          if(matchMedia('(pointer:coarse), (orientation:landscape) and (max-height:540px)').matches)this.inspectCardBySlot(i);
        });
        btn.addEventListener('dblclick',()=>{if(!this.macro)this.inspectCardBySlot(i)});
      }
      btn.append(plate);this.table.append(btn);
    }
    this.updateSelection();
    const scroll=this.fan.scrollLeft;
    this.fan.replaceChildren();
    const remaining=this.ledger?.getRemainingSnapshot()??[];
    remaining.forEach((p,i)=>{
      const btn=document.createElement('button');btn.type='button';btn.className='lite-card back';
      btn.disabled=this.mode!=='draw';btn.setAttribute('aria-label',`Choisir la carte ${i+1} du paquet`);
      btn.textContent='✧';btn.addEventListener('click',()=>this.drawCardIntoNextSlot(p.card.id));this.fan.append(btn);
    });
    this.fan.scrollLeft=scroll;
    this.count.textContent=this.spread?.cardCount===1?'':`${remaining.length} cartes · ${this.placedCount} posées`;
    this.inspect.hidden=!this.macro;
    this.inspect.replaceChildren();
    if(this.macro&&this.selected!==null&&this.placement[this.selected]){
      const p=this.placement[this.selected]!.prepared;
      this.inspect.setAttribute('aria-label','Carte agrandie : '+p.card.nameFr);
      this.inspect.append(this.cardFace(p));
    }
    this.container.dataset.placedCards=String(this.placedCount);
    this.container.dataset.revealedCards=String(this.placement.filter(p=>p?.revealed).length);
  }
}
