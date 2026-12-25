/**
 * ARCANA RTX — Cryptographic Ritual Shuffler & Card Drawing Engine
 * Delegates to RitualEntropyEngine (OS CSPRNG + Human SHA-256 Entropy Pool +
 * Bayer-Diaconis GSR Riffle Shuffle + Unbiased Rejection-Sampling Fisher-Yates +
 * Strict Without-Replacement DeckDealLedger).
 */
import type { DeckMetadata, OfficialCardEntry } from '../../data/schema.ts';
import {
  DeckDealLedger,
  RitualEntropyPool,
  globalRitualEntropyPool,
  type PreparedCard,
} from './RitualEntropyEngine.ts';

export type { PreparedCard } from './RitualEntropyEngine.ts';
export { DeckDealLedger, DeckInvariantError, RitualEntropyPool, globalRitualEntropyPool } from './RitualEntropyEngine.ts';

/**
 * Unbiased cryptographic integer in [0, maxExclusive - 1] using rejection sampling.
 */
export function cryptoRandomInt(maxExclusive: number, pool: RitualEntropyPool = globalRitualEntropyPool): number {
  return pool.nextInt(maxExclusive);
}

/**
 * Cryptographic uniform float in [0, 1).
 */
export function cryptoRandomFloat(pool: RitualEntropyPool = globalRitualEntropyPool): number {
  return pool.nextFloat();
}

export interface RitualShuffleOptions {
  /** Number of GSR riffle passes before exact Fisher-Yates (default: Bayer-Diaconis cutoff) */
  passes?: number;
  /** Allow reversed card orientations where supported by the deck & card */
  allowReversed?: boolean;
  /** Probability of a card being reversed when allowed (default 0.24) */
  reversedProbability?: number;
  /** Optional custom entropy pool */
  entropyPool?: RitualEntropyPool;
}

/**
 * Creates a strict without-replacement DeckDealLedger using hybrid OS CSPRNG + human entropy,
 * Bayer-Diaconis physical GSR riffles, and exact uniform Fisher-Yates.
 */
export function createRitualDeal(
  cards: readonly OfficialCardEntry[],
  meta: DeckMetadata,
  options: RitualShuffleOptions = {},
): DeckDealLedger {
  const pool = options.entropyPool ?? globalRitualEntropyPool;
  return new DeckDealLedger(cards, meta, pool, {
    allowReversed: options.allowReversed,
    reversedProbability: options.reversedProbability,
    gsrPasses: options.passes,
  });
}

/**
 * Performs an unbiased cryptographic shuffle without mutating the source array.
 */
export function shuffleCards(
  cards: readonly OfficialCardEntry[],
  meta: DeckMetadata,
  options: RitualShuffleOptions = {},
): PreparedCard[] {
  const ledger = createRitualDeal(cards, meta, options);
  return [...ledger.getRemainingSnapshot()];
}

/**
 * Ritual manual cut of the deck at a given split index (0 < cutIndex < deck.length).
 * Moves the top portion [0..cutIndex-1] beneath the bottom portion [cutIndex..end].
 */
export function cutDeck<T>(deck: readonly T[], cutIndex: number): T[] {
  if (deck.length <= 1) return [...deck];
  const clamped = Math.max(1, Math.min(deck.length - 1, Math.floor(cutIndex)));
  return [...deck.slice(clamped), ...deck.slice(0, clamped)];
}

/**
 * Draws `count` cards without replacement from explicit user-selected fan indices, or from the top.
 */
export function drawFromPreparedDeck(
  deck: readonly PreparedCard[],
  count: number,
  selectedIndices?: readonly number[],
): PreparedCard[] {
  if (count > deck.length) {
    throw new RangeError(`Cannot draw ${count} cards from deck of size ${deck.length}`);
  }
  if (!selectedIndices || selectedIndices.length === 0) {
    return deck.slice(0, count);
  }
  const used = new Set<number>();
  const result: PreparedCard[] = [];
  for (const idx of selectedIndices) {
    if (idx < 0 || idx >= deck.length || used.has(idx)) {
      throw new RangeError(`Invalid or duplicate card selection index: ${idx}`);
    }
    used.add(idx);
    result.push(deck[idx]);
    if (result.length === count) break;
  }
  if (result.length < count) {
    throw new RangeError(`Expected ${count} selected indices, got ${result.length}`);
  }
  return result;
}
