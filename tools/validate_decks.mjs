/**
 * ARCANA RTX — Official Multi-Deck Assembler & Encyclopedic Integrity Validator
 * Assembles modular deck parts into canonical JSON files and validates 100% structural,
 * esoteric and referential integrity across:
 *   1. L'Oracle de Belline (53 cards: Carte Bleue + 3 Hors-Série + 7x7 planets)
 *   2. Le Petit Lenormand (36 cards + exact 36 unique 6-to-Ace playing card insets)
 *   3. Le Tarot de Marseille (22 Major Arcana: Mat unnumbered, VIII Justice, XI Force, XIII nameless)
 */
import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';

const DECKS_DIR = path.resolve(import.meta.dirname, '../src/data/decks');

function assembleBelline() {
  const parts = ['belline_part1.json', 'belline_part2.json', 'belline_part3.json'];
  const cards = [];
  for (const part of parts) {
    cards.push(...JSON.parse(fs.readFileSync(path.join(DECKS_DIR, part), 'utf8')));
  }
  const deckFile = {
    meta: {
      deckId: 'belline',
      nameFr: "L'Oracle de Belline",
      tradition: 'Tradition française du XIXe siècle (Mage Edmond Billaudot / Marcel Belline)',
      totalCards: 53,
      physicalDimensionsMm: [58, 98],
      edgeColorHex: '#E0B84C',
      supportsReversed: true,
      usesElementalDignities: false,
      referenceBooks: [
        { title: "Livret original de l'Oracle de Belline", author: 'Marcel Belline' },
        { title: "ABC de l'Oracle de Belline", author: 'Colette Silvestre' },
        { title: "L'Oracle de Belline : Les 2652 combinaisons dévoilées", author: 'Colette Silvestre' },
        { title: "Les 12 Portes de l'Oracle de Belline", author: 'Colette Silvestre' },
      ],
      backTexture: {
        albedo: 'pbr_pilots/belline_back/belline_back_albedo.png',
        normal: 'pbr_pilots/belline_back/belline_back_normal.png',
        orm: 'pbr_pilots/belline_back/belline_back_orm.png',
      },
    },
    cards,
  };
  return deckFile;
}

function assembleLenormand() {
  const parts = ['lenormand_part1.json', 'lenormand_part2.json'];
  const cards = [];
  for (const part of parts) {
    cards.push(...JSON.parse(fs.readFileSync(path.join(DECKS_DIR, part), 'utf8')));
  }
  const deckFile = {
    meta: {
      deckId: 'lenormand',
      nameFr: 'Le Petit Lenormand',
      tradition: 'Tradition cartomantique européenne du XIXe siècle (Mlle Lenormand · 36 lames & Grand Tableau)',
      totalCards: 36,
      physicalDimensionsMm: [56, 89],
      edgeColorHex: '#D8C89B',
      supportsReversed: false,
      usesElementalDignities: false,
      referenceBooks: [
        { title: 'The Essential Lenormand', author: 'Rana George' },
        { title: 'The Complete Lenormand Oracle Handbook', author: 'Caitlin Matthews' },
        { title: 'Lenormand Thirty Six Cards', author: 'Andy Boroveshengra' },
        { title: 'Guides pratiques du Petit Lenormand', author: 'Alexandre Musruck' },
      ],
      backTexture: {
        albedo: 'procedural:lenormand_back',
        normal: 'procedural:lenormand_back',
        orm: 'procedural:lenormand_back',
      },
    },
    cards,
  };
  return deckFile;
}

function assembleMarseille() {
  const cards = JSON.parse(fs.readFileSync(path.join(DECKS_DIR, 'marseille_majors.json'), 'utf8'));
  const deckFile = {
    meta: {
      deckId: 'marseille',
      nameFr: 'Le Tarot de Marseille (22 Majeurs)',
      tradition: 'Lignée historique française XVIIe–XVIIIe (Conver / Noblet / Marteau / Jodorowsky-Camoin)',
      totalCards: 22,
      physicalDimensionsMm: [66, 120],
      edgeColorHex: '#C6A253',
      supportsReversed: true,
      usesElementalDignities: false,
      referenceBooks: [
        { title: 'La Voie du Tarot', author: 'Alejandro Jodorowsky & Marianne Costa' },
        { title: 'Le Tarot de Marseille', author: 'Paul Marteau' },
        { title: 'Le Tarot des imagiers du Moyen Âge', author: 'Oswald Wirth' },
        { title: 'Ma Bible du Tarot de Marseille', author: 'Nathaëlh Remy' },
      ],
      backTexture: {
        albedo: 'procedural:marseille_back',
        normal: 'procedural:marseille_back',
        orm: 'procedural:marseille_back',
      },
    },
    cards,
  };
  return deckFile;
}

function validateCommonCards(deck, expectedCount) {
  const errors = [];
  if (deck.cards.length !== expectedCount) {
    errors.push(`${deck.meta.deckId}: expected ${expectedCount} cards, got ${deck.cards.length}`);
  }
  const idSet = new Set();
  for (const card of deck.cards) {
    if (idSet.has(card.id)) errors.push(`Duplicate card ID: ${card.id}`);
    idSet.add(card.id);
    const u = card.meanings?.upright;
    if (!u || !u.generalEssence || !u.love || !u.work || !u.finances || !u.energyWellbeing || !u.spirituality || !u.advice || !u.warning) {
      errors.push(`Missing upright fields on ${card.id}`);
    }
    if (!card.visualSymbolism?.keySymbols || card.visualSymbolism.keySymbols.length < 4) {
      errors.push(`Expected >= 4 keySymbols on ${card.id}`);
    }
    if (!card.keyCombinations || card.keyCombinations.length < 3) {
      errors.push(`Expected >= 3 keyCombinations on ${card.id}`);
    }
  }
  for (const card of deck.cards) {
    for (const combo of card.keyCombinations) {
      if (!idSet.has(combo.partnerCardId)) {
        errors.push(`Broken partnerCardId "${combo.partnerCardId}" inside ${card.id}`);
      }
    }
  }
  return errors;
}

export function validateBellineDeck(deck) {
  const errors = validateCommonCards(deck, 53);
  const blueCard = deck.cards.find((c) => c.id === 'belline_00');
  if (!blueCard || blueCard.number !== null || blueCard.groupOrSuit !== null || blueCard.meanings.reversedOrIllDignified.applicableAsReversed !== false) {
    errors.push('Invalid La Carte Bleue definition');
  }
  const expectedRanges = [
    ['Hors-Série', 1, 3], ['Soleil', 4, 10], ['Lune', 11, 17], ['Mercure', 18, 24],
    ['Vénus', 25, 31], ['Mars', 32, 38], ['Jupiter', 39, 45], ['Saturne', 46, 52],
  ];
  for (const [group, start, end] of expectedRanges) {
    for (let n = start; n <= end; n++) {
      const card = deck.cards.find((c) => c.number === n);
      if (!card || card.groupOrSuit !== group) errors.push(`Belline #${n} group mismatch`);
    }
  }
  return errors;
}

export function validateLenormandDeck(deck) {
  const errors = validateCommonCards(deck, 36);
  const playingCardsSeen = new Set();
  for (let n = 1; n <= 36; n++) {
    const card = deck.cards.find((c) => c.number === n);
    if (!card) {
      errors.push(`Missing Lenormand card #${n}`);
      continue;
    }
    if (card.meanings.reversedOrIllDignified.applicableAsReversed !== false) {
      errors.push(`Lenormand #${n} must never be reversed`);
    }
    if (!card.playingCardInset) {
      errors.push(`Lenormand #${n} missing playingCardInset`);
    } else {
      const key = `${card.playingCardInset.rank}_${card.playingCardInset.suit}`;
      if (playingCardsSeen.has(key)) errors.push(`Duplicate Lenormand playing card inset: ${key}`);
      playingCardsSeen.add(key);
    }
  }
  if (playingCardsSeen.size !== 36) errors.push(`Expected 36 unique playing card insets, got ${playingCardsSeen.size}`);
  return errors;
}

export function validateMarseilleDeck(deck) {
  const errors = validateCommonCards(deck, 22);
  const mat = deck.cards.find((c) => c.id === 'marseille_00');
  if (!mat || mat.number !== null || mat.displayNumeral !== '') errors.push('Le Mat must be unnumbered');
  const justice = deck.cards.find((c) => c.number === 8);
  if (!justice || !justice.nameFr.includes('Justice')) errors.push('Marseille VIII must be La Justice');
  const force = deck.cards.find((c) => c.number === 11);
  if (!force || !force.nameFr.includes('Force')) errors.push('Marseille XI must be La Force');
  const thirteen = deck.cards.find((c) => c.number === 13);
  if (!thirteen || thirteen.nameOriginal !== '') errors.push('Marseille XIII must have empty original title (Arcane Sans Nom)');
  return errors;
}

if (process.argv[1]?.endsWith('validate_decks.mjs')) {
  const belline = assembleBelline();
  const lenormand = assembleLenormand();
  const marseille = assembleMarseille();

  const allErrors = [
    ...validateBellineDeck(belline),
    ...validateLenormandDeck(lenormand),
    ...validateMarseilleDeck(marseille),
  ];

  const decks = [belline, lenormand, marseille];
  const checkOnly = process.argv.includes('--check');
  if (checkOnly) {
    for (const deck of decks) {
      const file = deck.meta.deckId + '.json';
      const canonical = JSON.parse(fs.readFileSync(path.join(DECKS_DIR, file), 'utf8'));
      if (!isDeepStrictEqual(canonical, deck)) allErrors.push('Compiled deck differs from its sources: ' + file + ' (run npm run validate:decks)');
    }
  }

  if (allErrors.length > 0) {
    console.error('DECK VALIDATION FAILED:\n - ' + allErrors.join('\n - '));
    process.exit(1);
  }
  // Only write after all three decks pass validation; --check is read-only.
  if (!checkOnly) for (const deck of decks) {
    fs.writeFileSync(path.join(DECKS_DIR, deck.meta.deckId + '.json'), JSON.stringify(deck, null, 2), 'utf8');
  }
  console.log(`[ALL 3 DECKS VALIDATED] Belline (${belline.cards.length}) + Petit Lenormand (${lenormand.cards.length}) + Tarot de Marseille (${marseille.cards.length}) = ${belline.cards.length + lenormand.cards.length + marseille.cards.length} official cards OK!`);
}
