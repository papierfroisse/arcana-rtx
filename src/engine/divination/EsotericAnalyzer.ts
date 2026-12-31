/**
 * ARCANA RTX — Deterministic Esoteric & Divination Rule Analyzer
 * Computes objective, zero-hallucination structural analyses for all 6 official decks:
 *   - Tarot de Marseille: Theosophical reduction (<= 22) & directional gaze interactions
 *   - Rider-Waite-Smith & Tarot de Thoth: Authentic Golden Dawn / Crowley Elemental Dignities
 *   - Oracle de Belline: 7 planetary series dominance & La Carte Bleue talisman modifier
 *   - Petit Lenormand: Combinatorial pairs, directional rules, Grand Tableau Houses/Mirrors/Knight's Move
 *   - Oracle Gé: 4 Seasons precise dating & 8 Person cards detection
 */
import { faceOf } from '../CardVoice.ts';
import type {
  DeckId,
  DetectedCombination,
  DrawnCard,
  ElementalDignity,
  EsotericElement,
  GrandTableauRelations,
  OfficialCardEntry,
  ReadingAnalysisReport,
  SpreadId,
} from '../../data/schema.ts';

/**
 * Traditional Marseille theosophical reduction to Major Arcanum range [1..22].
 * Example: 45 -> 4+5 = 9 (L'Ermite); 22 stays 22 (Le Mat); 29 -> 2+9 = 11 (La Force).
 */
export function reduceTheosophical(rawSum: number): number {
  let n = Math.abs(Math.floor(rawSum));
  if (n === 0) return 22; // Le Mat
  while (n > 22) {
    let acc = 0;
    for (const ch of String(n)) {
      acc += Number(ch);
    }
    n = acc;
  }
  return n;
}

/**
 * Golden Dawn / Crowley Elemental Dignity rule between two elements:
 *   - Same element: +2 (strong reinforcement)
 *   - Friendly (Feu+Air, Eau+Terre): +1 (mutual strengthening)
 *   - Hostile/Contraries (Feu+Eau, Air+Terre): -2 (weakening / ill-dignified)
 *   - Neutral (Feu+Terre, Air+Eau): 0
 */
export function elementalAffinityScore(
  a: EsotericElement | null,
  b: EsotericElement | null,
): number {
  if (!a || !b || a === 'Éther' || b === 'Éther') return 0;
  if (a === b) return 2;
  const pair = [a, b].sort().join('+');
  if (pair === 'Air+Feu' || pair === 'Eau+Terre') return 1;
  if (pair === 'Eau+Feu' || pair === 'Air+Terre') return -2;
  return 0;
}

export function evaluateElementalDignity(
  prevElement: EsotericElement | null,
  currElement: EsotericElement | null,
  nextElement: EsotericElement | null,
): { dignity: ElementalDignity; reason: string } {
  if (!currElement || currElement === 'Éther') {
    return { dignity: 'neutral', reason: 'Élément transcendant ou neutre' };
  }
  const score =
    elementalAffinityScore(currElement, prevElement) +
    elementalAffinityScore(currElement, nextElement);

  if (score >= 1) {
    return {
      dignity: 'well_dignified',
      reason: `Bien dignifiée (${currElement} soutenu par les éléments voisins, score +${score})`,
    };
  }
  if (score <= -1) {
    return {
      dignity: 'ill_dignified',
      reason: `Mal dignifiée (${currElement} contrarié par des éléments opposés, score ${score})`,
    };
  }
  return {
    dignity: 'neutral',
    reason: `Dignité élémentaire équilibrée (${currElement}, score 0)`,
  };
}

/**
 * Detects canonical card pairs declared inside the official encyclopedia.
 */
export function detectCanonicalCombinations(drawnCards: readonly DrawnCard[]): DetectedCombination[] {
  const found: DetectedCombination[] = [];
  const seenPairs = new Set<string>();

  for (let i = 0; i < drawnCards.length; i++) {
    const a = drawnCards[i];
    for (let j = i + 1; j < drawnCards.length; j++) {
      const b = drawnCards[j];
      const pairKey = [a.card.id, b.card.id].sort().join('::');
      if (seenPairs.has(pairKey)) continue;

      const matchFromA = a.card.keyCombinations.find((c) => c.partnerCardId === b.card.id);
      const matchFromB = b.card.keyCombinations.find((c) => c.partnerCardId === a.card.id);
      const match = matchFromA || matchFromB;

      if (match) {
        seenPairs.add(pairKey);
        found.push({
          cards: [a.card.id, b.card.id],
          names: [a.card.nameFr, b.card.nameFr],
          slotIndices: [a.slotIndex, b.slotIndex],
          meaning: match.combinedMeaning,
        });
      }
    }
  }

  return found;
}

/**
 * Computes authentic Petit Lenormand Grand Tableau (4 rows x 9 columns = 36 cards) geometry:
 * Houses, Horizontal/Vertical/Diagonal Mirrors, Chess Knight's Moves, 4 Corners, Fate Line.
 */
export function computeGrandTableauRelations(
  drawnCards: readonly DrawnCard[],
  significatorCardNumber: 28 | 29 = 28,
): GrandTableauRelations | undefined {
  if (drawnCards.length !== 36) return undefined;

  const sigIndex = drawnCards.findIndex((d) => d.card.number === significatorCardNumber);
  const targetSlot = sigIndex >= 0 ? sigIndex : 0;
  const rows = 4;
  const cols = 9;
  const r = Math.floor(targetSlot / cols);
  const c = targetSlot % cols;

  // Mirrors across the 4x9 rectangle
  const mirrorHCol = cols - 1 - c;
  const mirrorVRow = rows - 1 - r;
  const mirrorHorizontalSlot = mirrorHCol !== c ? r * cols + mirrorHCol : null;
  const mirrorVerticalSlot = mirrorVRow !== r ? mirrorVRow * cols + c : null;
  const mirrorDiagonalSlot =
    mirrorHCol !== c && mirrorVRow !== r ? mirrorVRow * cols + mirrorHCol : null;

  // Chess Knight's Move (Cavalier) offsets
  const knightOffsets: Array<[number, number]> = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  const knightsMoveSlots: number[] = [];
  for (const [dr, dc] of knightOffsets) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
      knightsMoveSlots.push(nr * cols + nc);
    }
  }

  // House number corresponds 1-to-1 with slotIndex + 1 (e.g. slot 23 = House 24 = Heart)
  const houseNumber = targetSlot + 1;
  const houseArchetypeCard = drawnCards.find((d) => d.card.number === houseNumber);

  return {
    significatorSlot: targetSlot,
    houseNumber,
    houseCardName: houseArchetypeCard ? houseArchetypeCard.card.nameFr : `Maison ${houseNumber}`,
    mirrorHorizontalSlot,
    mirrorVerticalSlot,
    mirrorDiagonalSlot,
    knightsMoveSlots: knightsMoveSlots.sort((a, b) => a - b),
    fourCornersSlots: [0, 8, 27, 35],
    fateLineSlots: [32, 33, 34, 35], // Bottom-right closing quartet in 4x9
  };
}

/**
 * Computes Belline planetary dominants + La Carte Bleue talisman mitigation/amplification rules.
 */
function analyzeBelline(drawnCards: readonly DrawnCard[]) {
  const planetaryDistribution: Record<string, number> = {
    Soleil: 0,
    Lune: 0,
    Mercure: 0,
    Vénus: 0,
    Mars: 0,
    Jupiter: 0,
    Saturne: 0,
  };

  let carteBleueSlotIndex: number | null = null;

  for (const d of drawnCards) {
    if (d.card.id === 'belline_00' || d.card.category === 'talisman') {
      carteBleueSlotIndex = d.slotIndex;
    } else if (d.card.groupOrSuit && d.card.groupOrSuit in planetaryDistribution) {
      planetaryDistribution[d.card.groupOrSuit] += 1;
    }
  }

  let dominantPlanet: string | null = null;
  let maxCount = 0;
  for (const [planet, count] of Object.entries(planetaryDistribution)) {
    if (count > maxCount) {
      maxCount = count;
      dominantPlanet = planet;
    }
  }
  // A planet dominates only with a real, unshared majority.
  const tied = Object.values(planetaryDistribution).filter((n) => n === maxCount).length > 1;
  if (tied || maxCount < (drawnCards.length > 5 ? 3 : 2)) dominantPlanet = null;

  const carteBleueMitigations: string[] = [];
  if (carteBleueSlotIndex !== null) {
    for (const d of drawnCards) {
      if (d.slotIndex === carteBleueSlotIndex) continue;
      if (d.card.correspondences.polarity === 'difficile' || d.card.correspondences.polarity === 'défi') {
        carteBleueMitigations.push(
          `La Carte Bleue protège le tirage et atténue fortement la dureté de « ${d.card.nameFr} » (${d.card.groupOrSuit ?? 'Hors-Série'}).`,
        );
      } else if (d.card.correspondences.polarity === 'très_favorable') {
        carteBleueMitigations.push(
          `La Carte Bleue amplifie le rayonnement favorable de « ${d.card.nameFr} ».`,
        );
      }
    }
  }

  return {
    planetaryDistribution,
    dominantPlanet,
    hasCarteBleue: carteBleueSlotIndex !== null,
    carteBleueSlotIndex,
    carteBleueMitigations,
  };
}

/**
 * Computes Oracle Gé seasonal dating (cards #3, #24, #41, #55) and Person cards (#45..#52).
 */
function analyzeOracleGe(drawnCards: readonly DrawnCard[]) {
  const seasonNumbers: Record<number, { season: string; timing: string }> = {
    3: { season: 'Le Printemps', timing: 'Printemps (mars–juin) ou délai d’environ 3 mois' },
    24: { season: "L'Été", timing: 'Été (juin–septembre) ou période chaleureuse' },
    41: { season: "L'Hiver", timing: 'Hiver (décembre–mars) ou période de froid/pause' },
    55: { season: "L'Automne", timing: 'Automne (septembre–décembre) ou temps de bilan' },
  };

  const detectedSeasons: Array<{ slotIndex: number; season: string; timing: string }> = [];
  const detectedPersons: Array<{ slotIndex: number; role: string }> = [];
  const temporalIndicators: string[] = [];

  for (const d of drawnCards) {
    const n = d.card.number;
    if (n !== null && n in seasonNumbers) {
      detectedSeasons.push({ slotIndex: d.slotIndex, ...seasonNumbers[n] });
    }
    if (d.card.category === 'person' || (n !== null && n >= 45 && n <= 52)) {
      detectedPersons.push({ slotIndex: d.slotIndex, role: d.card.nameFr });
    }
    if (n === 21) temporalIndicators.push('Les Trois Lunes (#21) : repère temporel d’environ 1 mois / cycle lunaire.');
    if (n === 9) temporalIndicators.push("L'Escargot (#9) : lenteur ou retard temporaire à intégrer dans la datation.");
  }

  return { detectedSeasons, detectedPersons, temporalIndicators };
}

export interface AnalyzeReadingParams {
  readingId: string;
  deckId: DeckId;
  spreadId: SpreadId;
  question: string;
  drawnCards: DrawnCard[];
  /** Optional significator number for Grand Tableau (28 = Homme, 29 = Femme) */
  lenormandSignificator?: 28 | 29;
}

/**
 * Runs the complete deterministic analysis over a drawn spread and produces the
 * structured ReadingAnalysisReport consumed by the UI Grimoire and RAG Seer LLM.
 */
export function analyzeReading(params: AnalyzeReadingParams): ReadingAnalysisReport {
  const { readingId, deckId, spreadId, question, drawnCards, lenormandSignificator } = params;

  const elementBalance: Record<EsotericElement, number> = {
    Feu: 0,
    Eau: 0,
    Air: 0,
    Terre: 0,
    Éther: 0,
  };

  let favorableCount = 0;
  let neutralCount = 0;
  let challengingCount = 0;

  for (const d of drawnCards) {
    const el = d.card.correspondences.element;
    if (el) elementBalance[el] += 1;

    // The side of the card counts: a reversed Union is not good news.
    const tone = faceOf(d).tone;
    if (tone > 0) favorableCount++;
    else if (tone === 0) neutralCount++;
    else challengingCount++;
  }

  let overallClimate: ReadingAnalysisReport['polaritySummary']['overallClimate'] = 'équilibré';
  if (favorableCount > challengingCount * 1.5 && favorableCount > 0) overallClimate = 'lumineux';
  else if (challengingCount > favorableCount * 1.5 && challengingCount > 0) overallClimate = 'exigeant';
  else if (favorableCount > 0 && challengingCount > 0) overallClimate = 'contrasté';

  const report: ReadingAnalysisReport = {
    readingId,
    timestampIso: new Date().toISOString(),
    deckId,
    spreadId,
    question,
    drawnCards,
    elementBalance,
    polaritySummary: {
      favorableCount,
      neutralCount,
      challengingCount,
      overallClimate,
    },
    detectedCombinations: detectCanonicalCombinations(drawnCards),
  };

  // Deck-specific authentic esoteric rules
  if (deckId === 'marseille') {
    const baseCards = drawnCards.filter((d) => !d.isComputedSynthesis);
    const theosophicalRawSum = baseCards.reduce(
      (sum, d) => sum + (d.card.number ?? 22),
      0,
    );
    const synthesisArcanumNumber = reduceTheosophical(theosophicalRawSum);
    const gazeInteractions: string[] = [];

    // Only cards that truly lie side by side can look at each other.
    const row = spreadId === 'box_of_nine' ? 3 : spreadId === 'three_cards' ? 3 : 0;
    const gaze = (d: DrawnCard) => {
      const side = d.card.directionality?.gazeOrFlow;
      if (d.orientation !== 'reversed') return side;
      return side === 'left' ? 'right' : side === 'right' ? 'left' : side;
    };
    for (let i = 0; row && i < drawnCards.length - 1; i++) {
      if ((i + 1) % row === 0) continue;
      const left = drawnCards[i];
      const right = drawnCards[i + 1];
      const gL = gaze(left);
      const gR = gaze(right);
      if (gL === 'right' && gR === 'left') {
        gazeInteractions.push(`« ${left.card.nameFr} » et « ${right.card.nameFr} » se font face : ils se parlent, ou ils s’affrontent.`);
      } else if (gL === 'left' && gR === 'right') {
        gazeInteractions.push(`« ${left.card.nameFr} » et « ${right.card.nameFr} » se tournent le dos : chacun part de son côté.`);
      }
    }

    report.marseilleMetrics = {
      theosophicalRawSum,
      synthesisArcanumNumber,
      gazeInteractions,
    };
  }

  if (deckId === 'belline') {
    report.bellineMetrics = analyzeBelline(drawnCards);
  }

  if (deckId === 'rws' || deckId === 'thoth') {
    report.dignityMetrics = drawnCards.map((d, idx) => {
      const prevEl = idx > 0 ? drawnCards[idx - 1].card.correspondences.element : null;
      const nextEl = idx < drawnCards.length - 1 ? drawnCards[idx + 1].card.correspondences.element : null;
      const res = evaluateElementalDignity(prevEl, d.card.correspondences.element, nextEl);
      d.dignity = res.dignity;
      return {
        slotIndex: d.slotIndex,
        cardName: d.card.nameFr,
        dignity: res.dignity,
        reason: res.reason,
      };
    });
  }

  if (deckId === 'lenormand') {
    const pairPhrases: string[] = [];
    const directionalNotes: string[] = [];
    for (let i = 0; i < drawnCards.length - 1; i++) {
      const a = drawnCards[i];
      const b = drawnCards[i + 1];
      pairPhrases.push(`${a.card.nameFr} + ${b.card.nameFr}`);
      if (a.card.directionality?.directionalRule) {
        directionalNotes.push(`${a.card.nameFr} (pos. ${a.slotIndex + 1}) : ${a.card.directionality.directionalRule}`);
      }
    }
    report.lenormandMetrics = {
      pairPhrases,
      directionalNotes,
      grandTableau:
        spreadId === 'grand_tableau'
          ? computeGrandTableauRelations(drawnCards, lenormandSignificator ?? 28)
          : undefined,
    };
  }

  if (deckId === 'oracle_ge') {
    report.oracleGeMetrics = analyzeOracleGe(drawnCards);
  }

  return report;
}

/**
 * Helper to compute Marseille Cross 5th card from a full Major Arcana pool.
 */
export function resolveMarseilleSynthesisCard(
  firstFourCards: readonly DrawnCard[],
  allDeckCards: readonly OfficialCardEntry[],
): OfficialCardEntry | undefined {
  const sum = firstFourCards.reduce((acc, d) => acc + (d.card.number ?? 22), 0);
  const target = reduceTheosophical(sum);
  return allDeckCards.find((c) => (target === 22 ? c.number === null : c.number === target));
}
