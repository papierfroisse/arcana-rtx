import {nestStage,nestUrl,papers} from './storage/Nest.ts';
/**
 * ARCANA RTX — Narrative Game Entry Point ("La Colombe de Rhosgobel")
 * Clean video-game story flow guided step-by-step by the Animated 3D White Pigeon Oracle:
 *   welcome (choose deck) -> choose_spread -> ask_question -> ritual_shuffle ->
 *   draw_cards (compact banner, >86% open 3D table!) -> reveal_guide (card-by-card explanation!) ->
 *   synthesis (complete reading, Grimoire & French read-aloud).
 * All technical settings (Camera, Quality RTX, Journal, Immersion) stay cleanly tucked in the ⚙ Menu!
 */
import {summarizeFrames} from './renderer/QualityPolicy.ts';
import {dailyCard,reactionFor} from './engine/DailyCard.ts';
import bellineJson from './data/decks/belline.json';
import lenormandJson from './data/decks/lenormand.json';
import marseilleJson from './data/decks/marseille.json';
import type {
  DeckId,
  DrawnCard,
  OfficialDeckFile,
  ReadingAnalysisReport,
  SpreadId,
} from './data/schema.ts';
import {
  createRitualDeal,
  globalRitualEntropyPool,
  type DeckDealLedger,
} from './engine/divination/CryptoShuffler.ts';
import { getSpreadById, SPREAD_CATALOG } from './engine/divination/SpreadDefinitions.ts';
import { analyzeReading } from './engine/divination/EsotericAnalyzer.ts';
import { composeSeerReading } from './engine/SeerNarratorLocal.ts';
import {
  getAskQuestionSpeech,
  getCardRevealSpeech,
  getChooseSpreadSpeech,
  getDrawPromptSpeech,
  getReadyToRevealSpeech,
  getRitualShuffleSpeech,
  getWelcomeSpeech,
  isOracleSpeaking,
  speakOracleFrench,
  stopOracleSpeech,
  type PigeonSpeech,
  type StoryStep,
} from './engine/PigeonStoryGuide.ts';
import { MysticAudioEngine } from './audio/MysticAudioEngine.ts';
import { GraphicsUnavailableError, chooseGraphics, launchGraphics, canAttempt3D } from './renderer/GraphicsSupport.ts';
import { AccessibleTableEngine } from './renderer/AccessibleTableEngine.ts';
import { cardReadingSections } from './ui/ReadingContent.ts';
import { faceOf, loadReadings } from './engine/CardVoice.ts';
import type {
  MysticSceneEngine,
  EngineCallbacks,
  CameraPreset,
  QualityPreset,
} from './renderer/MysticSceneEngine.ts';
import {
  deleteJournalReading,
  listJournalReadings,
  saveReadingToJournal,
} from './storage/ReadingJournal.ts';

const AVAILABLE_DECKS: Partial<Record<DeckId, OfficialDeckFile>> = {
  belline: bellineJson as unknown as OfficialDeckFile,
  marseille: marseilleJson as unknown as OfficialDeckFile,
  lenormand: lenormandJson as unknown as OfficialDeckFile,
};

const DECK_SHORT: Record<DeckId, string> = {
  belline: 'Belline',
  marseille: 'Marseille',
  lenormand: 'Lenormand',
  rws: 'Rider-Waite',
  thoth: 'Thoth',
  oracle_ge: 'Oracle Gé',
};

const SPREAD_SHORT: Record<SpreadId, string> = {
  daily_single: '1 carte',
  three_cards: '3 Lames',
  french_cross: 'Croix · 5',
  oracle_ge_six: '6 Lames',
  horseshoe_pyramid: 'Fer à Cheval · 7',
  box_of_nine: 'Carré · 9',
  celtic_cross: 'Croix Celtique · 10',
  astrological_wheel: 'Roue Astro · 13',
  grand_tableau: 'Grand Tableau · 36',
  free_table: 'Table Libre · ∞',
};

// Core DOM Elements
const viewportEl = document.getElementById('viewport')!;
const btnHomePill = document.getElementById('btn-home-pill')!;
const stepDotsEl = document.getElementById('step-dots')!;
const sessionChipEl = document.getElementById('session-chip')!;
const btnAudio = document.getElementById('btn-audio')!;
const btnSettings = document.getElementById('btn-settings')!;
const techBadgeEl = document.getElementById('tech-badge')!;

// Pigeon Story Stage Elements
const cardFloatTagEl = document.getElementById('card-float-tag')!;
const cardFloatNameEl = document.getElementById('card-float-name')!;
const cardFloatSubEl = document.getElementById('card-float-sub')!;
const pigeonStageEl = document.getElementById('pigeon-stage')!;
const pigeonAvatarEl = document.getElementById('pigeon-avatar')!;
const pigeonKickerEl = document.getElementById('pigeon-kicker')!;
const pigeonHeadingEl = document.getElementById('pigeon-heading')!;
const pigeonMiniTabsEl = document.getElementById('pigeon-mini-tabs')!;
const pigeonTextEl = document.getElementById('pigeon-text')!;
const pigeonSubtextEl = document.getElementById('pigeon-subtext')!;
const pigeonActionsEl = document.getElementById('pigeon-actions')!;
const btnStepBack = document.getElementById('btn-step-back')!;
const btnSpeak = document.getElementById('btn-speak')!;
const btnToggleFold = document.getElementById('btn-toggle-fold')!;

// Macro Inspection Bar
const macroBarEl = document.getElementById('macro-bar')!;
const readingTitleEl = document.getElementById('reading-title')!;
const readingMetaEl = document.getElementById('reading-meta')!;
const readingContentEl = document.getElementById('reading-content')!;
const btnMacroSpeak = document.getElementById('btn-macro-speak')!;
const gameTopbar = document.getElementById('game-topbar')!;
const btnMacroExit = document.getElementById('btn-macro-exit')!;
const btnMacroPrev = document.getElementById('btn-macro-prev') as HTMLButtonElement;
const btnMacroNext = document.getElementById('btn-macro-next') as HTMLButtonElement;

// Dialogs
const settingsDialog = document.getElementById('settings-dialog') as HTMLDialogElement;
const spreadPickerDialog = document.getElementById('spread-picker-dialog') as HTMLDialogElement;
const spreadGridEl = document.getElementById('spread-grid')!;
const grimoireDialog = document.getElementById('grimoire-panel') as HTMLDialogElement;
const grimoireCloseBtn = document.getElementById('grimoire-close')!;
const grimoireTitleEl = document.getElementById('grimoire-title')!;
const grimoireTabsEl = document.getElementById('grimoire-tabs')!;
const grimoireBodyEl = document.getElementById('grimoire-body')!;
const journalDialog = document.getElementById('journal-dialog') as HTMLDialogElement;
const journalListEl = document.getElementById('journal-list')!;
const btnExitImmersion = document.getElementById('btn-exit-immersion')!;

type GrimoireSubTab = 'climat' | 'lames' | 'synergies' | 'conseil';

// Game State
const audio = new MysticAudioEngine();
// Her voice comes in quietly after the first image, before any tap needs it.
setTimeout(() => audio.preloadBird(), 1500);
for(const type of ['pointerup','keydown'])document.addEventListener(type,()=>audio.wake(),{capture:true,passive:true});
let storyStep: StoryStep = 'welcome';
let activeDeckId: DeckId = 'belline';
let pickerDeckId: DeckId = activeDeckId;
let readingId = '';
let journalSave: Promise<boolean> | null = null;
const pendingJournalWrites = new Set<Promise<boolean>>();
let journalStatus: 'idle' | 'saving' | 'saved' | 'failed' = 'idle';
const DEFAULT_SPREAD: SpreadId = 'box_of_nine';
let activeSpreadId: SpreadId = DEFAULT_SPREAD;
let userQuestion = '';
/** Grand Tableau: the card that stands for the player, 28 L’Homme or 29 La Femme. */
let playerCard: 28 | 29 = 28;
try { if (localStorage.getItem('squiky-player-card') === '29') playerCard = 29; } catch { /* Private browsing */ }
let dealLedger: DeckDealLedger | null = null;
let drawnCards: DrawnCard[] = [];
let drawRevision = 0;
let guidedDrawRevision = -1;
let revealedSlots = new Set<number>();
let latestReport: ReadingAnalysisReport | null = null;
let lastExplainedSlot: number | null = null;
let selectedSlotForSheet: number | null = null;
let activeGrimoireMode: 'reading' | 'card' = 'reading';
let activeGrimoireSubTab: GrimoireSubTab = 'climat';

let inMacroMode = false;
let dialogueFolded = false;
let currentSpeechText = '';

function getDeck(id: DeckId): OfficialDeckFile {
  return AVAILABLE_DECKS[id] ?? AVAILABLE_DECKS.belline!;
}
function getActiveDeck(): OfficialDeckFile { return getDeck(activeDeckId); }

/** French spacing: a colon or question mark never starts a line. */
const glue=(text:string)=>text.replace(/ ([:;?!»—])/g,'\u00a0$1').replace(/« /g,'«\u00a0');
function escapeHtml(text: string): string {
  return glue(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function buildSpreadMiniSvg(spreadId: SpreadId, mini = false): string {
  const spread = SPREAD_CATALOG[spreadId];
  const vw = 200;
  const vh = 78;
  const cls = mini ? 'spread-diagram-mini' : 'spread-diagram';
  if (spread.slots.length === 0) {
    const rects = [
      [42, 22, -10],
      [78, 18, 4],
      [114, 24, -4],
      [148, 20, 12],
    ];
    return `<svg class="${cls}" viewBox="0 0 ${vw} ${vh}" aria-hidden="true">${rects
      .map(
        ([x, y, rot]) =>
          `<rect x="${x - 8}" y="${y}" width="16" height="26" rx="2" fill="rgba(228,188,98,0.24)" stroke="#e4bc62" stroke-width="1.3" transform="rotate(${rot} ${x} ${y + 13})"/>`,
      )
      .join('')}</svg>`;
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const s of spread.slots) {
    minX = Math.min(minX, s.position3D[0]);
    maxX = Math.max(maxX, s.position3D[0]);
    minZ = Math.min(minZ, s.position3D[2]);
    maxZ = Math.max(maxZ, s.position3D[2]);
  }
  const spanX = Math.max(0.18, maxX - minX);
  const spanZ = Math.max(0.18, maxZ - minZ);
  const scale = Math.min((vw - 44) / spanX, (vh - 26) / spanZ);
  const cw = spread.cardCount >= 36 ? 9 : spread.cardCount >= 10 ? 11 : 16;
  const ch = spread.cardCount >= 36 ? 13 : spread.cardCount >= 10 ? 17 : 25;

  const shapes = spread.slots
    .map((s) => {
      const cx = vw / 2 + (s.position3D[0] - (minX + maxX) / 2) * scale;
      const cy = vh / 2 + (s.position3D[2] - (minZ + maxZ) / 2) * scale;
      const deg = Math.round((s.rotationYRad * 180) / Math.PI);
      const fill = s.isComputedSynthesis ? 'rgba(90,154,255,0.42)' : 'rgba(228,188,98,0.26)';
      return `<rect x="${(cx - cw / 2).toFixed(1)}" y="${(cy - ch / 2).toFixed(1)}" width="${cw}" height="${ch}" rx="2" fill="${fill}" stroke="#e4bc62" stroke-width="1.2" transform="rotate(${deg} ${cx.toFixed(1)} ${cy.toFixed(1)})"/>`;
    })
    .join('');

  return `<svg class="${cls}" viewBox="0 0 ${vw} ${vh}" aria-hidden="true">${shapes}</svg>`;
}

// ================= COMPACT TABBED GRIMOIRE MINI-CARD =================
function syncGrimoireTabs(): void {
  const tabs: Array<{ id: GrimoireSubTab; label: string }> =
    activeGrimoireMode === 'card'
      ? [
          { id: 'climat', label: 'Essentiel' },
          { id: 'lames', label: 'Domaines' },
          { id: 'synergies', label: 'Symboles' },
          { id: 'conseil', label: 'Repères' },
        ]
      : [
          { id: 'climat', label: 'Climat' },
          { id: 'lames', label: 'Lames' },
          { id: 'synergies', label: 'Liens' },
          { id: 'conseil', label: 'Conseil' },
        ];

  grimoireTabsEl.innerHTML = tabs
    .map(
      (t) =>
        `<button type="button" class="tab-btn ${activeGrimoireSubTab === t.id ? 'active' : ''}" data-gtab="${t.id}" role="tab" aria-selected="${activeGrimoireSubTab === t.id}">${t.label}</button>`,
    )
    .join('');

  for (const btn of grimoireTabsEl.querySelectorAll<HTMLButtonElement>('[data-gtab]')) {
    btn.addEventListener('click', () => {
      activeGrimoireSubTab = btn.dataset.gtab as GrimoireSubTab;
      syncGrimoireTabs();
      renderGrimoire();
    });
  }
}

function openGrimoire(mode?: 'reading' | 'card'): void {
  if (mode) {
    activeGrimoireMode = mode;
    activeGrimoireSubTab = 'climat';
  }
  syncGrimoireTabs();
  if (!grimoireDialog.open) grimoireDialog.showModal();
  renderGrimoire();
}

function closeGrimoire(): void {
  grimoireDialog.close();
}

function renderGrimoire(): void {
  grimoireBodyEl.scrollTop = 0;

  if (activeGrimoireMode === 'card') {
    const entry = drawnCards.find((d) => d.slotIndex === selectedSlotForSheet);
    grimoireTitleEl.textContent = entry ? entry.card.nameFr : 'Fiche Carte';
    if (!entry) {
      grimoireBodyEl.innerHTML =
        '<p class="empty-hint">Touche une carte révélée sur la table pour afficher ses détails.</p>';
      return;
    }
    const c = entry.card;
    const face = faceOf(entry);
    const isBlue = c.id === 'belline_00';

    if (activeGrimoireSubTab === 'climat') {
      grimoireBodyEl.innerHTML = `
        <div class="pill-row">
          <span class="pill ${isBlue ? 'pill-blue' : ''}">${escapeHtml(c.displayNumeral ? `n°${c.displayNumeral}` : 'Talisman')}</span>
          <span class="pill">${escapeHtml(c.groupOrSuit ?? 'Protection Suprême')}</span>
          <span class="pill">${escapeHtml(entry.orientation === 'reversed' ? 'Renversée' : 'Droite')}</span>
        </div>
        <p>${escapeHtml(face.sense)}</p>
        <div class="domain-box"><b>Conseil</b>${escapeHtml(face.advice)}</div>
      `;
    } else if (activeGrimoireSubTab === 'lames') {
      grimoireBodyEl.innerHTML = `
        <div class="domain-grid">
          ${[['Amour', face.love], ['Travail', face.work], ['Argent', face.money], ['Santé', face.health]]
            .filter(([, text]) => text)
            .map(([title, text]) => `<div class="domain-box"><b>${title}</b>${escapeHtml(text!)}</div>`)
            .join('')}
        </div>
      `;
    } else if (activeGrimoireSubTab === 'synergies') {
      grimoireBodyEl.innerHTML = `
        <p>${escapeHtml(c.visualSymbolism.summary)}</p>
        <ul>
          ${c.visualSymbolism.keySymbols
            .map((s) => `<li><strong>${escapeHtml(s.symbol)}</strong> : ${escapeHtml(s.meaning)}</li>`)
            .join('')}
        </ul>
      `;
    } else {
      grimoireBodyEl.innerHTML = `
        <div class="domain-grid">
          <div class="domain-box"><b>Planète / Repère</b>${escapeHtml(c.correspondences.planetOrSign ?? 'Hors planète')}</div>
          <div class="domain-box"><b>Numérologie</b>${escapeHtml(c.correspondences.numerology)}</div>
        </div>
      `;
    }
    return;
  }

  grimoireTitleEl.textContent = 'Synthèse du Tirage';
  if (!latestReport || revealedSlots.size === 0) {
    grimoireBodyEl.innerHTML =
      '<p class="empty-hint">Retourne au moins une carte pour lire le tirage.</p>';
    return;
  }

  const narrative = composeSeerReading(latestReport);
  const bm = latestReport.bellineMetrics;
  const telemetry = dealLedger?.telemetry;

  if (activeGrimoireSubTab === 'climat') {
    grimoireBodyEl.innerHTML = `
      <div class="pill-row">
        ${bm?.hasCarteBleue ? '<span class="pill pill-blue">✦ Carte Bleue</span>' : ''}
        ${bm?.dominantPlanet ? `<span class="pill">${escapeHtml(bm.dominantPlanet)}</span>` : ''}
        <span class="pill">Climat : ${escapeHtml(latestReport.polaritySummary.overallClimate)}</span>
      </div>
      <p>${escapeHtml(narrative.act1Opening).replaceAll('**', '')}</p>
    `;
  } else if (activeGrimoireSubTab === 'lames') {
    grimoireBodyEl.innerHTML = narrative.act2CardInsights
      .map(
        (item) => `
        <button type="button" class="card-summary-btn" data-inspect-slot="${item.slotIndex}">
          <strong>${escapeHtml(item.heading)}</strong>
          <span>${escapeHtml(item.body)}</span>
        </button>
      `,
      )
      .join('');
    for (const btn of grimoireBodyEl.querySelectorAll<HTMLButtonElement>('[data-inspect-slot]')) {
      btn.addEventListener('click', () => {
        const slot = Number(btn.dataset.inspectSlot);
        sceneEngine.selectCardBySlot(slot);
        lastExplainedSlot = slot;
        selectedSlotForSheet = slot;
        closeGrimoire();
        setStoryStep('reveal_guide');
      });
    }
  } else if (activeGrimoireSubTab === 'synergies') {
    grimoireBodyEl.innerHTML = `
      <ul>
        ${narrative.act3Synergies.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}
      </ul>
    `;
  } else {
    const entropyBanner = telemetry
      ? `<div class="domain-box" style="margin-top:8px;">
          Chaque carte ne sort qu’une fois. Même Squiky ne sait pas laquelle vient.
        </div>`
      : '';
    grimoireBodyEl.innerHTML = `
      <p>${escapeHtml(narrative.act4Synthesis)}</p>
      ${entropyBanner}
    `;
  }
}

// ================= CORE 3D SESSION ENGINE =================
function syncCameraPills(active: CameraPreset): void {
  for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-cam]')) {
    btn.classList.toggle('active', btn.dataset.cam === active);
  }
}

function setQualityMode(q: QualityPreset): void {
  sceneEngine.setQuality(q);
}

const measure=document.querySelector<HTMLButtonElement>('#measure-frames')!;
const report=document.getElementById('frame-result')!;
let sample:number[]|null=null;
let start=0;
function resetSample(){
  sample=null;
  measure.textContent='Mesurer la fluidité · 30 s';
}
measure.onclick=()=>{
  if(sample){resetSample();report.textContent='Mesure annulée.';return}
  sample=[];start=performance.now();
  report.textContent='Mesure en cours. Reviens ici après le mélange.';
  measure.textContent='Annuler la mesure';
  document.querySelector<HTMLDialogElement>('#settings-dialog')!.close();
};
document.addEventListener('visibilitychange',()=>{
  audio.setAway(document.hidden);
  if(sample&&document.hidden){resetSample();report.textContent='Mesure interrompue en arrière-plan.'}
});
function showQuality(q:QualityPreset|null,message:string){
  measure.disabled=!q;
  if(!q){resetSample();report.textContent=''}
  document.getElementById('quality-detail')!.textContent=message;
  for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-pick-quality]')) {
    btn.classList.toggle('active', btn.dataset.pickQuality === q);
    btn.setAttribute('aria-pressed',String(btn.dataset.pickQuality===q));
  }
}

/** First card of a « Tout révéler » still under way. */
let batchFirst:number|null=null;
let todayReading:ReturnType<typeof dailyCard>|null=null;

function startToday():void {
  activeDeckId='belline';
  userQuestion='';
  prepareFresh3DDeal('daily_single',dailyCard(new Date()));
  setStoryStep('draw_cards');
}

function leaveToday():void {
  prepareFresh3DDeal(DEFAULT_SPREAD);
  setStoryStep('welcome');
}

function prepareFresh3DDeal(spreadId: SpreadId, today:ReturnType<typeof dailyCard>|null=null): void {
  todayReading=today;
  batchFirst=null;
  drawRevision++;
  const deck = getActiveDeck();
  let safeSpreadId = spreadId;
  if (getSpreadById(spreadId).cardCount > deck.cards.length || !getSpreadById(spreadId).compatibleDecks.includes(activeDeckId)) {
    safeSpreadId = DEFAULT_SPREAD;
  }

  activeSpreadId = safeSpreadId;
  readingId = activeDeckId + '_' + Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(16).padStart(8, '0')).join('');
  journalSave = null;
  journalStatus = 'idle';
  drawnCards = [];
  revealedSlots.clear();
  readingOffsets.clear();
  latestReport = null;
  lastExplainedSlot = null;
  selectedSlotForSheet = null;
  closeGrimoire();

  globalRitualEntropyPool.feedTextEntropy(userQuestion.trim());
  const spread = getSpreadById(safeSpreadId);

  // Only the local calendar card is available, even for a manual draw.
  dealLedger = today ? createRitualDeal(deck.cards.filter(c=>c.id===today.id),deck.meta,{
    allowReversed:false,passes:0,
  }) : createRitualDeal(deck.cards, deck.meta, {
    allowReversed: deck.meta.supportsReversed,
    reversedProbability: 0.22,
  });

  sceneEngine.configureDeckVisuals(deck.meta);
  sceneEngine.loadPreparedDeck(dealLedger, spread);
  // Squiky deals up to twelve cards from her seat; larger spreads need the view from above.
  const camera = spread.cardCount > 0 && spread.cardCount < 13 ? 'seer' : spread.recommendedCamera;
  sceneEngine.setCameraPreset(camera);
  syncCameraPills(camera);
  renderGrimoire();
}

function recomputeReadingReport(saveIfComplete: boolean): void {
  const revealedDrawn = drawnCards
    .filter((d) => revealedSlots.has(d.slotIndex))
    .sort((a, b) => a.slotIndex - b.slotIndex);

  if (revealedDrawn.length === 0) {
    latestReport = null;
    renderGrimoire();
    return;
  }

  latestReport = analyzeReading({
    readingId,
    deckId: activeDeckId,
    spreadId: activeSpreadId,
    question: userQuestion.trim(),
    drawnCards: revealedDrawn,
    lenormandSignificator: playerCard,
  });

  sceneEngine.showGrandTableauRelations3D(latestReport.lenormandMetrics?.grandTableau);
  renderGrimoire();

  const spread = getSpreadById(activeSpreadId);
  const total = spread.cardCount || drawnCards.length;
  if (!todayReading && saveIfComplete && total > 0 && revealedDrawn.length === total && !journalSave) {
    const id = readingId;
    journalStatus = 'saving';
    journalSave = saveReadingToJournal(latestReport).catch(() => false);
    const write = journalSave;
    pendingJournalWrites.add(write);
    void write.then(saved => {
      pendingJournalWrites.delete(write);
      // The player may already have started a new consultation.
      if (readingId !== id) return;
      journalStatus = saved ? 'saved' : 'failed';
      if (storyStep === 'synthesis') renderStoryStage();
    });
  }
}

const readingOffsets=new Map<number,number>();
function readingSections(entry:DrawnCard){
  const sections=cardReadingSections(entry,userQuestion);
  if(todayReading)sections.unshift({title:'Carte du jour',paragraphs:[todayReading.prompt]});
  return sections;
}

function renderCardReading(slotIndex:number):void {
  const entry=drawnCards.find(d=>d.slotIndex===slotIndex);
  if(!entry||!revealedSlots.has(slotIndex))return;
  readingTitleEl.textContent=entry.card.nameFr;
  readingMetaEl.textContent=[entry.slotLabel,entry.card.groupOrSuit,
    entry.orientation==='reversed'?'Renversée':'Droite'].filter(Boolean).join(' · ');
  const sections=readingSections(entry);
  readingContentEl.replaceChildren(...sections.map(section=>{
    const block=document.createElement('section');
    const heading=document.createElement('h3');heading.textContent=glue(section.title);block.append(heading);
    for(const text of section.paragraphs){const para=document.createElement('p');para.textContent=glue(text);block.append(para);}
    return block;
  }));
  const open=[...revealedSlots].sort((a,b)=>a-b);
  macroBarEl.classList.toggle('single-reading',open.length===1);
  document.getElementById('reading-position')!.textContent=(open.indexOf(slotIndex)+1)+' / '+open.length;
  readingContentEl.scrollTop=readingOffsets.get(slotIndex)??0;
  btnMacroPrev.disabled=neighbourReading(-1)===null;
  btnMacroNext.disabled=neighbourReading(1)===null;
}
/** Next or previous card already turned, in the order of the spread. */
function neighbourReading(step:1|-1):number|null {
  const open=[...revealedSlots].sort((a,b)=>a-b);
  return open[open.indexOf(selectedSlotForSheet??-1)+step]??null;
}
function openNeighbour(step:1|-1):void {
  const slot=inMacroMode?neighbourReading(step):null;
  if(slot===null)return;
  if(selectedSlotForSheet!==null)readingOffsets.set(selectedSlotForSheet,readingContentEl.scrollTop);
  sceneEngine.inspectCardBySlot(slot);
}

function resetReadingView():void {
  inMacroMode=false;
  delete document.body.dataset.readingView;
  gameTopbar.inert=false;
  macroBarEl.hidden=true;
  pigeonStageEl.hidden=false;
  stopOracleSpeech();
  btnMacroSpeak.textContent='Écouter';
}

/** Spreads dealt by Squiky wait for the last card to touch the cloth. */
function squikySpreadComplete(): boolean {
  const { cardCount } = getSpreadById(activeSpreadId);
  return cardCount > 0 && cardCount < 13 && drawnCards.length >= cardCount;
}
let phone:ReturnType<typeof import('./ui/PhoneReport.ts').phoneReport>|undefined;
function openSettings(){
  phone?.refresh();
  settingsDialog.showModal();
  if(phone)settingsDialog.querySelector('.settings-body')!.scrollTop=0;
}
const sceneCallbacks: EngineCallbacks = {
  onSpreadSettled: () => {
    if (squikySpreadComplete() && storyStep === 'draw_cards') {
      setStoryStep('reveal_guide');
      if(todayReading)sceneEngine.revealNextPlacedCard();
    }
  },
  onCardDrawn: (slotIndex, prepared) => {
    const spread = getSpreadById(activeSpreadId);
    const slot = spread.slots[slotIndex];
    drawnCards.push({
      slotIndex,
      slotLabel: slot ? slot.labelFr : `Carte ${slotIndex + 1}`,
      card: prepared.card,
      orientation: prepared.orientation,
    });

    if (squikySpreadComplete()) {
      if (storyStep !== 'draw_cards') setStoryStep('draw_cards');
      pigeonHeadingEl.textContent = spread.cardCount === 1 ? 'Squiky pose ta carte…' : 'Squiky pose les dernières cartes…';
      pigeonActionsEl.replaceChildren();
      if(sceneEngine.isPigeonDelivering()){
        const skip=document.createElement('button');
        skip.type='button';skip.className='btn-game';
        skip.textContent='Terminer la pose';
        skip.addEventListener('click',()=>sceneEngine.finishPigeonDeal());
        pigeonActionsEl.append(skip);
      }
      return;
    }
    if (spread.cardCount > 0 && drawnCards.length >= spread.cardCount) {
      setStoryStep('reveal_guide');
    } else if (storyStep !== 'draw_cards') {
      setStoryStep('draw_cards');
    } else {
      renderStoryStage();
    }
  },
  onCardRevealed: (slotIndex) => {
    if (switchingGraphics || storyStep !== 'reveal_guide' || !drawnCards.some(d => d.slotIndex === slotIndex) || revealedSlots.has(slotIndex)) return;
    revealedSlots.add(slotIndex);
    if(inMacroMode){recomputeReadingReport(true);renderStoryStage();return;}
    // Turned all at once, the cards are read from the first one, not from the last.
    if(batchFirst!==null&&revealedSlots.size===drawnCards.length){slotIndex=batchFirst;batchFirst=null;}
    lastExplainedSlot = slotIndex;
    selectedSlotForSheet = slotIndex;
    dialogueFolded = false;
    sceneEngine.selectCardBySlot(slotIndex);
    recomputeReadingReport(true);
    renderStoryStage();
  },
  onCardSelected: (slotIndex) => {
    lastExplainedSlot = slotIndex;
    selectedSlotForSheet = slotIndex;
    dialogueFolded = false;
    if (storyStep === 'synthesis' || storyStep === 'reveal_guide') {
      storyStep = 'reveal_guide';
      sceneEngine.setStoryCameraMode('reveal');
      renderStoryStage();
    }
  },
  onCardInspected: (slotIndex) => {
    selectedSlotForSheet = slotIndex;
    lastExplainedSlot = slotIndex;
    inMacroMode = true;
    document.body.dataset.readingView='card';
    toggleImmersion(false);
    gameTopbar.inert=true;
    stopOracleSpeech();
    btnMacroSpeak.textContent='Écouter';
    const entering=macroBarEl.hidden;
    macroBarEl.hidden=false;
    renderCardReading(slotIndex);
    cardFloatTagEl.hidden = true;
    pigeonStageEl.hidden = true;
    closeGrimoire();
    if(entering)btnMacroExit.focus({preventScroll:true});
  },
  onFloatingTagUpdate: (tag) => {
    if (!tag || inMacroMode || document.body.classList.contains('immersion')) {
      cardFloatTagEl.hidden = true;
      return;
    }
    const padX = 86;
    const clampedX = Math.max(padX, Math.min(window.innerWidth - padX, tag.x));
    const clampedY = Math.max(76, Math.min(window.innerHeight - 190, tag.y));
    cardFloatNameEl.textContent = tag.label;
    cardFloatSubEl.textContent = tag.sublabel;
    cardFloatTagEl.classList.toggle('is-blue', tag.isBlue);
    cardFloatTagEl.style.left = `${clampedX}px`;
    cardFloatTagEl.style.top = `${clampedY}px`;
    cardFloatTagEl.hidden = false;
  },
  onRenderFailure: (error) => { if(document.body.dataset.renderState==='ready')void activateCompatibilityMode(error); },
  onQuality:showQuality,
  onFrame:elapsed=>{
    if(!sample||elapsed<=0)return;
    sample.push(elapsed*1000);
    if(performance.now()-start<30000)return;
    const result=summarizeFrames(sample)!;
    report.textContent=result.fps+' FPS en moyenne · 95 % des images en '+result.p95+' ms ou moins · pauses > 100 ms : '+result.stalls;
    resetSample();
  },
  onFpsUpdate: (fps, backendLabel) => {
    techBadgeEl.textContent = backendLabel==='DOM'?'2D · Compatibilité':`${backendLabel} · ${fps} FPS`;
  },
};

type SceneController = Pick<MysticSceneEngine,
  'configureDeckVisuals'|'loadPreparedDeck'|'setCameraPreset'|'setQuality'|
  'showGrandTableauRelations3D'|'selectCardBySlot'|'setStoryCameraMode'|
  'triggerPigeonGreeting'|'playShuffleAnimation'|'syncRemainingOrderFromLedger'|'playCutAnimation'|
  'revealNextPlacedCard'|'revealAllPlaced'|'inspectCardBySlot'|'exitMacroInspection'|
  'drawCardWithSquiky'|'isPigeonDelivering'|'finishPigeonDeal'> & {drawCardIntoNextSlot():boolean;refreshFraming?():void};
let fullScene: MysticSceneEngine | null = null;
let sceneEngine: SceneController;

// ================= INTERACTIVE 7-STEP WHITE PIGEON STORY MACHINE =================
const STEP_PROGRESS_INDEX: Record<StoryStep, number> = {
  welcome: 0,
  choose_spread: 1,
  ask_question: 2,
  ritual_shuffle: 2,
  draw_cards: 3,
  reveal_guide: 4,
  synthesis: 4,
};

/** Upright phones open the closing view on the cards; the text comes on demand. */
let readingRaised = false;
const grainButton=document.getElementById('btn-grains') as HTMLButtonElement;
grainButton.onclick=()=>{
  if(fullScene?.offerGrains(()=>{grainButton.disabled=false;}))grainButton.disabled=true;
};

function setStoryStep(next: StoryStep): void {
  const welcome=next==='welcome'&&sceneEngine===fullScene;
  grainButton.hidden=!welcome;
  if(sceneEngine===fullScene)fullScene?.setWelcome(welcome);
  readingRaised = false;
  pigeonStageEl.classList.remove('reading-large');
  stopOracleSpeech();
  pigeonAvatarEl.classList.remove('speaking');
  btnSpeak.classList.remove('active');
  storyStep = next;
  dialogueFolded = false;
  if(inMacroMode)sceneEngine.exitMacroInspection();
  resetReadingView();
  if (next !== 'synthesis') {
    sceneEngine.setStoryCameraMode(next === 'reveal_guide' ? 'reveal' : next === 'draw_cards' ? 'draw' : 'intro');
  }
  renderStoryStage();
  // The close-up of the whole spread fits beside the panel: lay it out first.
  if (next === 'synthesis') sceneEngine.setStoryCameraMode('synthesis');
}

function applySpeechCard(speech: PigeonSpeech): void {
  pigeonHeadingEl.textContent = speech.title;
  pigeonTextEl.textContent = speech.text;
  if (speech.subtext) {
    pigeonSubtextEl.textContent = speech.subtext;
    pigeonSubtextEl.hidden = false;
  } else {
    pigeonSubtextEl.hidden = true;
  }
  currentSpeechText = speech.subtext ? `${speech.text} ${speech.subtext}` : speech.text;
}

function updateTopbarProgress(): void {
  const activeIdx = STEP_PROGRESS_INDEX[storyStep];
  const dots = stepDotsEl.querySelectorAll<HTMLElement>('.dot');
  dots.forEach((d, idx) => {
    d.classList.toggle('done', idx < activeIdx);
    d.classList.toggle('active', idx === activeIdx);
  });

  if (storyStep === 'welcome') {
    sessionChipEl.hidden = true;
  } else if (storyStep === 'choose_spread') {
    sessionChipEl.textContent = DECK_SHORT[activeDeckId];
    sessionChipEl.hidden = false;
  } else {
    sessionChipEl.textContent = `${DECK_SHORT[activeDeckId]} · ${SPREAD_SHORT[activeSpreadId]}`;
    sessionChipEl.hidden = false;
  }
}

function renderStoryStage(): void {
  updateTopbarProgress();
  pigeonStageEl.dataset.step = storyStep;
  const isRevealOrSynth = storyStep === 'reveal_guide' || storyStep === 'synthesis';
  pigeonStageEl.classList.toggle('compact', storyStep === 'draw_cards');
  pigeonStageEl.classList.toggle('reveal-dock', isRevealOrSynth);
  pigeonStageEl.classList.toggle('folded', isRevealOrSynth && dialogueFolded);
  btnStepBack.hidden = storyStep === 'welcome' || storyStep === 'draw_cards' || storyStep === 'reveal_guide';
  btnToggleFold.hidden = true;
  btnSpeak.hidden = storyStep === 'draw_cards' || storyStep === 'reveal_guide';
  pigeonStageEl.classList.remove('has-reading');
  pigeonStageEl.classList.toggle('cards-first', storyStep === 'synthesis' && !readingRaised);
  btnToggleFold.textContent = dialogueFolded ? '⌃' : '⌄';
  pigeonKickerEl.textContent = 'LA COLOMBE DE RHOSGOBEL';
  pigeonMiniTabsEl.hidden = true;
  pigeonMiniTabsEl.innerHTML = '';
  pigeonActionsEl.innerHTML = '';

  const deck = getActiveDeck();
  const spread = getSpreadById(activeSpreadId);

  // STEP 0: WELCOME & CHOOSE DECK
  if (storyStep === 'welcome') {
    applySpeechCard(getWelcomeSpeech());
    pigeonActionsEl.innerHTML = `
      <button type="button" class="btn-game btn-gold" id="quick-nine">Tirer neuf cartes</button>
      <div class="story-grid-3">
        <button type="button" class="story-choice featured" data-day>
          <strong data-short="Carte du jour">Carte du jour</strong>
          <span>Un instant avec Squiky dans la cabane.</span>
        </button>
        <button type="button" class="story-choice featured" data-story-deck="belline">
          <strong data-short="Belline">L’Oracle de Belline</strong>
          <span>53 lames planétaires &amp; La Carte Bleue — réponses précises.</span>
        </button>
        <button type="button" class="story-choice" data-story-deck="marseille">
          <strong data-short="Marseille">Tarot de Marseille</strong>
          <span>22 Arcanes Majeurs — grande profondeur &amp; synthèse.</span>
        </button>
        <button type="button" class="story-choice" data-story-deck="lenormand">
          <strong data-short="Lenormand">Petit Lenormand</strong>
          <span>36 lames concrètes — combinaisons directes du quotidien.</span>
        </button>
      </div>
    `;
    pigeonActionsEl.querySelector<HTMLButtonElement>('[data-day]')!.onclick=startToday;
    document.getElementById('quick-nine')!.onclick=()=>{
      activeDeckId='belline';
      userQuestion='';
      prepareFresh3DDeal('box_of_nine');
      setStoryStep('ask_question');
    };
    for (const btn of pigeonActionsEl.querySelectorAll<HTMLButtonElement>('[data-story-deck]')) {
      btn.addEventListener('click', () => {
        activeDeckId = btn.dataset.storyDeck as DeckId;
        prepareFresh3DDeal(DEFAULT_SPREAD);
        sceneEngine.triggerPigeonGreeting();
        setStoryStep('choose_spread');
      });
    }
    return;
  }

  // STEP 1: CHOOSE SPREAD (4 friendly direct cards + access to all 10 spreads!)
  if (storyStep === 'choose_spread') {
    applySpeechCard(getChooseSpreadSpeech(deck.meta.nameFr));
    const quickSpreads: Array<{ id: SpreadId; label: string; short: string; desc: string; featured?: boolean }> =
      [
        { id: DEFAULT_SPREAD, label: 'Carré de 9', short: '9 cartes', desc: 'Une carte centrale et huit influences.', featured: true },
        { id: 'three_cards', label: '3 cartes', short: '3 cartes', desc: 'Passé, présent et futur.' },
        { id: 'daily_single', label: 'Tirage à une carte', short: '1 carte', desc: 'Une carte pour ta question.' },
      ];

    pigeonActionsEl.innerHTML = `
      <div class="story-grid-2">
        ${quickSpreads
          .map(
            (qs) => `
          <button type="button" class="story-choice ${qs.featured ? 'featured' : ''}" data-story-spread="${qs.id}">
            <div class="story-choice-row">
              <strong data-short="${escapeHtml(qs.short)}">${escapeHtml(qs.label)}</strong>
              ${buildSpreadMiniSvg(qs.id, true)}
            </div>
            <span>${escapeHtml(qs.desc)}</span>
          </button>
        `,
          )
          .join('')}
        <button type="button" class="story-choice" id="btn-story-all-spreads">
          <div class="story-choice-row">
            <strong>Voir tous les tirages</strong>
          </div>
          <span>Croix Celtique, Roue Astrologique, Grand Tableau 36, Table Libre…</span>
        </button>
      </div>
    `;

    for (const btn of pigeonActionsEl.querySelectorAll<HTMLButtonElement>('[data-story-spread]')) {
      btn.addEventListener('click', () => {
        prepareFresh3DDeal(btn.dataset.storySpread as SpreadId);
        setStoryStep('ask_question');
      });
    }
    document.getElementById('btn-story-all-spreads')?.addEventListener('click', () => {
      openSpreadPicker();
    });
    return;
  }

  // STEP 2: ASK QUESTION / INTENTION
  if (storyStep === 'ask_question') {
    applySpeechCard(getAskQuestionSpeech(deck.meta.nameFr, spread.nameFr));
    pigeonActionsEl.innerHTML = `
      <input id="story-question-input" class="story-input" type="text" maxlength="180"
        value="${escapeHtml(userQuestion)}"
        aria-label="Ta question" placeholder="Écris ta question" />
      <div class="chip-row">
        <button type="button" class="quick-chip" data-q="Quelle énergie éclaire ma vie sentimentale ?">Amour</button>
        <button type="button" class="quick-chip" data-q="Comment vont évoluer mon travail et mes projets ?">Travail<span> et projets</span></button>
        <button type="button" class="quick-chip" data-q="Quel conseil précieux dois-je entendre aujourd’hui ?">Conseil<span> du moment</span></button>
      </div>
      ${activeSpreadId === 'grand_tableau' ? `<div class="chip-row player-card" role="group" aria-label="La carte qui te représente">
        <strong>Ta carte</strong>
        <button type="button" class="quick-chip" data-player="28" aria-pressed="${playerCard === 28}">L’Homme</button>
        <button type="button" class="quick-chip" data-player="29" aria-pressed="${playerCard === 29}">La Femme</button>
      </div>` : ''}
      <div class="btn-row spread-out">
        <button type="button" class="btn-game btn-ghost" id="btn-skip-q">Sans question</button>
        <button type="button" class="btn-game btn-gold" id="btn-submit-q">Mélanger<span> les cartes</span></button>
      </div>
    `;

    const qInput = document.getElementById('story-question-input') as HTMLInputElement;
    qInput.addEventListener('input', () => {
      userQuestion = qInput.value;
    });
    qInput.addEventListener('keydown', (e) => {
      globalRitualEntropyPool.feedHumanEvent(qInput.value.length, e.key.charCodeAt(0) || 0, e.keyCode);
      if (e.key === 'Enter') {
        goToRitualShuffle();
      }
    });

    for (const chip of pigeonActionsEl.querySelectorAll<HTMLButtonElement>('[data-q]')) {
      chip.addEventListener('click', (event) => {
        userQuestion = chip.dataset.q ?? '';
        qInput.value = userQuestion;
        if (!event.detail || !matchMedia('(pointer: coarse)').matches) qInput.focus();
      });
    }

    const players = pigeonActionsEl.querySelectorAll<HTMLButtonElement>('[data-player]');
    for (const pick of players) {
      pick.addEventListener('click', () => {
        playerCard = pick.dataset.player === '29' ? 29 : 28;
        for (const p of players) p.setAttribute('aria-pressed', String(p === pick));
        try { localStorage.setItem('squiky-player-card', String(playerCard)); } catch { /* Private browsing */ }
      });
    }

    const goToRitualShuffle = () => {
      prepareFresh3DDeal(activeSpreadId);
      sceneEngine.playShuffleAnimation();
      setStoryStep('ritual_shuffle');
    };

    document.getElementById('btn-submit-q')?.addEventListener('click', goToRitualShuffle);
    document.getElementById('btn-skip-q')?.addEventListener('click', () => {
      userQuestion = '';
      goToRitualShuffle();
    });
    return;
  }

  // STEP 3: RITUAL SHUFFLE & CUT
  if (storyStep === 'ritual_shuffle') {
    applySpeechCard(getRitualShuffleSpeech(userQuestion));
    pigeonActionsEl.innerHTML = `
      <div class="btn-row spread-out">
        <div style="display:flex;gap:7px;flex-wrap:wrap;">
          <button type="button" class="btn-game" id="btn-ritual-shuffle">Mélanger encore</button>
          <button type="button" class="btn-game" id="btn-ritual-cut">Couper</button>
        </div>
        <button type="button" class="btn-game btn-gold" id="btn-start-picking">Tirer les cartes</button>
      </div>
    `;

    document.getElementById('btn-ritual-shuffle')?.addEventListener('click', (e) => {
      globalRitualEntropyPool.feedHumanEvent(e.clientX, e.clientY, 101);
      prepareFresh3DDeal(activeSpreadId);
      sceneEngine.playShuffleAnimation();
    });
    document.getElementById('btn-ritual-cut')?.addEventListener('click', (e) => {
      if (!dealLedger || dealLedger.getRemainingCount() <= 1) return;
      globalRitualEntropyPool.feedHumanEvent(e.clientX, e.clientY, 202);
      dealLedger.cutRemainingShoe(globalRitualEntropyPool);
      sceneEngine.syncRemainingOrderFromLedger();
      sceneEngine.playCutAnimation();
    });
    document.getElementById('btn-start-picking')?.addEventListener('click', () => {
      setStoryStep('draw_cards');
    });
    return;
  }

  // STEP 4: COMPACT INTERACTIVE DRAW BANNER (>86% open 3D table for picking cards!)
  if (storyStep === 'draw_cards') {
    const remainingDeck = dealLedger?.getRemainingCount() ?? 0;
    const speech = getDrawPromptSpeech(drawnCards.length, spread.cardCount, remainingDeck);
    applySpeechCard(speech);
    if(todayReading)applySpeechCard({...speech,title:'Carte du jour',text:'Une carte de Belline pour aujourd’hui.'});
    else if(guidedDrawRevision===drawRevision)pigeonHeadingEl.textContent=`Squiky tire les cartes · ${drawnCards.length}/${spread.cardCount}`;

    const isFree = spread.cardCount === 0;
    pigeonActionsEl.innerHTML = isFree
      ? `
        <button type="button" class="btn-game btn-gold" id="btn-pigeon-pick-one" ${remainingDeck === 0 ? 'disabled' : ''}>Tirer une carte</button>
        ${drawnCards.length > 0 ? '<button type="button" class="btn-game" id="btn-free-to-reveal">Révéler</button>' : ''}
      `
      : `
        ${spread.cardCount!==1 && guidedDrawRevision!==drawRevision ? '<button type="button" class="btn-game portrait-pick" id="btn-pigeon-pick-one">Tirer une carte</button>' : ''}
        <button type="button" class="btn-game btn-gold" id="btn-pigeon-pick-all">${guidedDrawRevision===drawRevision ? "Passer l’animation" : "Laisser Squiky tirer"}</button>
      `;

    document.getElementById('btn-pigeon-pick-one')?.addEventListener('click', () => {
      // The pile may still be settling: offer the card as soon as it rests.
      const revision=drawRevision,limit=performance.now()+1500;
      const take=()=>{
        if(revision!==drawRevision||storyStep!=='draw_cards'||sceneEngine.isPigeonDelivering())return;
        // This button is the player's own hand; Squiky has hers next to it.
        if(!sceneEngine.drawCardIntoNextSlot()&&performance.now()<limit)setTimeout(take,40);
      };
      take();
    });
    document.getElementById('btn-free-to-reveal')?.addEventListener('click', () => {
      setStoryStep('reveal_guide');
    });
    document.getElementById('btn-pigeon-pick-all')?.addEventListener('click', () => {
      const skip=guidedDrawRevision===drawRevision;
      const revision = ++drawRevision;
      guidedDrawRevision = revision;
      if(skip)sceneEngine.finishPigeonDeal();
      if(storyStep!=='draw_cards')return;
      renderStoryStage();
      // One in-flight delivery at a time; the ledger remains authoritative.
      // Reduced motion and the 2D engine use the ordinary fast draw.
      const step=()=>{
        if(revision!==drawRevision||storyStep!=='draw_cards')return;
        if(drawnCards.length>=spread.cardCount)return;
        if(!sceneEngine.isPigeonDelivering()){
          if(skip)sceneEngine.drawCardIntoNextSlot();
          else sceneEngine.drawCardWithSquiky();
        }
        setTimeout(step,skip?95:30);
      };
      step();
    });
    return;
  }

  // STEP 5: GUIDED CARD-BY-CARD REVEAL & EXPLANATION BY THE WHITE PIGEON ORACLE!
  if (storyStep === 'reveal_guide') {
    if(todayReading && !revealedSlots.size){
      applySpeechCard({title:'Squiky retourne ta carte…',text:'',mood:'curious'});
      return;
    }
    if(todayReading){
      pigeonStageEl.classList.add('has-reading');
      applySpeechCard({title:drawnCards[0].card.nameFr,text:'Carte du jour · Belline',mood:'warm'});
      pigeonActionsEl.innerHTML=`
        <button type="button" class="btn-game read-current" id="btn-macro-current">Lire ma carte</button>
        <div class="reading-actions">
          <button type="button" class="btn-game" id="day-home">Accueil</button>
          <button type="button" class="btn-game" id="day-again">Rejouer</button>
        </div>`;
      document.getElementById('btn-macro-current')!.onclick=()=>sceneEngine.inspectCardBySlot(0);
      document.getElementById('day-home')!.onclick=leaveToday;
      document.getElementById('day-again')!.onclick=startToday;
      return;
    }
    const totalToReveal = spread.cardCount > 0 ? spread.cardCount : drawnCards.length;
    const unrevealedCount = Math.max(0, drawnCards.length - revealedSlots.size);

    if (revealedSlots.size === 0 || lastExplainedSlot === null) {
      applySpeechCard(getReadyToRevealSpeech(totalToReveal));
      pigeonActionsEl.innerHTML = `
        <div class="btn-row spread-out">
          <button type="button" class="btn-game btn-ghost" id="btn-reveal-all-fast">Tout révéler</button>
          <button type="button" class="btn-game btn-gold" id="btn-reveal-next">Laisser Squiky</button>
        </div>
      `;
    } else {
      const explained = drawnCards.find((d) => d.slotIndex === lastExplainedSlot) ?? drawnCards[0];
      const baseSpeech=getCardRevealSpeech(explained,revealedSlots.size,totalToReveal);
      const shortTitle=explained.card.nameFr;
      pigeonStageEl.classList.add('has-reading');
      applySpeechCard({mood:baseSpeech.mood,title:shortTitle,text:
        `${revealedSlots.size}/${totalToReveal} révélées · ${explained.slotLabel}`});
      currentSpeechText=[baseSpeech.text,baseSpeech.subtext].filter(Boolean).join(' ');
      const nextBtnHtml=unrevealedCount>0
        ? '<button type="button" class="btn-game btn-gold" id="btn-reveal-next">Suivante</button>'
        : '<button type="button" class="btn-game btn-gold" id="btn-go-synthesis">Synthèse</button>';
      pigeonActionsEl.innerHTML=`
        <button type="button" class="btn-game read-current" id="btn-macro-current" aria-label="Lire et agrandir la carte">Lire la carte</button>
        <div class="reading-actions">
          ${unrevealedCount>1?'<button type="button" class="btn-game btn-ghost" id="btn-reveal-all-fast">Tout révéler</button>':''}
          ${nextBtnHtml}
        </div>`;

    }

    document.getElementById('btn-reveal-next')?.addEventListener('click', () => {
      sceneEngine.revealNextPlacedCard();
    });
    document.getElementById('btn-reveal-all-fast')?.addEventListener('click', () => {
      batchFirst=drawnCards.map(d=>d.slotIndex).filter(s=>!revealedSlots.has(s)).sort((a,b)=>a-b)[0]??null;
      sceneEngine.revealAllPlaced();
    });
    document.getElementById('btn-macro-current')?.addEventListener('click', () => {
      if (lastExplainedSlot !== null) sceneEngine.inspectCardBySlot(lastExplainedSlot);
    });
    document.getElementById('btn-go-synthesis')?.addEventListener('click', () => {
      sceneEngine.triggerPigeonGreeting('calm');
      setStoryStep('synthesis');
    });
    return;
  }

  // STEP 6: FINAL SYNTHESIS & CLOSING (Ultra-Slim Tabbed Bar — NEVER fills the screen!)
  if (storyStep === 'synthesis' && latestReport) {
    const n = composeSeerReading(latestReport);
    applySpeechCard({mood:'joyful',title:'Synthèse du tirage',text:n.act1Opening.replaceAll('**','')});
    currentSpeechText=[n.act1Opening,...n.story.flatMap(s=>[s.title+'.',...s.paragraphs]),...n.act3Synergies,n.act4Synthesis].join(' ');
    const saveWarning=journalStatus==='failed'?'Tirage terminé, mais le navigateur n’a pas autorisé sa sauvegarde.':'';
    pigeonActionsEl.innerHTML=`
      <div id="reading-summary" class="synthesis-reading" tabindex="0" aria-label="Synthèse complète">
        <section><h3>En deux mots</h3><p>${escapeHtml(n.act1Opening).replaceAll('**','')}</p></section>
        ${n.story.map(s=>`<section><h3>${escapeHtml(s.title)}</h3>${s.paragraphs.map(text=>`<p>${escapeHtml(text)}</p>`).join('')}</section>`).join('')}
        ${n.act3Synergies.length?`<section><h3>Liens entre les cartes</h3>${n.act3Synergies.map(text=>`<p>${escapeHtml(text)}</p>`).join('')}</section>`:''}
        <section><h3>Conseil de Squiky</h3><p>${escapeHtml(n.act4Synthesis)}</p></section>
        ${saveWarning?`<p class="save-warning">${escapeHtml(saveWarning)}</p>`:''}
      </div>
      <div class="reading-actions">
        <button type="button" class="btn-game phone-reading ${readingRaised?'':'btn-gold'}" id="btn-raise-reading" aria-controls="reading-summary" aria-expanded="${readingRaised}">${readingRaised?'Voir les cartes':'Lire la synthèse'}</button>
        <button type="button" class="btn-game" id="btn-size-reading" aria-controls="reading-summary" aria-pressed="${pigeonStageEl.classList.contains('reading-large')}">${pigeonStageEl.classList.contains('reading-large')?'Réduire':'Agrandir'}</button>
        <button type="button" class="btn-game" id="btn-open-full-grimoire">Grimoire</button>
        <button type="button" class="btn-game btn-gold" id="btn-new-consultation">Nouveau tirage</button>
      </div>`;
    const sizeButton=document.getElementById('btn-size-reading')!;
    sizeButton.addEventListener('click',()=>{
      const large=pigeonStageEl.classList.toggle('reading-large');
      sizeButton.textContent=large?'Réduire':'Agrandir';
      sizeButton.setAttribute('aria-pressed',String(large));
      sceneEngine.refreshFraming?.();
    });
    const toggle=document.getElementById('btn-raise-reading')!;
    toggle.addEventListener('click', () => {
      // Keep the text node, reading position and keyboard focus across toggles.
      readingRaised = !readingRaised;
      pigeonStageEl.classList.toggle('cards-first', !readingRaised);
      toggle.classList.toggle('btn-gold', !readingRaised);
      toggle.textContent=readingRaised?'Voir les cartes':'Lire la synthèse';
      toggle.setAttribute('aria-expanded', String(readingRaised));
      sceneEngine.refreshFraming?.();
    });
    document.getElementById('btn-open-full-grimoire')?.addEventListener('click', () => {
      openGrimoire('reading');
    });
    document.getElementById('btn-new-consultation')?.addEventListener('click', () => {
      userQuestion = '';
      prepareFresh3DDeal(DEFAULT_SPREAD);
      setStoryStep('welcome');
    });
  }
}

// ================= MODALS: SPREAD CATALOGUE & JOURNAL =================
function syncDeckPillsInModal(): void {
  for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-pick-deck]')) {
    btn.classList.toggle('active', btn.dataset.pickDeck === pickerDeckId);
  }
}

function renderSpreadPicker(): void {
  syncDeckPillsInModal();
  const deckSize = getDeck(pickerDeckId).cards.length;
  const orderedIds: SpreadId[] = [
    DEFAULT_SPREAD,
    'daily_single',
    'three_cards',
    'french_cross',
    'oracle_ge_six',
    'horseshoe_pyramid',
    'celtic_cross',
    'astrological_wheel',
    'grand_tableau',
    'free_table',
  ];

  spreadGridEl.innerHTML = orderedIds
    .filter((id) => SPREAD_CATALOG[id].cardCount <= deckSize && SPREAD_CATALOG[id].compatibleDecks.includes(pickerDeckId))
    .map((id) => {
      const s = SPREAD_CATALOG[id];
      const countText = s.cardCount === 0 ? 'Libre' : `${s.cardCount} carte${s.cardCount > 1 ? 's' : ''}`;
      return `
        <button type="button" class="spread-card ${pickerDeckId === activeDeckId && id === activeSpreadId ? 'active' : ''}" data-pick-spread="${id}">
          ${buildSpreadMiniSvg(id)}
          <div class="spread-card-top">
            <h2 class="spread-card-title">${escapeHtml(s.nameFr)}</h2>
            <span class="pill">${escapeHtml(countText)}</span>
          </div>
          <p class="spread-card-desc">${escapeHtml(s.descriptionFr)}</p>
        </button>
      `;
    })
    .join('');

  for (const btn of spreadGridEl.querySelectorAll<HTMLButtonElement>('[data-pick-spread]')) {
    btn.addEventListener('click', () => {
      const chosen = btn.dataset.pickSpread as SpreadId;
      spreadPickerDialog.close();
      if (drawnCards.length > 0) userQuestion = '';
      activeDeckId = pickerDeckId;
      prepareFresh3DDeal(chosen);
      setStoryStep('ask_question');
    });
  }
}

function openSpreadPicker(): void {
  pickerDeckId = activeDeckId;
  renderSpreadPicker();
  spreadPickerDialog.showModal();
}

journalListEl.addEventListener('click',event=>{
  if(event.target instanceof Element&&event.target.closest('[data-nest-replay]')&&fullScene?.flyPaper()){
    journalDialog.close();
  }
});

async function renderJournalModal(): Promise<void> {
  await Promise.all([...pendingJournalWrites]);
  const items = await listJournalReadings();
  const n=nestStage();
  const nest=`<details class="journal-item nest">
    <summary>Le nid de Squiky · ${n} / ${papers.length}</summary>
    <div role="img" aria-label="Nid d’aiguilles de pin et oiseaux en papier" style="background-image:url('${nestUrl}');background-position:center ${(n-1)*25}%"></div>
    <p>Squiky a glissé un oiseau en papier ${papers[n-1]} dans son nid.
    ${n<papers.length?'Reviens un autre jour pour découvrir le prochain pliage.':'Les cinq oiseaux sont réunis.'}</p>
    ${fullScene?.canFlyPaper()?'<button type="button" class="btn-game" data-nest-replay>Voir Squiky porter le pliage</button>':''}
  </details>`;
  if (items.length === 0) {
    journalListEl.innerHTML = nest+'<p class="empty-hint">Aucune consultation sauvegardée pour le moment.</p>';
    return;
  }
  journalListEl.innerHTML = nest+items
    .map((r) => {
      const dateStr = new Date(r.timestampIso).toLocaleString('fr-FR');
      const cardsLine = r.drawnCards
        .map((d) => `${d.card.displayNumeral ? `${d.card.displayNumeral} ` : ''}${d.card.nameFr}`)
        .join(' · ');
      return `
        <article class="journal-item">
          <div class="journal-item-head">
            <strong>${escapeHtml(r.question || 'Consultation silencieuse')}</strong>
            <button type="button" class="btn-game" data-del-reading="${escapeHtml(r.readingId)}">Supprimer</button>
          </div>
          <div class="journal-meta">${escapeHtml(dateStr)} · ${escapeHtml((SPREAD_CATALOG[r.spreadId]?.nameFr ?? r.spreadId))} · Climat ${escapeHtml(r.polaritySummary.overallClimate)}</div>
          <p style="margin:6px 0 0;font-size:0.82rem;">${escapeHtml(cardsLine)}</p>
        </article>
      `;
    })
    .join('');

  for (const btn of journalListEl.querySelectorAll<HTMLButtonElement>('[data-del-reading]')) {
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      const deleted = await deleteJournalReading(btn.dataset.delReading!);
      await renderJournalModal();
      if (!deleted) {
        const warning = document.createElement('p');
        warning.className = 'empty-hint';
        warning.textContent = 'Impossible de confirmer la suppression dans le navigateur.';
        warning.setAttribute('role', 'status');
        journalListEl.prepend(warning);
      }
    });
  }
}

function toggleImmersion(force?: boolean): void {
  const on = force ?? !document.body.classList.contains('immersion');
  document.body.classList.toggle('immersion', on);
  btnExitImmersion.hidden = !on;
  if (on) closeGrimoire();
}

// ================= WIRE MINIMAL TOPBAR, OPTIONS MENU & ACCESSIBILITY =================
const screenButton = document.getElementById('btn-screen')!;
function syncScreenButton(): void {
  const full = !!document.fullscreenElement;
  screenButton.textContent = full ? 'Quitter le plein écran' : 'Plein écran';
  screenButton.setAttribute('aria-pressed', String(full));
  document.getElementById('btn-screen-menu')!.textContent = screenButton.textContent;
}
document.addEventListener('fullscreenchange', syncScreenButton);
document.getElementById('btn-screen-menu')!.addEventListener('click', () => {
  settingsDialog.close();
  screenButton.click();
});
screenButton.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen({navigationUI:'hide'});
  } catch {
    (document.getElementById('screen-help') as HTMLDialogElement).showModal();
  }
  syncScreenButton();
});

btnHomePill.addEventListener('click', () => {
  if (storyStep === 'welcome') return;
  if(todayReading){leaveToday();return;}
  if (drawnCards.length === 0) {
    setStoryStep('welcome');
  } else {
    openSettings();
  }
});

const rainSettings=document.getElementById('rain-settings')!;
let rainMode='quiet';
try{
  const saved=localStorage.getItem('squiky-rain');
  if(saved==='dry'||saved==='sound')rainMode=saved;
}catch{ /* Session only */ }
function showWeather(){
  const available=sceneEngine===fullScene&&fullScene?.setRain(rainMode!=='dry');
  rainSettings.hidden=!available;
  for(const button of rainSettings.querySelectorAll<HTMLButtonElement>('[data-rain]')){
    const selected=button.dataset.rain===rainMode;
    button.classList.toggle('active',selected);
    button.setAttribute('aria-pressed',String(selected));
  }
  if(!available||rainMode!=='sound')audio.setRainSound(false);
}
for(const button of rainSettings.querySelectorAll<HTMLButtonElement>('[data-rain]')){
  button.onclick=()=>{
    rainMode=button.dataset.rain!;
    try{localStorage.setItem('squiky-rain',rainMode)}catch{ /* Session only */ }
    showWeather();
    if(rainMode==='sound')audio.setRainSound(true);
  };
}
// Restored sound must wait for a user gesture on mobile browsers.
if(rainMode==='sound'){
  const resume=()=>{
    if(rainSettings.hidden)return;
    document.removeEventListener('click',resume,true);
    if(rainMode==='sound')audio.setRainSound(true);
  };
  document.addEventListener('click',resume,true);
}

btnAudio.addEventListener('click', () => {
  const next = !audio.isEnabled();
  audio.setEnabled(next);
  btnAudio.setAttribute('aria-pressed', String(next));
  btnAudio.classList.toggle('muted', !next);
  if (!next) stopOracleSpeech();
});

btnSettings.addEventListener('click', openSettings);

btnStepBack.addEventListener('click', () => {
  if (storyStep === 'choose_spread') setStoryStep('welcome');
  else if (storyStep === 'ask_question') setStoryStep('choose_spread');
  else if (storyStep === 'ritual_shuffle') setStoryStep('ask_question');
  else if (storyStep === 'reveal_guide') openSettings();
  else if (storyStep === 'synthesis') setStoryStep('reveal_guide');
});

btnSpeak.addEventListener('click', () => {
  if (isOracleSpeaking()) {
    stopOracleSpeech();
    pigeonAvatarEl.classList.remove('speaking');
    btnSpeak.classList.remove('active');
    return;
  }
  if (!currentSpeechText) return;
  pigeonAvatarEl.classList.add('speaking');
  btnSpeak.classList.add('active');
  speakOracleFrench(currentSpeechText, () => {
    pigeonAvatarEl.classList.remove('speaking');
    btnSpeak.classList.remove('active');
  });
});

btnToggleFold.addEventListener('click', () => {
  dialogueFolded = !dialogueFolded;
  renderStoryStage();
});

// Reading panel controls: the card stays in the renderer while the text scrolls.
btnMacroSpeak.addEventListener('click',()=>{
  if(isOracleSpeaking()){stopOracleSpeech();btnMacroSpeak.textContent='Écouter';return;}
  const entry=drawnCards.find(d=>d.slotIndex===selectedSlotForSheet);
  if(!entry)return;
  btnMacroSpeak.textContent='Arrêter';
  const sections=readingSections(entry);
  speakOracleFrench([entry.card.nameFr,...sections.flatMap(s=>[s.title,...s.paragraphs])].join('. '),()=>{
    btnMacroSpeak.textContent='Écouter';
  });
});
btnMacroPrev.addEventListener('click', () => openNeighbour(-1));
btnMacroNext.addEventListener('click', () => openNeighbour(1));
// A sideways swipe on the text turns to the neighbouring card.
let swipe:{x:number;y:number}|null=null;
macroBarEl.addEventListener('touchstart',e=>{
  const t=e.touches[0]!;swipe=e.touches.length===1?{x:t.clientX,y:t.clientY}:null;
},{passive:true});
macroBarEl.addEventListener('touchend',e=>{
  const t=e.changedTouches[0]!,from=swipe;swipe=null;
  if(!from)return;
  const dx=t.clientX-from.x,dy=t.clientY-from.y;
  if(Math.abs(dx)>56&&Math.abs(dx)>Math.abs(dy)*2)openNeighbour(dx<0?1:-1);
},{passive:true});
btnMacroExit.addEventListener('click', () => {
  if(selectedSlotForSheet!==null)readingOffsets.set(selectedSlotForSheet,readingContentEl.scrollTop);
  sceneEngine.exitMacroInspection();
  resetReadingView();
  closeGrimoire();
  if(storyStep==='synthesis'){
    sceneEngine.refreshFraming?.();
    document.getElementById('btn-raise-reading')?.focus({preventScroll:true});
    return;
  }
  renderStoryStage();
  document.getElementById('btn-macro-current')?.focus({preventScroll:true});
});

// Options Dialog Controls
for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-cam]')) {
  btn.addEventListener('click', () => {
    const cam = btn.dataset.cam as CameraPreset;
    sceneEngine.setCameraPreset(cam);
    syncCameraPills(cam);
  });
}

for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-pick-quality]')) {
  btn.addEventListener('click', () => {
    setQualityMode(btn.dataset.pickQuality as QualityPreset);
  });
}

for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-pick-deck]')) {
  btn.addEventListener('click', () => {
    const nextDeck = btn.dataset.pickDeck as DeckId;
    pickerDeckId = nextDeck;
    renderSpreadPicker();
  });
}

document.getElementById('btn-open-grimoire-menu')?.addEventListener('click', () => {
  settingsDialog.close();
  openGrimoire('reading');
});

document.getElementById('btn-open-journal-menu')?.addEventListener('click', () => {
  settingsDialog.close();
  journalListEl.innerHTML = '<p class="empty-hint">Lecture du journal…</p>';
  journalDialog.showModal();
  void renderJournalModal();
});

document.getElementById('btn-open-spreads-menu')?.addEventListener('click', () => {
  settingsDialog.close();
  openSpreadPicker();
});

document.getElementById('btn-immersion-menu')?.addEventListener('click', () => {
  settingsDialog.close();
  toggleImmersion(true);
});

document.getElementById('btn-restart-menu')?.addEventListener('click', () => {
  settingsDialog.close();
  userQuestion = '';
  prepareFresh3DDeal(DEFAULT_SPREAD);
  setStoryStep('welcome');
});

btnExitImmersion.addEventListener('click', () => toggleImmersion(false));
grimoireCloseBtn.addEventListener('click', () => closeGrimoire());

// Modern Web Guidance light-dismiss fallback when `closedby="any"` is unsupported
if (!('closedBy' in HTMLDialogElement.prototype)) {
  const isOutside = (e: PointerEvent, dlg: HTMLDialogElement) => {
    const r = dlg.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dlg of [journalDialog, spreadPickerDialog, settingsDialog]) {
    let pressedOutside = false;
    dlg.addEventListener('pointerdown', (e) => { pressedOutside = isOutside(e, dlg); });
    dlg.addEventListener('pointerup', (e) => {
      if (pressedOutside && isOutside(e, dlg)) dlg.close();
    });
  }
}

window.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]')) return;
  if(document.body.dataset.renderState !== 'ready')return;
  if (document.activeElement?.tagName === 'INPUT') return;
  if ((e.key === 'h' || e.key === 'H') && !inMacroMode) toggleImmersion();
  if (e.key === 'Escape' && inMacroMode) {
    btnMacroExit.click();
  }
});

// Keep controls inert until the real renderer and deck are ready.
const bootControls=[btnHomePill,btnAudio,btnSettings,btnSpeak];
function setBootControls(enabled:boolean):void{
  for(const control of bootControls)control.toggleAttribute('disabled',!enabled);
}
let switchingGraphics=false;
async function activateCompatibilityMode(error:unknown):Promise<void>{
  phone=undefined;
  sceneCallbacks.onGestureFrame=undefined;
  document.getElementById('phone-report')?.remove();
  viewportEl.classList.remove("refuge-lit");
  document.getElementById("turn-controls")?.remove();
  if(switchingGraphics||document.body.dataset.graphicsMode==='lite')return;
  switchingGraphics=true;
  drawRevision++;
  setBootControls(false);
  pigeonStageEl.inert=true;
  macroBarEl.inert=true;
  settingsDialog.close();
  spreadPickerDialog.close();
  if(error)console.warn('[SQUIKY] Passage en mode compatibilité 2D :',error);
  try{
    // The full engine may have failed before it could finish construction.
    try{fullScene?.dispose()}catch{/* A missing context may not be disposable. */}
    viewportEl.replaceChildren();
    const lite=new AccessibleTableEngine(viewportEl,audio,sceneCallbacks);
    await lite.init();
    sceneEngine=lite;
    showWeather();
    document.body.dataset.graphicsMode='lite';
    showQuality(null,'Mode 2D. La qualité 3D nécessite WebGPU ou WebGL2.');
    techBadgeEl.textContent='2D · Compatibilité';
    document.querySelectorAll<HTMLButtonElement>('[data-cam], [data-pick-quality]').forEach(b=>b.disabled=true);
    const macroHint=document.querySelector<HTMLElement>('.macro-hint');
    if(macroHint)macroHint.textContent='Détail de la lame';
    const openToday=!dealLedger && new URLSearchParams(location.search).get('scene')==='jour';
    if(dealLedger){
      lite.configureDeckVisuals(getActiveDeck().meta);
      lite.restore(dealLedger,getSpreadById(activeSpreadId),drawnCards,revealedSlots);
      if(storyStep==='draw_cards'&&squikySpreadComplete())storyStep='reveal_guide';
    }else{
      prepareFresh3DDeal(DEFAULT_SPREAD);
      storyStep='welcome';
    }
    if(openToday)startToday();
    else setStoryStep(storyStep);
    if(new URLSearchParams(location.search).get('scene')==='squiky'){
      pigeonHeadingEl.textContent='Scène 3D indisponible';
      pigeonTextEl.textContent='Le navigateur a ouvert la table illustrée. Pour voir Squiky en mouvement, essaie ce lien dans Chrome avec la 3D activée.';
    }
    document.body.dataset.renderState='ready';
    setBootControls(true);
  }catch(fallbackError){showGraphicsFailure(fallbackError)}
  finally{switchingGraphics=false;pigeonStageEl.inert=false;macroBarEl.inert=false}
}
function showGraphicsFailure(error:unknown):void{
  console.error('[SQUIKY] Graphics error:',error);
  const unsupported=error instanceof GraphicsUnavailableError;
  document.body.dataset.renderState=unsupported?'unsupported':'error';
  document.body.classList.remove('immersion');
  resetReadingView();
  pigeonStageEl.hidden=false;
  pigeonStageEl.classList.remove('compact','reveal-dock','folded');
  pigeonStageEl.dataset.step='graphics_error';
  pigeonStageEl.setAttribute('role','alert');
  pigeonMiniTabsEl.hidden=true;
  pigeonSubtextEl.hidden=true;
  btnStepBack.hidden=btnToggleFold.hidden=true;
  setBootControls(false);
  settingsDialog.close();
  pigeonHeadingEl.textContent=unsupported?'Rendu 3D indisponible sur ce navigateur':'Le refuge n’a pas pu démarrer';
  pigeonTextEl.textContent=unsupported
    ? 'Ce navigateur ne permet pas de lancer WebGPU ou WebGL2. Ouvre Squiky sur un navigateur récent avec l’accélération graphique activée, puis réessaie.'
    : 'La scène 3D n’a pas pu être affichée. Recharge le jeu pour réessayer.';
  const retry=document.createElement('button');
  retry.type='button';retry.id='btn-graphics-retry';retry.className='btn-game btn-gold';
  retry.textContent='Réessayer';retry.addEventListener('click',()=>location.reload());
  pigeonActionsEl.replaceChildren(retry);
}
document.body.dataset.renderState='loading';
setBootControls(false);
pigeonHeadingEl.textContent='Ouverture du refuge…';
pigeonTextEl.textContent='Chargement de la cabane et des cartes.';
async function bootRenderer(): Promise<void> {
  try {
    const options=new URLSearchParams(location.search);
    if(options.has('diagnostic')){
      const {showGraphicsCheck}=await import('./ui/GraphicsCheck.ts');
      return await showGraphicsCheck(viewportEl);
    }
    // The renderer downloads meanwhile; a lost connection leaves the short texts.
    const readings=loadReadings().catch(error=>console.warn('Textes des lectures non chargés',error));
    if(options.get('decor')==='illustre'){
      await readings;
      await activateCompatibilityMode(null);
      return;
    }
    const testing=options.get('scene')==='squiky';
    const mode=options.get('gpu')==='webgl2'?(canAttempt3D(false)?'webgl2':'cpu'):await chooseGraphics();
    if(mode==='cpu'&&!testing)throw new GraphicsUnavailableError();
    const {MysticSceneEngine,softwareTurn}=await import('./renderer/MysticSceneEngine.ts');
    if(mode!=='cpu'){
      try{
        await launchGraphics(mode,async forceGL=>{
          const engine=new MysticSceneEngine(viewportEl,audio,sceneCallbacks);
          try{
            await engine.init(forceGL,options.get('decor')!=='libre');
            fullScene=engine;
            sceneEngine=engine;
            prepareFresh3DDeal(DEFAULT_SPREAD);
          }catch(error){
            try{engine.dispose()}catch{/* Interrupted renderer initialization */}
            viewportEl.replaceChildren();
            fullScene=null;
            throw error;
          }
        });
      }catch(error){
        if(!testing)throw error;
        console.warn('Rendu logiciel de la scène',error);
      }
    }
    if(testing){
      const controls=document.createElement('nav');
      controls.id='turn-controls';
      controls.innerHTML='<a class="btn-game" href="/">Retour au jeu</a><button type="button" class="btn-game btn-gold">Lancer la scène</button>';
      const button=controls.querySelector('button')!;
      const card=bellineJson.cards.find(c=>c.id==='belline_05')!;
      const reaction=reactionFor(card.correspondences.polarity);
      const finish=()=>{button.textContent='Rejouer';button.disabled=false};
      const play=fullScene?fullScene.prepareTurnTest(finish,card.id,reaction):await softwareTurn(viewportEl,audio,finish,card.id,reaction);
      const label=document.createElement('small');
      label.textContent=fullScene?'3D · '+viewportEl.dataset.renderBackend:'3D · Processeur';
      controls.append(label);
      button.onclick=()=>{button.disabled=true;button.textContent='Squiky en action…';play()};
      document.body.append(controls);
      document.body.dataset.graphicsMode=fullScene?'3d':'cpu';
      document.body.dataset.renderState='ready';
      return;
    }
    await readings;
    showWeather();
    if(options.get('perf')==='1'){
      try{
        const {phoneReport}=await import('./ui/PhoneReport.ts');
        phone=phoneReport(settingsDialog,viewportEl,()=>rainSettings.hidden?'sans météo':rainMode);
        sceneCallbacks.onGestureFrame=phone.frame;
      }catch(error){console.warn('Mesure indisponible',error);}
    }
    if(options.get('scene')==='jour')startToday();
    else setStoryStep('welcome');
    document.body.dataset.graphicsMode='3d';
    document.body.dataset.renderState='ready';
    setBootControls(true);
  } catch(error) {
    await loadReadings().catch(()=>{});
    await activateCompatibilityMode(error);
  }
}
void bootRenderer();
