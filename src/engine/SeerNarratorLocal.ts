/**
 * ARCANA RTX — Madame Séléné Structured 4-Act Consultation Narrator
 * Built strictly on the deterministic ReadingAnalysisReport (zero hallucination).
 * Ready to seamlessly hand off the same structured context to a live LLM + TTS endpoint in Phase 4.
 */
import type { ReadingAnalysisReport } from '../data/schema.ts';

export interface SeerReadingNarrative {
  act1Opening: string;
  act2CardInsights: Array<{
    slotIndex: number;
    heading: string;
    body: string;
    advice: string;
  }>;
  act3Synergies: string[];
  act4Synthesis: string;
}

export function composeSeerReading(report: ReadingAnalysisReport): SeerReadingNarrative {
  const questionLabel = report.question.trim()
    ? `Pour votre question « ${report.question.trim()} »`
    : 'Dans le silence de cette consultation';

  // Act 1: Atmosphere & Planetary / Elemental Dominants
  const climateText: Record<typeof report.polaritySummary.overallClimate, string> = {
    lumineux: 'd’une grande clarté et particulièrement porteuse d’ouverture',
    équilibré: 'nuancée et équilibrée, vous laissant toute votre marge de libre arbitre',
    contrasté: 'contrastée : des appuis solides côtoient des points de vigilance précis',
    exigeant: 'exigeante, invitant à la lucidité, à la patience et à des ajustements constructifs',
  };

  let schoolPhrase = '';
  if (report.bellineMetrics) {
    const dom = report.bellineMetrics.dominantPlanet;
    if (report.bellineMetrics.hasCarteBleue) {
      schoolPhrase +=
        ' La présence talismanique de La Carte Bleue enveloppe l’ensemble de votre tirage d’un véritable bouclier protecteur.';
    }
    if (dom) {
      schoolPhrase += ` L’astre dominant de ce tirage est ${dom}, qui imprime sa tonalité sur la dynamique actuelle.`;
    }
  } else if (report.marseilleMetrics) {
    schoolPhrase += ` Selon la réduction théosophique du Tarot de Marseille (somme ${report.marseilleMetrics.theosophicalRawSum}), l’arcane de synthèse qui gouverne le sens profond du tirage porte le rang ${report.marseilleMetrics.synthesisArcanumNumber}.`;
  } else if (report.lenormandMetrics) {
    schoolPhrase += ' En tradition Petit Lenormand, les lames se lisent en combinaisons directes (nom + modificateur), sans carte renversée.';
    if (report.lenormandMetrics.grandTableau) {
      const gt = report.lenormandMetrics.grandTableau;
      schoolPhrase += ` Dans ce Grand Tableau, le Consultant occupe la Maison ${gt.houseNumber} (${gt.houseCardName}).`;
    }
  }

  const act1Opening = `${questionLabel}, l’atmosphère qui se dégage des lames est ${climateText[report.polaritySummary.overallClimate]}.${schoolPhrase}`;

  // Act 2: Card-by-Card Reading
  const act2CardInsights = report.drawnCards.map((d) => {
    const orient = d.orientation === 'reversed' ? ' (renversée)' : '';
    const inset = d.card.playingCardInset ? ` · ${d.card.playingCardInset.rank} de ${d.card.playingCardInset.suit}` : '';
    const planetTag = d.card.groupOrSuit ? ` — ${d.card.groupOrSuit}` : '';
    const m = d.card.meanings.upright;
    const rev = d.card.meanings.reversedOrIllDignified;

    const body =
      d.orientation === 'reversed' && rev.applicableAsReversed
        ? `${rev.generalEssence} Expression retenue ou bloquée : ${rev.blockedOrShadowExpression}`
        : `${m.generalEssence} Sur le plan concret : ${m.work}`;

    const advice =
      d.orientation === 'reversed' && rev.applicableAsReversed
        ? rev.correctiveAdvice
        : m.advice;

    return {
      slotIndex: d.slotIndex,
      heading: `${d.slotLabel} : ${d.card.displayNumeral ? `${d.card.displayNumeral} · ` : ''}${d.card.nameFr}${orient}${inset}${planetTag}`,
      body,
      advice,
    };
  });

  // Act 3: Synergies, Mitigations, Marseille Gazes, Lenormand Grand Tableau & Canonical Pairs
  const act3Synergies: string[] = [];
  if (report.bellineMetrics?.carteBleueMitigations.length) {
    act3Synergies.push(...report.bellineMetrics.carteBleueMitigations);
  }
  if (report.marseilleMetrics?.gazeInteractions.length) {
    act3Synergies.push(...report.marseilleMetrics.gazeInteractions);
  }
  if (report.lenormandMetrics?.directionalNotes.length) {
    act3Synergies.push(...report.lenormandMetrics.directionalNotes.slice(0, 4));
  }
  if (report.lenormandMetrics?.grandTableau) {
    const gt = report.lenormandMetrics.grandTableau;
    const mirrors = [gt.mirrorHorizontalSlot, gt.mirrorVerticalSlot, gt.mirrorDiagonalSlot]
      .filter((s): s is number => s !== null)
      .map((s) => report.drawnCards[s]?.card.nameFr)
      .filter(Boolean);
    const knights = gt.knightsMoveSlots
      .map((s) => report.drawnCards[s]?.card.nameFr)
      .filter(Boolean);
    const corners = gt.fourCornersSlots
      .map((s) => report.drawnCards[s]?.card.nameFr)
      .filter(Boolean);
    if (mirrors.length) act3Synergies.push(`Miroirs du Consultant (fils d’or 3D) : ${mirrors.join(' · ')}.`);
    if (knights.length) act3Synergies.push(`Sauts du Cavalier (influences cachées, arcs bleus 3D) : ${knights.join(' · ')}.`);
    if (corners.length) act3Synergies.push(`Les 4 Coins du Grand Tableau (cadre global) : ${corners.join(' · ')}.`);
  }
  for (const combo of report.detectedCombinations) {
    act3Synergies.push(`Association majeure « ${combo.names[0]} + ${combo.names[1]} » : ${combo.meaning}`);
  }
  if (act3Synergies.length === 0) {
    act3Synergies.push(
      `L’équilibre des polarités (${report.polaritySummary.favorableCount} favorable(s), ${report.polaritySummary.neutralCount} neutre(s), ${report.polaritySummary.challengingCount} défi(s)) montre une évolution graduelle où chaque carte éclaire la suivante.`,
    );
  }

  // Act 4: Benevolent Synthesis & Free Will Reminder
  const lastCard = report.drawnCards[report.drawnCards.length - 1];
  const anchorAdvice = lastCard ? lastCard.card.meanings.upright.advice : 'Avancez avec confiance et discernement.';
  const act4Synthesis = `En synthèse, la lame finale « ${lastCard?.card.nameFr ?? ''} » vous invite à retenir ce cap : ${anchorAdvice} Rappelez-vous toujours que les cartes éclairent les tendances présentes ; vos décisions conscientes restent souveraines.`;

  return {
    act1Opening,
    act2CardInsights,
    act3Synergies,
    act4Synthesis,
  };
}
