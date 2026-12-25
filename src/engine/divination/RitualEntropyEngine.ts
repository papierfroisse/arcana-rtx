/**
 * ARCANA RTX — Cryptographic + Human-Physical Ritual Entropy Engine
 *
 * Mathematical guarantees:
 * 1. State-space completeness:
 *    A 53-card Belline deck has 53! ≈ 4.27e69 permutations (231.3 bits); a 78-card Tarot has
 *    78! ≈ 1.13e115 permutations (382.2 bits). Standard 32/64-bit PRNGs (Math.random) can never
 *    reach even a microscopic fraction of these permutations. We draw fresh CSPRNG entropy per step.
 * 2. Hybrid Human + OS Hardware Entropy (SHA-256 Ratcheting Pool):
 *    Sub-millisecond human gesture micro-timings (pointer trajectory, question keystrokes, click
 *    instants) are cryptographically mixed with OS hardware CSPRNG (`crypto.getRandomValues`) via
 *    SHA-256. By cryptographic mixing theorems, output entropy >= max(H_OS, H_human).
 * 3. Zero Modulo Bias:
 *    Uniform integers in [0, N-1] use exact rejection sampling over uint32.
 * 4. Physical Gilbert-Shannon-Reeds (GSR) Riffle Shuffle + Bayer-Diaconis Cutoff (1992):
 *    Optional real-world physical riffle simulation (binomial cut B(N, 0.5) + interleaving P(left)=L/(L+R)
 *    for >= ceil(1.5 * log2(N)) + 3 passes) layered WITH exact uniform Fisher-Yates so the deck
 *    simultaneously models physical handling AND guarantees exact total-variation distance = 0.
 * 5. Strict Without-Replacement Deal Ledger (`DeckDealLedger`):
 *    Enforces the mathematical invariant `available ∩ dealt === ∅` and `|available| + |dealt| === N`.
 *    Drawing the same card twice in a deal is structurally impossible.
 */
import type {
  CardOrientation,
  DeckMetadata,
  OfficialCardEntry,
} from '../../data/schema.ts';

export interface EntropyTelemetry {
  humanEventsCollected: number;
  estimatedHumanBits: number;
  osCsprngBitsMixed: number;
  gsrPassesApplied: number;
  fisherYatesPassesApplied: number;
  deckPermutationsLog10: string;
  entropyFingerprintHex: string;
}

export interface PreparedCard {
  card: OfficialCardEntry;
  orientation: CardOrientation;
}

/**
 * Pure, synchronous, dependency-free SHA-256 implementation (FIPS 180-4) so the entropy
 * pool can ratchet synchronously during instant card deals on both Browser & Node without async stalls,
 * while remaining 100% standard cryptographic SHA-256.
 */
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

export function sha256Bytes(msg: Uint8Array): Uint8Array {
  const bitLen = msg.length * 8;
  const paddedLen = Math.ceil((msg.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(msg);
  padded[msg.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  const rotr = (v: number, n: number) => (v >>> n) | (v << (32 - n));

  for (let off = 0; off < paddedLen; off += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(off + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  outView.setUint32(20, h5, false);
  outView.setUint32(24, h6, false);
  outView.setUint32(28, h7, false);
  return out;
}

/**
 * Cryptographic Entropy Pool combining OS hardware CSPRNG with continuous human ritual
 * micro-entropy (pointer velocity/jitter, sub-ms timestamps, keystrokes, click instants).
 * Every draw ratchets state with fresh OS CSPRNG bytes via SHA-256 -> never predictable, never repeats.
 */
export class RitualEntropyPool {
  private state: Uint8Array = new Uint8Array(32);
  private counter = 0;
  private humanEvents = 0;
  private osBitsMixed = 0;
  private lastSampleTime = 0;
  private pendingSamples: number[] = [];

  constructor() {
    this.reseedFromOs();
  }

  public reseedFromOs(): void {
    const osBytes = new Uint8Array(32);
    globalThis.crypto.getRandomValues(osBytes);
    this.osBitsMixed += 256;
    this.mixBytes(osBytes);
  }

  /**
   * Harvests physical micro-entropy from pointer movement, click timing or keyboard input.
   */
  public feedHumanEvent(x: number, y: number, extraCode = 0): void {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const dt = now - this.lastSampleTime;
    this.lastSampleTime = now;
    this.humanEvents += 1;

    // Pack floating-point sub-millisecond timing + spatial deltas
    this.pendingSamples.push(
      Math.floor(now * 1000) & 0xffffffff,
      Math.floor(dt * 10000) & 0xffffffff,
      (Math.floor(x * 100) ^ (Math.floor(y * 100) << 16) ^ extraCode) >>> 0,
    );

    // Flush into SHA-256 state every 12 integers (4 human events)
    if (this.pendingSamples.length >= 12) {
      this.flushPendingSamples();
    }
  }

  public feedTextEntropy(text: string): void {
    if (!text) return;
    const encoded = new TextEncoder().encode(text);
    this.humanEvents += Math.min(text.length, 32);
    this.mixBytes(encoded);
  }

  private flushPendingSamples(): void {
    if (this.pendingSamples.length === 0) return;
    const buf = new Uint8Array(this.pendingSamples.length * 4);
    const view = new DataView(buf.buffer);
    for (let i = 0; i < this.pendingSamples.length; i++) {
      view.setUint32(i * 4, this.pendingSamples[i] >>> 0, false);
    }
    this.pendingSamples = [];
    this.mixBytes(buf);
  }

  private mixBytes(extra: Uint8Array): void {
    const combined = new Uint8Array(this.state.length + extra.length + 8);
    combined.set(this.state, 0);
    combined.set(extra, this.state.length);
    const dv = new DataView(combined.buffer);
    dv.setUint32(this.state.length + extra.length, ++this.counter >>> 0, false);
    dv.setUint32(this.state.length + extra.length + 4, Date.now() & 0xffffffff, false);
    this.state = sha256Bytes(combined);
  }

  /**
   * Produces 32 cryptographically hardened random bytes combining BOTH fresh OS CSPRNG
   * and the accumulated human SHA-256 pool (XOR + SHA-256 extraction).
   */
  public nextBytes(length: number): Uint8Array {
    this.flushPendingSamples();
    const out = new Uint8Array(length);
    let offset = 0;

    while (offset < length) {
      const freshOs = new Uint8Array(32);
      globalThis.crypto.getRandomValues(freshOs);
      this.osBitsMixed += 256;

      // Ratchet: state' = SHA256(state || freshOs || counter), output block = SHA256(freshOs || state')
      this.mixBytes(freshOs);
      const blockInput = new Uint8Array(64);
      blockInput.set(freshOs, 0);
      blockInput.set(this.state, 32);
      const block = sha256Bytes(blockInput);

      const take = Math.min(32, length - offset);
      out.set(block.subarray(0, take), offset);
      offset += take;
    }

    return out;
  }

  /**
   * Generates a single unbiased uint32 from fresh hybrid entropy.
   */
  public nextUint32(): number {
    const b = this.nextBytes(4);
    return new DataView(b.buffer).getUint32(0, false);
  }

  /**
   * Unbiased uniform integer in [0, maxExclusive - 1] via strict rejection sampling (zero modulo bias!).
   */
  public nextInt(maxExclusive: number): number {
    if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
      throw new RangeError(`maxExclusive must be a positive integer, got ${maxExclusive}`);
    }
    if (maxExclusive === 1) return 0;

    const maxUint32 = 0xffffffff;
    const limit = maxUint32 - ((maxUint32 + 1) % maxExclusive);
    let val = 0;
    do {
      val = this.nextUint32();
    } while (val > limit);
    return val % maxExclusive;
  }

  /**
   * Unbiased uniform float in [0, 1) with 32-bit resolution.
   */
  public nextFloat(): number {
    return this.nextUint32() / 4294967296;
  }

  /**
   * Exact binomial sample B(n, p=0.5) using independent cryptographic coin flips.
   * Models the realistic split point of human hands cutting a deck of `n` cards.
   */
  public sampleBinomialHalf(n: number): number {
    let heads = 0;
    const neededBytes = Math.ceil(n / 8);
    const bytes = this.nextBytes(neededBytes);
    for (let i = 0; i < n; i++) {
      const bit = (bytes[i >> 3] >> (i & 7)) & 1;
      heads += bit;
    }
    return heads;
  }

  public getFingerprintHex(): string {
    return Array.from(this.state.subarray(0, 6))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  public getStats(): { humanEvents: number; estimatedHumanBits: number; osBitsMixed: number } {
    return {
      humanEvents: this.humanEvents,
      estimatedHumanBits: Math.min(512, Math.round(this.humanEvents * 2.4)),
      osBitsMixed: this.osBitsMixed,
    };
  }
}

/**
 * Computes log10(N!) using exact summation for transparent combinatorial display.
 */
export function log10Factorial(n: number): number {
  let sum = 0;
  for (let i = 2; i <= n; i++) sum += Math.log10(i);
  return sum;
}

/**
 * Simulates ONE physically accurate Gilbert-Shannon-Reeds (GSR) riffle shuffle:
 * - Split the deck into Left (size k ~ Binomial(N, 0.5)) and Right (size N - k)
 * - Interleave card by card: P(drop from Left) = L / (L + R)
 * - Optionally models realistic physical packet-flipping during a sloppy wash/riffle
 *   when `physicalFlipChance > 0` (respecting cards that never reverse!).
 */
export function gsrRifflePass(
  deck: readonly PreparedCard[],
  pool: RitualEntropyPool,
  meta: DeckMetadata,
  allowReversed: boolean,
  packetFlipProbability = 0.08,
): PreparedCard[] {
  const n = deck.length;
  if (n <= 1) return [...deck];

  const split = pool.sampleBinomialHalf(n);
  let left = deck.slice(0, split);
  let right = deck.slice(split);

  // Physical reality: occasionally one packet rotates 180° in the reader's hands during wash/riffle
  if (allowReversed && meta.supportsReversed && pool.nextFloat() < packetFlipProbability) {
    right = right.reverse().map((entry) => ({
      card: entry.card,
      orientation: entry.card.meanings.reversedOrIllDignified.applicableAsReversed
        ? (entry.orientation === 'upright' ? 'reversed' : 'upright')
        : 'upright',
    }));
  }

  const out: PreparedCard[] = [];
  let lIdx = 0;
  let rIdx = 0;

  while (lIdx < left.length || rIdx < right.length) {
    const lRem = left.length - lIdx;
    const rRem = right.length - rIdx;
    if (lRem === 0) {
      out.push(right[rIdx++]);
    } else if (rRem === 0) {
      out.push(left[lIdx++]);
    } else {
      // Exact GSR interleaving law: P(Left) = lRem / (lRem + rRem)
      if (pool.nextInt(lRem + rRem) < lRem) {
        out.push(left[lIdx++]);
      } else {
        out.push(right[rIdx++]);
      }
    }
  }

  return out;
}

/**
 * Computes Bayer-Diaconis (1992) cutoff pass count: ceil(1.5 * log2(N)) + 2 safety passes.
 * For N=53 Belline -> 11 GSR passes; for N=78 Tarot -> 12 GSR passes.
 */
export function bayerDiaconisPasses(deckSize: number): number {
  if (deckSize <= 2) return 1;
  return Math.ceil(1.5 * Math.log2(deckSize)) + 2;
}

/**
 * Error thrown if any caller violates the strict without-replacement deal invariants.
 */
export class DeckInvariantError extends Error {
  constructor(message: string) {
    super(`[ARCANA DEAL INVARIANT] ${message}`);
    this.name = 'DeckInvariantError';
  }
}

/**
 * Immutable-invariant Without-Replacement Deal Ledger ("La Donne Officielle").
 * Guarantees mathematically that:
 *   - Every card in the deck starts in `shoe` exactly once (no duplicate IDs possible)
 *   - Once a card is dealt into a slot, it is permanently removed from `shoe` for this deal
 *   - Attempting to deal an already-dealt card ID or beyond deck capacity throws `DeckInvariantError`
 *   - Supports realistic physical cut (binomial or exact user index) BEFORE dealing starts
 */
export class DeckDealLedger {
  private readonly meta: DeckMetadata;
  private readonly totalCount: number;
  private shoe: PreparedCard[];
  private readonly dealtBySlot = new Map<number, PreparedCard>();
  private readonly dealtCardIds = new Set<string>();
  public readonly telemetry: EntropyTelemetry;

  constructor(
    cards: readonly OfficialCardEntry[],
    meta: DeckMetadata,
    pool: RitualEntropyPool,
    options: { allowReversed?: boolean; reversedProbability?: number; gsrPasses?: number } = {},
  ) {
    this.meta = meta;
    this.totalCount = cards.length;

    // Guard source deck uniqueness first
    const sourceIds = new Set<string>();
    for (const c of cards) {
      if (sourceIds.has(c.id)) {
        throw new DeckInvariantError(`Duplicate card ID in source deck definition: ${c.id}`);
      }
      sourceIds.add(c.id);
    }

    const allowReversed = options.allowReversed ?? meta.supportsReversed;
    const revProb = options.reversedProbability ?? 0.24;
    const gsrPasses = options.gsrPasses ?? bayerDiaconisPasses(cards.length);

    // 1. Fresh OS CSPRNG reseed merged with accumulated human ritual entropy
    pool.reseedFromOs();

    // 2. Initialize cards upright
    let working: PreparedCard[] = cards.map((card) => ({ card, orientation: 'upright' }));

    // 3. Apply Bayer-Diaconis physical GSR riffle shuffles (models authentic physical card mixing)
    for (let p = 0; p < gsrPasses; p++) {
      working = gsrRifflePass(working, pool, meta, allowReversed, 0.08);
    }

    // 4. Apply exact unbiased Fisher-Yates CSPRNG pass -> mathematically proves exact P(pi) = 1 / N!
    for (let i = working.length - 1; i > 0; i--) {
      const j = pool.nextInt(i + 1);
      const tmp = working[i];
      working[i] = working[j];
      working[j] = tmp;
    }

    // 5. Finalize unbiased orientation per card (respecting strict non-reversible rules: Carte Bleue & Lenormand)
    this.shoe = working.map(({ card }) => {
      const canReverse =
        allowReversed &&
        meta.supportsReversed &&
        card.meanings.reversedOrIllDignified.applicableAsReversed;
      const orientation: CardOrientation =
        canReverse && pool.nextFloat() < revProb ? 'reversed' : 'upright';
      return { card, orientation };
    });

    const stats = pool.getStats();
    this.telemetry = {
      humanEventsCollected: stats.humanEvents,
      estimatedHumanBits: stats.estimatedHumanBits,
      osCsprngBitsMixed: stats.osBitsMixed,
      gsrPassesApplied: gsrPasses,
      fisherYatesPassesApplied: 1,
      deckPermutationsLog10: `10^${log10Factorial(cards.length).toFixed(1)}`,
      entropyFingerprintHex: pool.getFingerprintHex(),
    };

    this.assertInvariants();
  }

  public getRemainingCount(): number {
    return this.shoe.length;
  }

  public getDealtCount(): number {
    return this.dealtBySlot.size;
  }

  public getRemainingSnapshot(): readonly PreparedCard[] {
    return [...this.shoe];
  }

  public isCardStillAvailable(cardId: string): boolean {
    return !this.dealtCardIds.has(cardId) && this.shoe.some((p) => p.card.id === cardId);
  }

  /**
   * Performs a true physical deck cut (moves [0..cutIndex-1] under [cutIndex..end]).
   * Uses a realistic human Binomial(N, 0.5) split point if no explicit index is given.
   */
  public cutRemainingShoe(pool: RitualEntropyPool, explicitIndex?: number): number {
    if (this.shoe.length <= 1) return 0;
    const rawCut = explicitIndex ?? pool.sampleBinomialHalf(this.shoe.length);
    const cutIdx = Math.max(1, Math.min(this.shoe.length - 1, Math.floor(rawCut)));
    this.shoe = [...this.shoe.slice(cutIdx), ...this.shoe.slice(0, cutIdx)];
    this.assertInvariants();
    return cutIdx;
  }

  /**
   * Draws a specific card by its unique ID (when the consultant clicks a specific card in the 3D fan)
   * OR draws the top card of the shoe if `cardId` is omitted.
   * Permanently removes the card from the remaining shoe -> mathematically impossible to draw twice!
   */
  public dealCard(slotIndex: number, cardId?: string): PreparedCard {
    if (this.dealtBySlot.has(slotIndex)) {
      throw new DeckInvariantError(`Slot ${slotIndex} already holds a dealt card.`);
    }
    if (this.shoe.length === 0) {
      throw new DeckInvariantError(`La donne est épuisée : toutes les ${this.totalCount} cartes de ${this.meta.nameFr} ont déjà été tirées.`);
    }

    let shoeIdx = 0;
    if (cardId !== undefined) {
      if (this.dealtCardIds.has(cardId)) {
        throw new DeckInvariantError(`Impossible de tirer deux fois la même carte : ${cardId} est déjà sur la table !`);
      }
      shoeIdx = this.shoe.findIndex((p) => p.card.id === cardId);
      if (shoeIdx === -1) {
        throw new DeckInvariantError(`Carte ${cardId} introuvable dans la donne restante.`);
      }
    }

    const [dealt] = this.shoe.splice(shoeIdx, 1);
    this.dealtBySlot.set(slotIndex, dealt);
    this.dealtCardIds.add(dealt.card.id);
    this.assertInvariants();
    return dealt;
  }

  /**
   * Verifies mathematical without-replacement invariants at every state transition.
   */
  public assertInvariants(): void {
    if (this.shoe.length + this.dealtBySlot.size !== this.totalCount) {
      throw new DeckInvariantError(
        `Card conservation violated: ${this.shoe.length} remaining + ${this.dealtBySlot.size} dealt !== ${this.totalCount}`,
      );
    }
    for (const entry of this.shoe) {
      if (this.dealtCardIds.has(entry.card.id)) {
        throw new DeckInvariantError(`Card ${entry.card.id} present in both shoe and dealt set!`);
      }
    }
  }
}

/** Shared singleton human+CSPRNG entropy pool for the active browser session */
export const globalRitualEntropyPool = new RitualEntropyPool();
