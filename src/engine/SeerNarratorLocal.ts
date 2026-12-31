/**
 * Squiky's closing words, composed only from the cards on the table: their
 * side, their place, the question. Hard cards are said plainly.
 */
import type { DrawnCard, ReadingAnalysisReport } from '../data/schema.ts';
import { chainOf, closedQuestion, faceOf, fearsBetrayal, tellsBetrayal, houseTheme, isReversed, lineAt, pairOf, placeOf, themeOf, THEME_TITLE, type Place } from './CardVoice.ts';

export interface NarrativeSection { title: string; paragraphs: string[] }
export interface SeerReadingNarrative {
  act1Opening: string;
  act2CardInsights: Array<{ slotIndex: number; heading: string; body: string; advice: string }>;
  act3Synergies: string[];
  act4Synthesis: string;
  /** The spread told in order; empty for a single card. */
  story: NarrativeSection[];
}

const named = (d: DrawnCard) => d.card.nameFr + (isReversed(d) ? ' (renversée)' : '');
const list = (names: string[]) => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} et ${names.at(-1)}`;

const PLANET: Record<string, string> = {
  Soleil: 'Le Soleil domine : tout se passe au grand jour, les succès comme l’orgueil.',
  Lune: 'La Lune domine : beaucoup de choses restent cachées, et l’humeur décide à la place de la raison.',
  Mercure: 'Mercure domine : tout passe par l’argent, les échanges et les paroles. Vérifie ce qu’on te dit.',
  'Vénus': 'Vénus domine : ce sont les sentiments qui mènent cette histoire, même si ta question parle d’autre chose.',
  Mars: 'Mars domine : c’est un tirage de conflit. Quelqu’un va se battre, et il y aura des coups.',
  Jupiter: 'Jupiter domine : tu as de l’appui et de la chance, avec le risque d’en abuser.',
  Saturne: 'Saturne domine : c’est lent, lourd, et rien ne te sera donné. Il faut durer.',
};

const STORY: readonly [string, Place[]][] = [
  ['D’où tu viens', ['past']],
  ['Où tu en es', ['now']],
  ['Ce qui bloque', ['block']],
  ['Ce qui t’aide', ['help']],
  ['Toi et les autres', ['self', 'others']],
  ['Ce que tu espères, ce que tu crains', ['hope']],
  ['Ce qu’il faut faire', ['advice']],
  ['Où ça va', ['next']],
];

function opening(cards: DrawnCard[], question: string): string {
  const tones = cards.map((d) => faceOf(d).tone);
  const hard = cards.filter((_, i) => tones[i]! < 0);
  const heavy = cards.filter((_, i) => tones[i]! <= -2);
  const good = tones.filter((t) => t > 0).length;
  const start = question ? `Tu demandes : « ${question} » ` : '';
  if (cards.length === 1) {
    const t = tones[0]!;
    return start + (t <= -2 ? 'C’est une carte dure, et je ne vais pas l’adoucir.' : t < 0 ? 'C’est une carte d’avertissement.'
      : t === 0 ? 'La carte ne tranche pas. Elle te laisse la main.' : t === 1 ? 'La carte est plutôt bonne, sous conditions.' : 'C’est une bonne carte.');
  }
  const share = hard.length / cards.length;
  const mood = share >= 0.67 ? 'Ce tirage est mauvais, et je préfère te le dire franchement.'
    : share >= 0.45 ? 'Ce tirage est difficile.'
      : share >= 0.25 ? 'Ce tirage est partagé : il y a du bon, et de vrais problèmes.'
        : hard.length ? 'Ce tirage est bon, avec une ombre à surveiller.' : 'Ce tirage est bon. Aucune carte ne menace vraiment.';
  const count = hard.length ? ` ${hard.length} ${hard.length > 1 ? 'cartes difficiles' : 'carte difficile'} sur ${cards.length}, pour ${good} ${good > 1 ? 'favorables' : 'favorable'}.` : '';
  const worst = (heavy.length ? heavy : hard).slice(0, 3).map(named);
  const weigh = worst.length ? ` Ce qui pèse le plus : ${list(worst)}.` : '';
  return start + mood + count + weigh + movement(cards);
}

/** The way the spread goes, from what is behind to what comes. */
function movement(cards: DrawnCard[]): string {
  const mean = (place: Place) => {
    const t = cards.filter((d) => placeOf(d.slotLabel) === place).map((d) => faceOf(d).tone);
    return t.length ? t.reduce((a, b) => a + b, 0) / t.length : null;
  };
  const past = mean('past'), now = mean('now'), next = mean('next');
  if (past === null || now === null || next === null || cards.length > 9) return '';
  if (past < 0 && now < 0 && next < 0) return ' C’était dur, ça l’est encore, et la suite ne rattrape rien toute seule.';
  if (past > 0 && now > 0 && next > 0) return ' Du passé à la suite, le fil tient. Tu es sur la bonne route.';
  if (now < 0 && next > 0) return ' Le plus dur, c’est maintenant. La suite se dégage.';
  if (now > 0 && next < 0) return ' Ça va mieux aujourd’hui que ça n’ira demain. Sers-toi de ce répit.';
  if (next - past >= 1.5) return ' Ça partait mal, et ça remonte.';
  if (past - next >= 1.5) return ' Ça partait bien, et ça se dégrade.';
  return '';
}

/** Straight answer to a yes-or-no question. The issue weighs as much as all
 * the other cards together. */
function answer(cards: DrawnCard[], question: string): string {
  const kind = closedQuestion(question);
  if (!kind) return '';
  const end = cards.filter((d) => placeOf(d.slotLabel) === 'next').at(-1) ?? cards.at(-1)!;
  const rest = cards.filter((d) => d !== end).map((d) => faceOf(d).tone);
  const last = faceOf(end).tone;
  const score = rest.length ? (last + rest.reduce((a, b) => a + b, 0) / rest.length) / 2 : last;
  const late = cards.some((d) => d.card.id === 'belline_51' && !isReversed(d));
  // True both ways round, whatever was hoped or dreaded.
  if (kind === 'unsure') return score >= 1 ? 'Les cartes sont bonnes pour toi.' : score >= 0.4 ? 'Les cartes sont plutôt bonnes pour toi.'
    : score > -0.4 ? 'Les cartes sont partagées. Ce n’est pas encore décidé.' : score > -1 ? 'Les cartes sont plutôt dures.' : 'Les cartes sont dures, et je ne vais pas te dire le contraire.';
  if (kind === 'fear' && score > -0.5 && fearsBetrayal(question)) {
    const witness = cards.find((d) => placeOf(d.slotLabel) !== 'past' && tellsBetrayal(d));
    if (witness) return `Je ne peux pas te dire non : il y a ${named(witness)} sur la table, et on te cache quelque chose.`;
  }
  // One card alone keeps its shades: « sous conditions » is not a plain yes.
  if (kind === 'wish' && !rest.length && Math.abs(last) === 1) return last > 0 ? 'Plutôt oui, si tu fais ta part.' : 'Plutôt non, en l’état.';
  if (kind === 'fear') return score >= 0.5 ? 'Non, les cartes ne confirment pas ta crainte.'
    : score <= -0.5 ? 'Les cartes vont dans le sens de ta crainte. Cherche des faits avant d’agir.' : 'Rien ne confirme ta crainte, rien ne l’écarte non plus.';
  return score >= 1 ? (late ? 'Oui, mais plus tard que tu ne l’espères.' : 'Oui.')
    : score >= 0.4 ? (late ? 'Plutôt oui, avec du retard.' : 'Plutôt oui, si tu fais ta part.')
      : score > -0.4 ? 'Ni oui ni non. Ce n’est pas encore décidé.' : score > -1 ? 'Plutôt non, en l’état.' : 'Non, pas comme ça.';
}

/** Grand Tableau: each life domain has its own card, read with its neighbours. */
const KEY_CARDS: readonly [number, string][] = [[24, 'Amour'], [35, 'Travail'], [34, 'Argent'], [5, 'Santé']];
function tableau(cards: DrawnCard[]): NarrativeSection[] {
  return KEY_CARDS.flatMap(([number, title]) => {
    const i = cards.findIndex((d) => d.card.number === number), key = cards[i];
    if (!key) return [];
    const near = [i % 9 ? cards[i - 1] : undefined, i % 9 < 8 ? cards[i + 1] : undefined].filter((d): d is DrawnCard => !!d);
    return [{ title, paragraphs: near.map((d) => `${key.card.nameFr} et ${d.card.nameFr} — ${chainOf(key, d) ?? faceOf(d).now}`) }];
  });
}

function story(cards: DrawnCard[]): NarrativeSection[] {
  if (cards.length === 36 && cards[0]!.card.deckId === 'lenormand') return tableau(cards);
  if (cards.length < 2) return [];
  if (cards.length > 13) return [];
  const houses = cards.filter((d) => placeOf(d.slotLabel) === 'house');
  if (houses.length) {
    // Twelve houses are too many to tell: only the strongest, both ways.
    const strongest = [...houses].sort((a, b) => Math.abs(faceOf(b).tone) - Math.abs(faceOf(a).tone) || faceOf(a).tone - faceOf(b).tone).slice(0, 5)
      .sort((a, b) => a.slotIndex - b.slotIndex);
    return [{ title: 'Les maisons qui parlent le plus', paragraphs: strongest.map((d) => {
      const theme = houseTheme(d.slotLabel), f = faceOf(d);
      return `${d.slotLabel.replace(/^Maison \S+ — /, '')} — ${named(d)}. ${(theme && f[theme]) || f.now}`;
    }) }];
  }
  return STORY.map(([title, places]) => ({
    title,
    paragraphs: cards.filter((d) => places.includes(placeOf(d.slotLabel))).map((d) => `${named(d)} — ${lineAt(d)}`),
  })).filter((s) => s.paragraphs.length > 0);
}

export function composeSeerReading(report: ReadingAnalysisReport): SeerReadingNarrative {
  const cards = report.drawnCards;
  const question = report.question.trim();
  const theme = themeOf(question);
  const faces = cards.map(faceOf);

  let act1Opening = opening(cards, question);
  const dominant = report.bellineMetrics?.dominantPlanet;
  if (dominant && PLANET[dominant]) act1Opening += ' ' + (theme === 'love' ? PLANET[dominant].replace(', même si ta question parle d’autre chose', '') : PLANET[dominant]);
  if (report.marseilleMetrics && cards.length > 1) {
    act1Opening += ` L’arcane de synthèse, celui qui résume le tirage, porte le numéro ${report.marseilleMetrics.synthesisArcanumNumber}.`;
  }
  const gt = report.lenormandMetrics?.grandTableau;
  if (gt) act1Opening += ` Dans ce Grand Tableau, ta carte, ${cards[gt.significatorSlot]!.card.nameFr}, tombe dans la Maison ${gt.houseNumber} (${gt.houseCardName}).`;

  const act2CardInsights = cards.map((d, i) => ({
    slotIndex: d.slotIndex,
    heading: `${d.slotLabel} : ${d.card.displayNumeral ? `${d.card.displayNumeral} · ` : ''}${d.card.nameFr}${isReversed(d) ? ' (renversée)' : ''}${d.card.groupOrSuit ? ` — ${d.card.groupOrSuit}` : ''}`,
    body: cards.length > 1 ? lineAt(d) : faces[i]!.sense,
    advice: faces[i]!.advice,
  }));

  const act3Synergies: string[] = [];
  const add = (a: DrawnCard, b: DrawnCard, meaning: string) =>
    act3Synergies.push(`${a.card.nameFr} + ${b.card.nameFr} : ${meaning}`);
  if (report.deckId !== 'lenormand') {
    // Darkest pairs first: they are what the player must not miss.
    const pairs = cards.flatMap((a, i) => cards.slice(i + 1).flatMap((b) => {
      const meaning = pairOf(a, b);
      return meaning ? [{ a, b, meaning, tone: Math.min(faceOf(a).tone, faceOf(b).tone) }] : [];
    })).sort((x, y) => x.tone - y.tone);
    for (const { a, b, meaning } of pairs.slice(0, 5)) add(a, b, meaning);
    const softened = cards.filter((d) => d.card.id !== 'belline_00' && faceOf(d).tone < 0).map(named);
    if (report.bellineMetrics?.hasCarteBleue && softened.length) {
      act3Synergies.push(`La Carte Bleue amortit ${list(softened)}. Elle réduit la casse, elle n’efface rien.`);
    }
    act3Synergies.push(...(report.marseilleMetrics?.gazeInteractions.slice(0, 2) ?? []));
  } else {
    // Neighbours on the table: rows of three, rows of nine, or one line.
    const width = cards.length === 9 ? 3 : gt ? 9 : cards.length;
    const me = gt?.significatorSlot;
    const chains = cards.slice(1).flatMap((b, i) => {
      const a = cards[i]!, meaning = (i + 1) % width ? chainOf(a, b) : null;
      // In the Grand Tableau, only what surrounds the player is told here.
      if (!meaning || (me !== undefined && (Math.floor(i / 9) !== Math.floor(me / 9) || Math.abs(i + 0.5 - me) > 2))) return [];
      return [{ a, b, meaning }];
    });
    for (const { a, b, meaning } of chains.slice(0, 9)) add(a, b, meaning);
    if (gt) {
      const at = (slots: (number | null)[]) => slots.filter((s): s is number => s !== null)
        .map((s) => cards[s]?.card.nameFr).filter(Boolean).join(' · ');
      const mirrors = at([gt.mirrorHorizontalSlot, gt.mirrorVerticalSlot, gt.mirrorDiagonalSlot]);
      const knights = at(gt.knightsMoveSlots);
      if (mirrors) act3Synergies.push(`En miroir de ta carte : ${mirrors}.`);
      if (knights) act3Synergies.push(`Au saut du cavalier, les influences cachées : ${knights}.`);
      act3Synergies.push(`Aux quatre coins, le cadre du tirage : ${at(gt.fourCornersSlots)}.`);
    }
  }

  const told = story(cards);
  const verdictNow = cards.length <= 13 ? answer(cards, question) : '';
  if (theme && cards.length <= 13) {
    // The issue answers first, then the heaviest card that is not already past.
    const last = cards.filter((d) => placeOf(d.slotLabel) === 'next').at(-1) ?? cards.at(-1)!;
    const rest = cards.filter((d) => d !== last);
    const today = rest.filter((d) => placeOf(d.slotLabel) !== 'past');
    const other = (today.length ? today : rest)
      .sort((a, b) => Math.abs(faceOf(b).tone) - Math.abs(faceOf(a).tone))[0];
    const themed = [last, other].flatMap((d) => d && faceOf(d)[theme] ? [`${named(d)} — ${faceOf(d)[theme]}`] : []);
    if (themed.length) told.unshift({ title: `Ta question : ${THEME_TITLE[theme].toLowerCase()}`, paragraphs: [verdictNow, ...themed].filter(Boolean) });
  } else if (verdictNow) told.unshift({ title: 'Ta question', paragraphs: [verdictNow] });

  const end = cards.filter((d) => placeOf(d.slotLabel) === 'next').at(-1) ?? cards.at(-1);
  const endFace = end && faceOf(end);
  let act4Synthesis = '';
  if (end && endFace) {
    // A disaster on the way counts, even when the very last card smiles.
    const storm = cards.find((d) => d !== end && placeOf(d.slotLabel) === 'next' && faceOf(d).tone <= -2);
    const verdict = cards.length === 1 ? ''
      : storm && endFace.tone > 0 ? `Le tirage finit sur ${named(end)}, mais sur le chemin il y a ${named(storm)} : il y aura des dégâts avant. ` : endFace.tone <= -2 ? `Le tirage finit sur ${named(end)} : si rien ne change, ça finit mal. `
      : endFace.tone < 0 ? `Le tirage finit sur ${named(end)}, et ce n’est pas une bonne sortie. `
        : endFace.tone === 0 ? `Le tirage finit sur ${named(end)} : rien n’est joué. `
          : `Le tirage finit sur ${named(end)}, et c’est une sortie favorable. `;
    act4Synthesis = verdict + (endFace.trap ? `${isReversed(end) ? 'Le pire' : 'Le piège'} : ${endFace.trap.charAt(0).toLowerCase()}${endFace.trap.slice(1)} ` : '') + endFace.advice;
  }

  return { act1Opening, act2CardInsights, act3Synergies, act4Synthesis, story: told };
}
