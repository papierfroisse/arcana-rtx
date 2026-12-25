/**
 * ARCANA RTX — Guided Interactive Story Script for the White Pigeon Oracle ("La Colombe de Rhosgobel")
 * Drives the intuitive 7-step narrative consultation flow (Welcome -> Deck -> Spread -> Question ->
 * Ritual Shuffle/Cut -> Interactive Draw -> Guided Card-by-Card Explanation -> Final Synthesis)
 * strictly grounded in the official card encyclopedia & deterministic EsotericAnalyzer report.
 */
import type { DrawnCard, ReadingAnalysisReport } from '../data/schema.ts';
import { composeSeerReading } from './SeerNarratorLocal.ts';

export type StoryStep =
  | 'welcome'
  | 'choose_spread'
  | 'ask_question'
  | 'ritual_shuffle'
  | 'draw_cards'
  | 'reveal_guide'
  | 'synthesis';

export interface PigeonSpeech {
  mood: 'warm' | 'curious' | 'mystic' | 'joyful';
  title: string;
  text: string;
  subtext?: string;
}

export function getWelcomeSpeech(): PigeonSpeech {
  return {
    mood: 'warm',
    title: 'La Colombe de Rhosgobel',
    text: 'Rou-cou… Entre te réchauffer près de l’âtre, voyageur. Les braises sont douces et les lames dorées attendent sur le chêne. Quel jeu veux-tu que je sorte pour toi aujourd’hui ?',
  };
}

export function getChooseSpreadSpeech(deckName: string): PigeonSpeech {
  return {
    mood: 'curious',
    title: 'La Colombe prépare les lames…',
    text: `J’ai posé ${deckName} sur le lin. Quelle profondeur de lecture souhaites-tu pour cette consultation ?`,
  };
}

export function getAskQuestionSpeech(deckName: string, spreadName: string): PigeonSpeech {
  return {
    mood: 'curious',
    title: 'Confie ton intention au feu',
    text: `Très beau choix : ${spreadName} avec ${deckName}. Avant que je ne mêle les cartes, quelle question habite ton esprit en ce moment ?`,
  };
}

export function getRitualShuffleSpeech(question: string): PigeonSpeech {
  const qSnippet = question.trim()
    ? `Je garde ta question « ${question.trim()} » bien au chaud.`
    : 'J’accueille ton silence et ton intention libre.';
  return {
    mood: 'mystic',
    title: 'Le Rituel du Mélange',
    text: `${qSnippet} Tu peux encore battre ou couper le paquet autant de fois que ton intuition te le dit, puis nous étalerons les lames sur la table.`,
  };
}

export function getDrawPromptSpeech(drawnCount: number, totalSlots: number, remainingInDeck: number): PigeonSpeech {
  if (totalSlots === 0) {
    return {
      mood: 'curious',
      title: `Table Libre · ${drawnCount} lame${drawnCount > 1 ? 's' : ''}`,
      text:
        drawnCount === 0
          ? 'Glisse sur les cartes et touche celle qui t’appelle — ou laisse-moi la piocher au bec !'
          : `${drawnCount} carte${drawnCount > 1 ? 's' : ''} posée${drawnCount > 1 ? 's' : ''} (${remainingInDeck} restantes). Pioches-en d’autres ou retourne-les quand tu veux.`,
    };
  }
  const nextNum = Math.min(totalSlots, drawnCount + 1);
  return {
    mood: 'curious',
    title: `Choisis la lame ${nextNum} sur ${totalSlots}`,
    text:
      drawnCount === 0
        ? 'Passe sur l’éventail et touche une carte : je sautillerai la chercher au bec pour toi !'
        : `Encore ${totalSlots - drawnCount} lame${totalSlots - drawnCount > 1 ? 's' : ''} à choisir pour achever ton tirage.`,
  };
}

export function getReadyToRevealSpeech(totalSlots: number): PigeonSpeech {
  return {
    mood: 'mystic',
    title: 'Les lames sont posées',
    text: `Voilà tes ${totalSlots} lame${totalSlots > 1 ? 's' : ''} déposées face cachée devant le feu. Touche la première carte — ou appuie ci-dessous pour que je les dévoile et te les raconte une par une !`,
  };
}

export function getCardRevealSpeech(drawn: DrawnCard, revealedCount: number, totalSlots: number): PigeonSpeech {
  const c = drawn.card;
  const isBlue = c.id === 'belline_00';
  const isRev = drawn.orientation === 'reversed' && c.meanings.reversedOrIllDignified.applicableAsReversed;
  const essence = isRev ? c.meanings.reversedOrIllDignified.generalEssence : c.meanings.upright.generalEssence;
  const advice = isRev ? c.meanings.reversedOrIllDignified.correctiveAdvice : c.meanings.upright.advice;
  const numLabel = c.displayNumeral ? `n°${c.displayNumeral} · ` : 'Talisman · ';
  const orientLabel = isRev ? ' (renversée)' : '';
  const stepTag = totalSlots > 0 ? `(${revealedCount}/${totalSlots}) ` : '';

  const intro = isBlue
    ? 'Rou-cou !! Quelle grâce — La Carte Bleue vient d’apparaître sous mes ailes ! '
    : c.correspondences.polarity === 'très_favorable'
      ? 'Belle lumière sur le tapis ! '
      : '';

  return {
    mood: isBlue || c.correspondences.polarity === 'très_favorable' ? 'joyful' : 'warm',
    title: `${stepTag}${drawn.slotLabel} — ${numLabel}${c.nameFr}${orientLabel}`,
    text: `${intro}${essence}`,
    subtext: `Conseil de la Colombe : ${advice}`,
  };
}

export function getFinalSynthesisSpeech(report: ReadingAnalysisReport): PigeonSpeech {
  const n = composeSeerReading(report);
  const topSynergy = n.act3Synergies[0] ? ` ${n.act3Synergies[0]}` : '';
  return {
    mood: report.bellineMetrics?.hasCarteBleue || report.polaritySummary.overallClimate === 'lumineux' ? 'joyful' : 'warm',
    title: 'Synthèse de la Colombe',
    text: `${n.act1Opening}${topSynergy}`,
    subtext: n.act4Synthesis,
  };
}

// Optional native French speech synthesis for the White Pigeon Oracle
let activeUtterance: SpeechSynthesisUtterance | null = null;

export function stopOracleSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  activeUtterance = null;
}

export function speakOracleFrench(text: string, onEnd?: () => void): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = 'fr-FR';
  utter.rate = 0.94;
  utter.pitch = 1.02;
  const voices = window.speechSynthesis.getVoices();
  const frVoice = voices.find((v) => v.lang.toLowerCase().startsWith('fr'));
  if (frVoice) utter.voice = frVoice;
  utter.onend = () => {
    activeUtterance = null;
    onEnd?.();
  };
  utter.onerror = () => {
    activeUtterance = null;
    onEnd?.();
  };
  activeUtterance = utter;
  window.speechSynthesis.speak(utter);
  return true;
}

export function isOracleSpeaking(): boolean {
  return activeUtterance !== null && typeof window !== 'undefined' && window.speechSynthesis?.speaking;
}
