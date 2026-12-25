/**
 * ARCANA RTX — Automated Test Suite (Phase 2 — Gate 2 Verification)
 * Runs natively on Node v26+ (`node --test tests/divination.test.mjs`) with native TS execution.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  validateBellineDeck,
  validateLenormandDeck,
  validateMarseilleDeck,
} from '../tools/validate_decks.mjs';
import { shuffleCards, cutDeck, drawFromPreparedDeck } from '../src/engine/divination/CryptoShuffler.ts';
import { SPREAD_CATALOG, getSpreadsForDeck } from '../src/engine/divination/SpreadDefinitions.ts';
import {
  reduceTheosophical,
  evaluateElementalDignity,
  computeGrandTableauRelations,
  analyzeReading,
} from '../src/engine/divination/EsotericAnalyzer.ts';

const bellinePath = path.resolve(import.meta.dirname, '../src/data/decks/belline.json');
const bellineDeck = JSON.parse(fs.readFileSync(bellinePath, 'utf8'));
const lenormandDeck = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../src/data/decks/lenormand.json'), 'utf8'));
const marseilleDeck = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../src/data/decks/marseille.json'), 'utf8'));

test('Oracle de Belline JSON has all 53 official cards with 100% referential integrity', () => {
  const errors = validateBellineDeck(bellineDeck);
  assert.deepEqual(errors, []);
  assert.equal(bellineDeck.cards.length, 53);
});

test('Petit Lenormand JSON has all 36 official cards, 36 unique playing-card insets & zero reversals', () => {
  assert.deepEqual(validateLenormandDeck(lenormandDeck), []);
  const shuffled = shuffleCards(lenormandDeck.cards, lenormandDeck.meta, {
    allowReversed: true,
    reversedProbability: 1.0,
  });
  assert.equal(shuffled.length, 36);
  for (const p of shuffled) {
    assert.equal(p.orientation, 'upright', 'Petit Lenormand cards must NEVER be reversed');
  }
});

test('Tarot de Marseille JSON has all 22 Major Arcana (Mat unnumbered, VIII Justice, XI Force, XIII nameless)', () => {
  assert.deepEqual(validateMarseilleDeck(marseilleDeck), []);
  assert.equal(marseilleDeck.cards.length, 22);
});

test('CryptoShuffler never duplicates cards, supports ritual cut, and NEVER reverses La Carte Bleue', () => {
  for (let trial = 0; trial < 20; trial++) {
    const shuffled = shuffleCards(bellineDeck.cards, bellineDeck.meta, {
      allowReversed: true,
      reversedProbability: 1.0, // Force 100% reversal where allowed!
    });
    assert.equal(shuffled.length, 53);
    const ids = new Set(shuffled.map((p) => p.card.id));
    assert.equal(ids.size, 53);

    const blueCard = shuffled.find((p) => p.card.id === 'belline_00');
    assert.ok(blueCard);
    assert.equal(blueCard.orientation, 'upright', 'La Carte Bleue must ALWAYS stay upright');

    const cut = cutDeck(shuffled, 26);
    assert.equal(cut.length, 53);
    assert.equal(cut[0].card.id, shuffled[26].card.id);

    const drawn5 = drawFromPreparedDeck(cut, 5, [0, 7, 14, 21, 52]);
    assert.equal(drawn5.length, 5);
  }
});

test('All 10 official spreads are defined with accurate slot geometry', () => {
  const ids = Object.keys(SPREAD_CATALOG);
  assert.equal(ids.length, 10);
  assert.equal(SPREAD_CATALOG.french_cross.slots.length, 5);
  assert.equal(SPREAD_CATALOG.celtic_cross.slots.length, 10);
  assert.equal(SPREAD_CATALOG.celtic_cross.slots[1].rotationYRad, Math.PI / 2);
  assert.equal(SPREAD_CATALOG.astrological_wheel.slots.length, 13);
  assert.equal(SPREAD_CATALOG.grand_tableau.slots.length, 36);
  assert.ok(getSpreadsForDeck('lenormand').some((s) => s.id === 'grand_tableau'));
  assert.ok(!getSpreadsForDeck('belline').some((s) => s.id === 'grand_tableau'));
});

test('Belline EsotericAnalyzer detects planetary dominance, Carte Bleue mitigations & canonical pairs', () => {
  const byId = (id) => bellineDeck.cards.find((c) => c.id === id);
  const drawn = [
    { slotIndex: 0, slotLabel: 'Pour', card: byId('belline_00'), orientation: 'upright' },    // Carte Bleue
    { slotIndex: 1, slotLabel: 'Contre', card: byId('belline_48'), orientation: 'upright' },  // Fatalité (Saturne)
    { slotIndex: 2, slotLabel: 'Conseil', card: byId('belline_05'), orientation: 'upright' }, // Réussite (Soleil)
    { slotIndex: 3, slotLabel: 'Réponse', card: byId('belline_04'), orientation: 'upright' }, // Nativité (Soleil)
    { slotIndex: 4, slotLabel: 'Synthèse', card: byId('belline_50'), orientation: 'upright' },// Ruine (Saturne)
  ];

  const report = analyzeReading({
    readingId: 'test_belline_01',
    deckId: 'belline',
    spreadId: 'french_cross',
    question: 'Mon projet va-t-il franchir cette étape difficile ?',
    drawnCards: drawn,
  });

  assert.ok(report.bellineMetrics);
  assert.equal(report.bellineMetrics.hasCarteBleue, true);
  assert.equal(report.bellineMetrics.carteBleueSlotIndex, 0);
  assert.equal(report.bellineMetrics.planetaryDistribution.Soleil, 2);
  assert.equal(report.bellineMetrics.planetaryDistribution.Saturne, 2);
  assert.ok(report.bellineMetrics.carteBleueMitigations.length >= 3);
  assert.ok(
    report.detectedCombinations.some((c) => c.cards.includes('belline_00') && c.cards.includes('belline_48')),
    'Should detect canonical Carte Bleue + Fatalité combination',
  );
});

test('Tarot de Marseille theosophical reduction computes exact Major Arcanum [1..22]', () => {
  assert.equal(reduceTheosophical(45), 9);  // 4+5 = 9 L'Ermite
  assert.equal(reduceTheosophical(29), 11); // 2+9 = 11 La Force
  assert.equal(reduceTheosophical(22), 22); // Le Mat
  assert.equal(reduceTheosophical(19), 19); // Le Soleil
  assert.equal(reduceTheosophical(0), 22);
});

test('Thoth / RWS Elemental Dignities accurately detect well-dignified and ill-dignified cards', () => {
  const friendly = evaluateElementalDignity('Air', 'Feu', 'Air');
  assert.equal(friendly.dignity, 'well_dignified');

  const hostile = evaluateElementalDignity('Eau', 'Feu', 'Eau');
  assert.equal(hostile.dignity, 'ill_dignified');

  const neutral = evaluateElementalDignity('Terre', 'Feu', 'Terre');
  assert.equal(neutral.dignity, 'neutral');
});

test('Petit Lenormand Grand Tableau computes exact House, Mirrors, Knight Moves and 4 Corners', () => {
  const mock36 = Array.from({ length: 36 }, (_, idx) => ({
    slotIndex: idx,
    slotLabel: `Maison ${idx + 1}`,
    orientation: 'upright',
    card: {
      ...bellineDeck.cards[1],
      id: `len_${idx + 1}`,
      deckId: 'lenormand',
      number: idx + 1,
      nameFr: `Carte ${idx + 1}`,
    },
  }));
  // Place Significator #28 at slot 10 (row 1, col 1 in 4x9 grid)
  const tmp = mock36[10].card;
  mock36[10].card = mock36[27].card;
  mock36[27].card = tmp;

  const gt = computeGrandTableauRelations(mock36, 28);
  assert.ok(gt);
  assert.equal(gt.significatorSlot, 10);
  assert.equal(gt.houseNumber, 11); // Slot 10 -> House 11
  assert.equal(gt.mirrorHorizontalSlot, 16); // row 1, col (8-1=7) -> 9+7 = 16
  assert.equal(gt.mirrorVerticalSlot, 19);   // row (3-1=2), col 1 -> 18+1 = 19
  assert.equal(gt.mirrorDiagonalSlot, 25);   // row 2, col 7 -> 18+7 = 25
  assert.deepEqual(gt.fourCornersSlots, [0, 8, 27, 35]);
  // Knight moves from (1,1): (0,3)=3, (2,3)=21, (3,0)=27, (3,2)=29
  assert.deepEqual(gt.knightsMoveSlots, [3, 21, 27, 29]);
});

test('Oracle Gé analyzer detects Seasons (#3, #24, #41, #55) and Person cards (#45-#52)', () => {
  const mockGe = [
    {
      slotIndex: 0,
      slotLabel: 'Contexte',
      orientation: 'upright',
      card: { ...bellineDeck.cards[1], id: 'ge_03', deckId: 'oracle_ge', number: 3, nameFr: 'Le Printemps', category: 'season' },
    },
    {
      slotIndex: 1,
      slotLabel: 'Personne',
      orientation: 'upright',
      card: { ...bellineDeck.cards[1], id: 'ge_50', deckId: 'oracle_ge', number: 50, nameFr: 'Le Consultant', category: 'person' },
    },
    {
      slotIndex: 2,
      slotLabel: 'Temps',
      orientation: 'upright',
      card: { ...bellineDeck.cards[1], id: 'ge_21', deckId: 'oracle_ge', number: 21, nameFr: 'Les Trois Lunes', category: 'symbolic' },
    },
  ];
  const report = analyzeReading({
    readingId: 'test_ge_01',
    deckId: 'oracle_ge',
    spreadId: 'three_cards',
    question: 'Quand ce projet va-t-il aboutir ?',
    drawnCards: mockGe,
  });
  assert.ok(report.oracleGeMetrics);
  assert.equal(report.oracleGeMetrics.detectedSeasons.length, 1);
  assert.equal(report.oracleGeMetrics.detectedSeasons[0].season, 'Le Printemps');
  assert.equal(report.oracleGeMetrics.detectedPersons[0].role, 'Le Consultant');
  assert.equal(report.oracleGeMetrics.temporalIndicators.length, 1);
});
