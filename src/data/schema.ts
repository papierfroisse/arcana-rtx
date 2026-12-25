/**
 * ARCANA RTX — Strict Encyclopedic & Divination Data Schema
 * Covers all 6 official decks (384 cards) and 10 official spreads.
 */

export type DeckId =
  | 'marseille'
  | 'rws'
  | 'belline'
  | 'lenormand'
  | 'thoth'
  | 'oracle_ge';

export type CardCategory =
  | 'major'
  | 'minor'
  | 'court'
  | 'planet'
  | 'hors_serie'
  | 'talisman'
  | 'lenormand'
  | 'season'
  | 'person'
  | 'symbolic';

export type EsotericElement = 'Feu' | 'Eau' | 'Air' | 'Terre' | 'Éther';

export type CardPolarity =
  | 'très_favorable'
  | 'favorable'
  | 'neutre'
  | 'défi'
  | 'difficile';

export type CardOrientation = 'upright' | 'reversed';

export type ElementalDignity = 'well_dignified' | 'neutral' | 'ill_dignified';

export interface PlayingCardInset {
  rank: '6' | '7' | '8' | '9' | '10' | 'V' | 'D' | 'R' | 'A';
  suit: 'Coeur' | 'Carreau' | 'Pique' | 'Trèfle';
}

export interface CardDirectionality {
  gazeOrFlow: 'left' | 'right' | 'front' | 'up' | 'down' | 'neutral';
  directionalRule: string;
}

export interface CardSymbolDetail {
  symbol: string;
  meaning: string;
}

export interface CardCombination {
  partnerCardId: string;
  partnerName: string;
  combinedMeaning: string;
}

export interface OfficialCardEntry {
  id: string;
  deckId: DeckId;
  number: number | null;
  displayNumeral: string;
  nameFr: string;
  nameOriginal: string;
  category: CardCategory;
  groupOrSuit: string | null;
  esotericTitle?: string;
  playingCardInset?: PlayingCardInset;
  directionality?: CardDirectionality;
  correspondences: {
    element: EsotericElement | null;
    planetOrSign: string | null;
    kabbalah?: string | null;
    numerology: string;
    polarity: CardPolarity;
    timingIndication: string;
  };
  visualSymbolism: {
    summary: string;
    keySymbols: CardSymbolDetail[];
  };
  meanings: {
    upright: {
      keywords: string[];
      generalEssence: string;
      love: string;
      work: string;
      finances: string;
      energyWellbeing: string;
      spirituality: string;
      advice: string;
      warning: string;
    };
    reversedOrIllDignified: {
      applicableAsReversed: boolean;
      keywords: string[];
      generalEssence: string;
      blockedOrShadowExpression: string;
      correctiveAdvice: string;
    };
  };
  keyCombinations: CardCombination[];
  pbrAssets: {
    albedo: string;
    normal: string;
    orm: string;
    iridescence: number;
  };
}

export interface DeckMetadata {
  deckId: DeckId;
  nameFr: string;
  tradition: string;
  totalCards: number;
  physicalDimensionsMm: [number, number];
  edgeColorHex: string;
  supportsReversed: boolean;
  usesElementalDignities: boolean;
  referenceBooks: Array<{ title: string; author: string }>;
  backTexture: {
    albedo: string;
    normal: string;
    orm: string;
  };
}

export interface OfficialDeckFile {
  meta: DeckMetadata;
  cards: OfficialCardEntry[];
}

export type SpreadId =
  | 'daily_single'
  | 'three_cards'
  | 'french_cross'
  | 'celtic_cross'
  | 'horseshoe_pyramid'
  | 'box_of_nine'
  | 'astrological_wheel'
  | 'grand_tableau'
  | 'oracle_ge_six'
  | 'free_table';

export interface SpreadSlot {
  index: number;
  labelFr: string;
  meaningRole: string;
  /** Position on table in meters (X right, Y height above cloth, Z toward user) */
  position3D: [number, number, number];
  /** Rotation around Y axis in radians (Math.PI/2 for Celtic Cross crossing card) */
  rotationYRad: number;
  /** Optional grid coordinate [row, col] for Box of 9 & Grand Tableau */
  gridPos?: [number, number];
  /** Computed rather than drawn (e.g. Marseille French Cross synthesis) */
  isComputedSynthesis?: boolean;
}

export interface SpreadDefinition {
  id: SpreadId;
  nameFr: string;
  descriptionFr: string;
  compatibleDecks: DeckId[];
  cardCount: number;
  recommendedCamera: 'seer' | 'table' | 'zenith';
  slots: SpreadSlot[];
}

export interface DrawnCard {
  slotIndex: number;
  slotLabel: string;
  card: OfficialCardEntry;
  orientation: CardOrientation;
  dignity?: ElementalDignity;
  isComputedSynthesis?: boolean;
}

export interface DetectedCombination {
  cards: [string, string];
  names: [string, string];
  slotIndices: [number, number];
  meaning: string;
}

export interface GrandTableauRelations {
  significatorSlot: number;
  houseNumber: number;
  houseCardName: string;
  mirrorHorizontalSlot: number | null;
  mirrorVerticalSlot: number | null;
  mirrorDiagonalSlot: number | null;
  knightsMoveSlots: number[];
  fourCornersSlots: [number, number, number, number];
  fateLineSlots: number[];
}

export interface ReadingAnalysisReport {
  readingId: string;
  timestampIso: string;
  deckId: DeckId;
  spreadId: SpreadId;
  question: string;
  drawnCards: DrawnCard[];
  elementBalance: Record<EsotericElement, number>;
  polaritySummary: {
    favorableCount: number;
    neutralCount: number;
    challengingCount: number;
    overallClimate: 'lumineux' | 'équilibré' | 'contrasté' | 'exigeant';
  };
  detectedCombinations: DetectedCombination[];
  marseilleMetrics?: {
    theosophicalRawSum: number;
    synthesisArcanumNumber: number;
    gazeInteractions: string[];
  };
  bellineMetrics?: {
    planetaryDistribution: Record<string, number>;
    dominantPlanet: string | null;
    hasCarteBleue: boolean;
    carteBleueSlotIndex: number | null;
    carteBleueMitigations: string[];
  };
  dignityMetrics?: Array<{
    slotIndex: number;
    cardName: string;
    dignity: ElementalDignity;
    reason: string;
  }>;
  lenormandMetrics?: {
    pairPhrases: string[];
    directionalNotes: string[];
    grandTableau?: GrandTableauRelations;
  };
  oracleGeMetrics?: {
    detectedSeasons: Array<{ slotIndex: number; season: string; timing: string }>;
    detectedPersons: Array<{ slotIndex: number; role: string }>;
    temporalIndicators: string[];
  };
}
