/**
 * ARCANA RTX — Mathematical & Statistical Randomness Proof Suite
 * Empirically verifies:
 *  1. FIPS 180-4 SHA-256 exact test vector
 *  2. Strict Without-Replacement DeckDealLedger invariants (0 duplicates across 106,000 draws)
 *  3. Pearson Chi-Squared (χ²) uniformity test on rejection-sampling nextInt(53)
 *  4. Pearson Chi-Squared (χ²) positional uniformity on full GSR + Fisher-Yates deals
 *  5. Bayer-Diaconis physical GSR riffle convergence (Spearman rank correlation -> 0)
 *  6. Shannon entropy > 7.99 / 8.00 bits/byte on hybrid OS CSPRNG + human SHA-256 pool
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  sha256Bytes,
  RitualEntropyPool,
  DeckDealLedger,
  DeckInvariantError,
  gsrRifflePass,
  bayerDiaconisPasses,
} from '../src/engine/divination/RitualEntropyEngine.ts';

const bellineDeck = JSON.parse(
  fs.readFileSync(path.resolve(import.meta.dirname, '../src/data/decks/belline.json'), 'utf8'),
);

function bytesToHex(bytes) {
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
}

test('1. SHA-256 matches official FIPS 180-4 test vector ("abc")', () => {
  const digest = sha256Bytes(new TextEncoder().encode('abc'));
  assert.equal(
    bytesToHex(digest),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  );
});

test('2. Strict Without-Replacement DeckDealLedger: 0 duplicates across 2,000 full 53-card deals (106,000 draws)', () => {
  const pool = new RitualEntropyPool();
  for (let d = 0; d < 2000; d++) {
    const ledger = new DeckDealLedger(bellineDeck.cards, bellineDeck.meta, pool, { gsrPasses: 2 });
    // Perform a realistic binomial cut before dealing
    ledger.cutRemainingShoe(pool);
    assert.equal(ledger.getRemainingCount(), 53);

    const seen = new Set();
    for (let slot = 0; slot < 53; slot++) {
      const dealt = ledger.dealCard(slot);
      assert.ok(!seen.has(dealt.card.id), `Duplicate card dealt: ${dealt.card.id}`);
      seen.add(dealt.card.id);
      assert.equal(ledger.isCardStillAvailable(dealt.card.id), false);
    }
    assert.equal(seen.size, 53);
    assert.equal(ledger.getRemainingCount(), 0);

    // Must throw DeckInvariantError if attempting a 54th card!
    assert.throws(() => ledger.dealCard(53), DeckInvariantError);
  }

  // Explicit double-draw guard test by card ID and slot
  const guardLedger = new DeckDealLedger(bellineDeck.cards, bellineDeck.meta, pool);
  const first = guardLedger.dealCard(0, 'belline_05');
  assert.equal(first.card.id, 'belline_05');
  assert.throws(() => guardLedger.dealCard(1, 'belline_05'), DeckInvariantError);
  assert.throws(() => guardLedger.dealCard(0, 'belline_01'), DeckInvariantError);
});

test('3. Pearson Chi-Squared (χ²) uniformity test on rejection-sampling nextInt(53) over 53,000 draws', () => {
  const pool = new RitualEntropyPool();
  pool.feedHumanEvent(412.5, 298.2, 1);
  pool.feedTextEntropy('Test de distribution uniforme sans biais modulo');

  const buckets = new Int32Array(53);
  const N = 53000;
  for (let i = 0; i < N; i++) {
    buckets[pool.nextInt(53)] += 1;
  }

  const expected = N / 53; // 1000.0
  let chiSq = 0;
  for (let k = 0; k < 53; k++) {
    const diff = buckets[k] - expected;
    chiSq += (diff * diff) / expected;
  }
  console.log(`   [STAT] nextInt(53) over ${N} draws -> χ²(df=52) = ${chiSq.toFixed(2)} (theoretical mean=52, 99.9% CI=[18, 92])`);
  assert.ok(chiSq >= 18 && chiSq <= 92, `χ² out of uniform confidence bounds: ${chiSq}`);
});

test('4. Positional uniformity χ² on full Belline deals (5,300 shuffles -> slot 0 distribution)', () => {
  const pool = new RitualEntropyPool();
  const countsByCard = new Map(bellineDeck.cards.map((c) => [c.id, 0]));
  const trials = 5300; // expected = 100 per card

  for (let t = 0; t < trials; t++) {
    const ledger = new DeckDealLedger(bellineDeck.cards, bellineDeck.meta, pool, { gsrPasses: 3 });
    const top = ledger.dealCard(0);
    countsByCard.set(top.card.id, countsByCard.get(top.card.id) + 1);
    if (top.card.id === 'belline_00') {
      assert.equal(top.orientation, 'upright', 'La Carte Bleue must never reverse');
    }
  }

  const expected = trials / 53;
  let chiSq = 0;
  for (const count of countsByCard.values()) {
    const diff = count - expected;
    chiSq += (diff * diff) / expected;
  }
  console.log(`   [STAT] Full Belline deals slot-0 uniformity (${trials} deals) -> χ²(df=52) = ${chiSq.toFixed(2)} (mean=52)`);
  assert.ok(chiSq >= 18 && chiSq <= 92, `Slot-0 χ² out of bounds: ${chiSq}`);
});

test('5. Bayer-Diaconis physical GSR riffle convergence (11 passes drop Spearman rank correlation to ~0)', () => {
  const pool = new RitualEntropyPool();
  const passes = bayerDiaconisPasses(53);
  assert.equal(passes, 11);

  const n = 53;
  const initialIndex = new Map(bellineDeck.cards.map((c, idx) => [c.id, idx]));
  let sumRho = 0;
  const trials = 400;

  for (let t = 0; t < trials; t++) {
    let deck = bellineDeck.cards.map((card) => ({ card, orientation: 'upright' }));
    for (let p = 0; p < passes; p++) {
      deck = gsrRifflePass(deck, pool, bellineDeck.meta, false, 0);
    }
    // Spearman rank correlation vs initial sorted order
    let sumD2 = 0;
    for (let i = 0; i < n; i++) {
      const d = i - initialIndex.get(deck[i].card.id);
      sumD2 += d * d;
    }
    const rho = 1 - (6 * sumD2) / (n * (n * n - 1));
    sumRho += rho;
  }

  const meanRho = sumRho / trials;
  console.log(`   [STAT] Pure GSR (${passes} Bayer-Diaconis passes, ${trials} trials) -> mean Spearman ρ = ${meanRho.toFixed(4)} (ideal=0.0000)`);
  assert.ok(Math.abs(meanRho) < 0.04, `Expected near-zero rank correlation after ${passes} GSR passes, got ${meanRho}`);
});

test('6. Shannon entropy of hybrid RitualEntropyPool bytes exceeds 7.99 / 8.00 bits/byte', () => {
  const pool = new RitualEntropyPool();
  for (let i = 0; i < 30; i++) {
    pool.feedHumanEvent(i * 13.7, i * 9.3, i);
  }
  const sampleSize = 65536;
  const bytes = pool.nextBytes(sampleSize);
  const freq = new Int32Array(256);
  for (let i = 0; i < sampleSize; i++) freq[bytes[i]] += 1;

  let H = 0;
  for (let b = 0; b < 256; b++) {
    if (freq[b] > 0) {
      const p = freq[b] / sampleSize;
      H -= p * Math.log2(p);
    }
  }
  console.log(`   [STAT] Hybrid SHA-256 + CSPRNG Pool Shannon Entropy (${sampleSize} bytes) = ${H.toFixed(5)} / 8.00000 bits/byte`);
  assert.ok(H > 7.99, `Expected Shannon entropy > 7.99 bits/byte, got ${H}`);
});
