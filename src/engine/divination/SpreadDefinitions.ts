/**
 * ARCANA RTX — Official Catalogue of 10 Authentic Divination Spreads
 * Defines semantic slot meanings, deck compatibility, recommended camera angle,
 * and exact metric 3D table coordinates (table center = [0, 0, 0], surface Y = 0.002 m).
 */
import type { DeckId, SpreadDefinition, SpreadId, SpreadSlot } from '../../data/schema.ts';

const ALL_DECKS: DeckId[] = ['marseille', 'rws', 'belline', 'lenormand', 'thoth', 'oracle_ge'];
const Y = 0.002; // Resting height on velvet tablecloth (meters)

function buildBoxOfNineSlots(): SpreadSlot[] {
  const labels = [
    ['Passé / Pensées', 'Base mentale ou antécédents du sujet'],
    ['Présent / Tête', 'Idée dominante ou projection immédiate'],
    ['Futur / Objectif', 'Direction mentale ou évolution souhaitée'],
    ['Passé récent', 'Ce qui a directement mené à la situation'],
    ['Cœur du Tirage', 'Pivot central, essence absolue de la réponse'],
    ['Futur proche', 'Événement ou évolution imminente'],
    ['Racines / Acquis', 'Fondations matérielles ou inconscientes'],
    ['Présent concret', 'Réalité tangible et ancrage actuel'],
    ['Issue concrète', 'Résultat matériel ou conséquence proche'],
  ];
  const slots: SpreadSlot[] = [];
  const dx = 0.115;
  const dz = 0.165;
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const idx = row * 3 + col;
      slots.push({
        index: idx,
        labelFr: labels[idx][0],
        meaningRole: labels[idx][1],
        position3D: [(col - 1) * dx, Y, (row - 1) * dz],
        rotationYRad: 0,
        gridPos: [row, col],
      });
    }
  }
  return slots;
}

function buildAstrologicalWheelSlots(): SpreadSlot[] {
  const houses = [
    'Maison I — Soi & Vitalité',
    'Maison II — Finances & Valeurs',
    'Maison III — Communication & Entourage',
    'Maison IV — Foyer & Racines',
    'Maison V — Amours, Plaisirs & Créativité',
    'Maison VI — Quotidien, Travail & Hygiène',
    'Maison VII — Couple & Associations',
    'Maison VIII — Transformations & Ressources partagées',
    'Maison IX — Voyages, Études & Horizon',
    'Maison X — Carrière, Ambition & Destinée sociale',
    'Maison XI — Projets, Amis & Réseaux',
    'Maison XII — Intériorité, Épreuves & Ressources cachées',
  ];
  const radiusX = 0.34;
  const radiusZ = 0.27;
  const slots: SpreadSlot[] = houses.map((label, i) => {
    // Traditional astrological wheel starts at 9 o'clock (Ascendant = left) counter-clockwise
    const angle = Math.PI - (i * Math.PI * 2) / 12;
    return {
      index: i,
      labelFr: label,
      meaningRole: `Domaine de vie gouverné par la ${label}`,
      position3D: [+(Math.cos(angle) * radiusX).toFixed(4), Y, +(Math.sin(angle) * radiusZ).toFixed(4)],
      rotationYRad: 0,
    };
  });
  slots.push({
    index: 12,
    labelFr: 'Synthèse du Cycle',
    meaningRole: 'Clé centrale unifiant les 12 maisons de la roue annuelle',
    position3D: [0, Y + 0.001, 0],
    rotationYRad: 0,
  });
  return slots;
}

function buildGrandTableauSlots(): SpreadSlot[] {
  // Classic 4 rows x 9 columns Grand Tableau (36 cards = Houses 1..36)
  const slots: SpreadSlot[] = [];
  const dx = 0.074;
  const dz = 0.114;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 9; col++) {
      const idx = row * 9 + col;
      slots.push({
        index: idx,
        labelFr: `Maison ${idx + 1}`,
        meaningRole: `Emplacement de la Maison ${idx + 1} du Grand Tableau Lenormand`,
        position3D: [+((col - 4) * dx).toFixed(4), Y, +((row - 1.5) * dz).toFixed(4)],
        rotationYRad: 0,
        gridPos: [row, col],
      });
    }
  }
  return slots;
}

export const SPREAD_CATALOG: Record<SpreadId, SpreadDefinition> = {
  daily_single: {
    id: 'daily_single',
    nameFr: 'Carte du Jour / Conseil Instantané',
    descriptionFr: "Un tirage direct à une seule lame pour saisir l'énergie clé du jour ou recevoir un éclairage immédiat.",
    compatibleDecks: ALL_DECKS,
    cardCount: 1,
    recommendedCamera: 'seer',
    slots: [
      {
        index: 0,
        labelFr: 'Énergie & Conseil du Jour',
        meaningRole: 'Message central, tonalité dominante et posture recommandée',
        position3D: [0, Y, 0],
        rotationYRad: 0,
      },
    ],
  },

  three_cards: {
    id: 'three_cards',
    nameFr: 'Tirage à 3 Cartes (Linéaire)',
    descriptionFr: 'Passé / Présent / Futur, Situation / Défi / Conseil, ou phrase combinatoire directe au Petit Lenormand.',
    compatibleDecks: ALL_DECKS,
    cardCount: 3,
    recommendedCamera: 'seer',
    slots: [
      { index: 0, labelFr: 'Passé / Situation', meaningRole: 'Origine du sujet et contexte déjà en place', position3D: [-0.145, Y, 0], rotationYRad: 0 },
      { index: 1, labelFr: 'Présent / Défi', meaningRole: 'Cœur actuel de la dynamique ou pivot central', position3D: [0, Y, 0], rotationYRad: 0 },
      { index: 2, labelFr: 'Futur / Conseil', meaningRole: 'Évolution proche et orientation conseillée', position3D: [0.145, Y, 0], rotationYRad: 0 },
    ],
  },

  french_cross: {
    id: 'french_cross',
    nameFr: 'Tirage en Croix (5 Cartes)',
    descriptionFr: 'Grand classique francophone (Tarot de Marseille, Oracle de Belline, Oracle Gé) avec synthèse centrale.',
    compatibleDecks: ['marseille', 'belline', 'rws', 'thoth', 'oracle_ge'],
    cardCount: 5,
    recommendedCamera: 'seer',
    slots: [
      { index: 0, labelFr: 'Le Pour (Atouts)', meaningRole: 'Le consultant, ses forces et ce qui favorise la situation', position3D: [-0.18, Y, 0], rotationYRad: 0 },
      { index: 1, labelFr: 'Le Contre (Obstacle)', meaningRole: 'Défi extérieur, blocage ou ce qui résiste', position3D: [0.18, Y, 0], rotationYRad: 0 },
      { index: 2, labelFr: 'Le Conseil (Juge)', meaningRole: 'Posture juste, clé supérieure ou attitude à adopter', position3D: [0, Y, -0.175], rotationYRad: 0 },
      { index: 3, labelFr: 'La Réponse (Issue)', meaningRole: 'Résultat concret et dénouement prévisible', position3D: [0, Y, 0.175], rotationYRad: 0 },
      { index: 4, labelFr: 'La Synthèse', meaningRole: 'Sens profond unifiant tout le tirage (calculée théosophiquement en Marseille ou tirée)', position3D: [0, Y + 0.001, 0], rotationYRad: 0, isComputedSynthesis: true },
    ],
  },

  celtic_cross: {
    id: 'celtic_cross',
    nameFr: 'La Croix Celtique (10 Cartes)',
    descriptionFr: 'Méthode approfondie emblématique (10 lames avec carte centrale croisée à 90°) explorant conscient, racines et issue.',
    compatibleDecks: ['rws', 'thoth', 'marseille', 'belline'],
    cardCount: 10,
    recommendedCamera: 'zenith',
    slots: [
      { index: 0, labelFr: '1. Situation Présente', meaningRole: 'Cœur de la question ici et maintenant', position3D: [-0.11, Y, 0], rotationYRad: 0 },
      { index: 1, labelFr: '2. Le Croisement (Défi)', meaningRole: 'Force immédiate qui croise, stimule ou contrarie le présent', position3D: [-0.11, Y + 0.0025, 0], rotationYRad: Math.PI / 2 },
      { index: 2, labelFr: '3. Fondations / Inconscient', meaningRole: 'Racines profondes et motivations sous-jacentes', position3D: [-0.11, Y, 0.18], rotationYRad: 0 },
      { index: 3, labelFr: '4. Passé Récent', meaningRole: 'Événements récents qui s’éloignent encore influents', position3D: [-0.26, Y, 0], rotationYRad: 0 },
      { index: 4, labelFr: '5. Couronne / Objectif', meaningRole: 'Idéal conscient ou meilleur potentiel envisageable', position3D: [-0.11, Y, -0.18], rotationYRad: 0 },
      { index: 5, labelFr: '6. Futur Proche', meaningRole: 'Ce qui arrive dans les prochaines semaines', position3D: [0.04, Y, 0], rotationYRad: 0 },
      { index: 6, labelFr: '7. Attitude du Consultant', meaningRole: 'Position intérieure, ressources et état d’esprit', position3D: [0.24, Y, 0.22], rotationYRad: 0 },
      { index: 7, labelFr: '8. Environnement Extérieur', meaningRole: 'Entourage, influences externes et regard des autres', position3D: [0.24, Y, 0.075], rotationYRad: 0 },
      { index: 8, labelFr: '9. Espoirs & Craintes', meaningRole: 'Attentes secrètes et appréhensions profondes', position3D: [0.24, Y, -0.075], rotationYRad: 0 },
      { index: 9, labelFr: '10. Issue Finale', meaningRole: 'Aboutissement majeur si la dynamique actuelle se poursuit', position3D: [0.24, Y, -0.22], rotationYRad: 0 },
    ],
  },

  horseshoe_pyramid: {
    id: 'horseshoe_pyramid',
    nameFr: 'Fer à Cheval / Pyramide (7 Cartes)',
    descriptionFr: 'Arc d’évolution à 7 lames révélant la trajectoire complète, les influences cachées et le conseil pratique.',
    compatibleDecks: ALL_DECKS,
    cardCount: 7,
    recommendedCamera: 'table',
    slots: [
      { index: 0, labelFr: '1. Passé', meaningRole: 'Ce qui a façonné le contexte', position3D: [-0.30, Y, -0.10], rotationYRad: -0.25 },
      { index: 1, labelFr: '2. Présent', meaningRole: 'État actuel des forces', position3D: [-0.21, Y, 0.04], rotationYRad: -0.16 },
      { index: 2, labelFr: '3. Influences Cachées', meaningRole: 'Facteurs discrets à prendre en compte', position3D: [-0.11, Y, 0.14], rotationYRad: -0.08 },
      { index: 3, labelFr: '4. Obstacle Majeur', meaningRole: 'Nœud principal à dénouer', position3D: [0, Y, 0.18], rotationYRad: 0 },
      { index: 4, labelFr: '5. Entourage', meaningRole: 'Attitude des proches ou partenaires', position3D: [0.11, Y, 0.14], rotationYRad: 0.08 },
      { index: 5, labelFr: '6. Action Conseillée', meaningRole: 'Meilleur levier concret à activer', position3D: [0.21, Y, 0.04], rotationYRad: 0.16 },
      { index: 6, labelFr: '7. Dénouement', meaningRole: 'Résultat probable de la trajectoire', position3D: [0.30, Y, -0.10], rotationYRad: 0.25 },
    ],
  },

  box_of_nine: {
    id: 'box_of_nine',
    nameFr: 'Carré de 9 (3×3)',
    descriptionFr: 'Grille croisée de 9 cartes lue par lignes, colonnes, diagonales et carte centrale pivot (Lenormand & Belline).',
    compatibleDecks: ['lenormand', 'belline', 'oracle_ge', 'marseille', 'rws'],
    cardCount: 9,
    recommendedCamera: 'zenith',
    slots: buildBoxOfNineSlots(),
  },

  astrological_wheel: {
    id: 'astrological_wheel',
    nameFr: 'Roue Astrologique (12 Maisons + Synthèse)',
    descriptionFr: 'Panorama annuel complet explorant les 12 domaines de vie selon les 12 Maisons astrologiques + synthèse centrale.',
    compatibleDecks: ALL_DECKS,
    cardCount: 13,
    recommendedCamera: 'zenith',
    slots: buildAstrologicalWheelSlots(),
  },

  grand_tableau: {
    id: 'grand_tableau',
    nameFr: 'Le Grand Tableau (36 Cartes — 4×9)',
    descriptionFr: 'Méthode reine exclusive du Petit Lenormand étalant l’intégralité des 36 cartes avec Maisons, Miroirs et Sauts du Cavalier.',
    compatibleDecks: ['lenormand'],
    cardCount: 36,
    recommendedCamera: 'zenith',
    slots: buildGrandTableauSlots(),
  },

  oracle_ge_six: {
    id: 'oracle_ge_six',
    nameFr: 'Méthode des 6 Lames (Oracle Gé)',
    descriptionFr: 'Tirage officiel de Gérard Barbier combinant 2 lignes de 3 cartes pour cerner la situation, les personnes et la datation saisonnière.',
    compatibleDecks: ['oracle_ge', 'belline'],
    cardCount: 6,
    recommendedCamera: 'table',
    slots: [
      { index: 0, labelFr: '1. Contexte Présent', meaningRole: 'Climat actuel autour de la question', position3D: [-0.14, Y, -0.09], rotationYRad: 0 },
      { index: 1, labelFr: '2. Événement Clé', meaningRole: 'Fait marquant ou personne intervenante', position3D: [0, Y, -0.09], rotationYRad: 0 },
      { index: 2, labelFr: '3. Évolution Proche', meaningRole: 'Direction immédiate de la situation', position3D: [0.14, Y, -0.09], rotationYRad: 0 },
      { index: 3, labelFr: '4. Soutien / Ressource', meaningRole: 'Ce qui aide ou protège le consultant', position3D: [-0.14, Y, 0.09], rotationYRad: 0 },
      { index: 4, labelFr: '5. Vigilance / Temps', meaningRole: 'Point d’attention ou repère saisonnier', position3D: [0, Y, 0.09], rotationYRad: 0 },
      { index: 5, labelFr: '6. Résultat Final', meaningRole: 'Synthèse concrète de la prédiction', position3D: [0.14, Y, 0.09], rotationYRad: 0 },
    ],
  },

  free_table: {
    id: 'free_table',
    nameFr: 'Table Ouverte (Mode Libre)',
    descriptionFr: 'Tirez et disposez librement autant de cartes que vous le souhaitez sur le tapis de velours.',
    compatibleDecks: ALL_DECKS,
    cardCount: 0,
    recommendedCamera: 'table',
    slots: [],
  },
};

export function getSpreadById(id: SpreadId): SpreadDefinition {
  return SPREAD_CATALOG[id];
}

export function getSpreadsForDeck(deckId: DeckId): SpreadDefinition[] {
  return Object.values(SPREAD_CATALOG).filter((s) => s.compatibleDecks.includes(deckId));
}
