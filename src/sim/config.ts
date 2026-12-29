export type Act = 1 | 2;

export const UPGRADE_IDS = [
  'grease', 'turnip', 'bors', 'pies', 'piper', 'gary',
  'butter', 'ale', 'oxen', 'wizard', 'treb', 'dragon', 'nobles',
] as const;
export type UpgradeId = (typeof UPGRADE_IDS)[number];

export const RELIC_IDS = ['bors', 'opener', 'goose'] as const;
export type RelicId = (typeof RELIC_IDS)[number];

export interface UpgradeDef {
  id: UpgradeId;
  act: Act;
  costs: number[];
  /** One entry per level: the name on the bill, what it does, and the joke. */
  tiers: { name: string; does: string; quip: string }[];
}

export const TARGET_INCHES: Record<Act, number> = { 1: 12 * 12, 2: 300 * 12 };

export const TUNING = {
  basePower: { 1: 0.56, 2: 1.6 } as Record<Act, number>,
  baseCoins: { 1: 1.8, 2: 9.5 } as Record<Act, number>,
  coinPowerExponent: 0.5,
  baseBack: 6,
  backPerLevel: 2,
  strainPerSecond: { 1: 0.8, 2: 0.86 } as Record<Act, number>,
  speedUpPerHeave: 0.035,
  zoneWidth: 0.2,
  minZoneWidth: 0.12,
  zoneShrinkPerHeave: 0.005,
  perfectShare: 0.34,
  recoil: 0.32,
  syncMultiplier: 2.5,
  hypeKept: 0.45,
  hypeDecayPerSecond: 0.018,
};

export const UPGRADES: Record<UpgradeId, UpgradeDef> = {
  grease: {
    id: 'grease', act: 1, costs: [8, 70, 340],
    tiers: [
      { name: 'Goose Grease', does: 'Blade slides 50% further', quip: 'The goose has asked for a lawyer.' },
      { name: 'More Grease', does: 'Another 50% further', quip: 'It is on the crowd now.' },
      { name: 'Too Much Grease', does: 'Another 50% further', quip: 'The village has been declared a slide.' },
    ],
  },
  turnip: {
    id: 'turnip', act: 1, costs: [16, 90, 380],
    tiers: [
      { name: 'A Turnip', does: '+2 heaves before your back goes', quip: 'Your first meal since Michaelmas.' },
      { name: 'Second Turnip', does: '+2 more heaves', quip: 'Decadence.' },
      { name: 'Sack of Turnips', does: '+2 more heaves', quip: 'You are legally a turnip.' },
    ],
  },
  bors: {
    id: 'bors', act: 1, costs: [32, 160, 620],
    tiers: [
      { name: 'Cousin Bors', does: 'Hauls a rope the whole time you hold', quip: 'Strong as an ox. Slightly less articulate.' },
      { name: "Bors's Mum", does: 'Hauls too. Harder.', quip: 'She is not angry, just disappointed.' },
      { name: 'An Ox Named Kevin', does: 'Hauls most of all', quip: 'Technically also a cousin.' },
    ],
  },
  pies: {
    id: 'pies', act: 1, costs: [40, 240],
    tiers: [
      { name: 'Pie Stall', does: 'Bigger crowd, +60% coins', quip: "Don't ask what's in them." },
      { name: 'Pie Stall, With Pies', does: 'Even bigger crowd, +60% coins', quip: 'You asked what was in them.' },
    ],
  },
  piper: {
    id: 'piper', act: 1, costs: [60, 280],
    tiers: [
      { name: 'Bagpiper', does: 'Crowd frenzy builds 50% faster', quip: 'They will pay anything to make it stop.' },
      { name: 'Louder Bagpiper', does: 'Another 50% faster', quip: 'He took requests. Then ignored them.' },
    ],
  },
  gary: {
    id: 'gary', act: 1, costs: [420],
    tiers: [
      { name: 'Gary, Unlicensed Wizard', does: 'Every 3rd good pull, he floats the blade', quip: 'Learned magic from the back of a cereal sack.' },
    ],
  },
  butter: {
    id: 'butter', act: 2, costs: [90, 700, 3600],
    tiers: [
      { name: 'Royal Butter', does: 'Blade slides 60% further', quip: 'Salted. We are not animals.' },
      { name: 'Butter Moat', does: 'Another 60% further', quip: 'The siege will be delicious.' },
      { name: 'National Butter Reserve', does: 'Another 60% further', quip: 'The toast riots begin at dawn.' },
    ],
  },
  ale: {
    id: 'ale', act: 2, costs: [120, 700, 3000],
    tiers: [
      { name: "Monk's Suspicious Ale", does: '+2 heaves before your back goes', quip: 'You can no longer feel your spine. Good.' },
      { name: "Abbot's Private Ale", does: '+2 more heaves', quip: 'The label just says "SORRY".' },
      { name: 'The Forbidden Keg', does: '+2 more heaves', quip: 'It hummed when they opened it.' },
    ],
  },
  oxen: {
    id: 'oxen', act: 2, costs: [160, 900, 4000],
    tiers: [
      { name: 'Team of Oxen', does: 'Haul the whole time you hold', quip: 'Kevin has unionised.' },
      { name: 'More Oxen', does: 'Haul harder', quip: 'They voted. You are the ox now.' },
      { name: 'Excessive Oxen', does: 'Haul hardest', quip: 'Oxen as far as the eye can smell.' },
    ],
  },
  wizard: {
    id: 'wizard', act: 2, costs: [230, 1200, 4600],
    tiers: [
      { name: 'Gary, Court Wizard', does: 'Every 3rd good pull, he floats the blade', quip: 'He bought the licence. From himself.' },
      { name: 'Taller Hat', does: 'Floats it longer and faster', quip: 'All the power is in the hat.' },
      { name: 'Unreasonable Hat', does: 'Floats it on every 2nd good pull', quip: 'The hat has its own hat.' },
    ],
  },
  nobles: {
    id: 'nobles', act: 2, costs: [180, 950, 3400],
    tiers: [
      { name: 'Bored Nobles', does: '+60% coins, frenzy builds faster', quip: 'They heard someone might get hurt.' },
      { name: 'Bishop & Friends', does: '+60% coins, frenzy builds faster', quip: 'He is betting against you.' },
      { name: 'The Actual King', does: '+60% coins, frenzy builds faster', quip: 'He wants his letter opener back.' },
    ],
  },
  treb: {
    id: 'treb', act: 2, costs: [450, 1900, 6000],
    tiers: [
      { name: 'Trebuchet', does: 'Loads every 4 heaves. Hit the gold to launch!', quip: 'Miss and it throws the cow.' },
      { name: 'Bigger Trebuchet', does: 'Far bigger launches', quip: 'The cow has requested a helmet.' },
      { name: 'Trebuchet²', does: 'Loads every 3 heaves, launches bigger', quip: 'A trebuchet that throws trebuchets.' },
    ],
  },
  dragon: {
    id: 'dragon', act: 2, costs: [900, 3000, 7500],
    tiers: [
      { name: 'Confused Dragon', does: 'Adds a risky FIRE zone: huge crit pulls', quip: 'Believes you are its mother.' },
      { name: 'Dragon, Fed', does: 'Bigger fire, bigger crits', quip: 'We are short two bishops.' },
      { name: 'Dragon, Emotionally Supported', does: 'Biggest fire, biggest crits', quip: 'You ARE its mother.' },
    ],
  },
};

export const RELICS: Record<RelicId, { name: string; does: string; quip: string }> = {
  bors: {
    name: 'Sir Bors, Knighted',
    does: 'Hauls from the start, and catches your back the first time it goes each run.',
    quip: 'He thinks "Sir" is short for "Sirloin".',
  },
  opener: {
    name: 'The Letter Opener',
    does: 'Wedged in as a lever: the perfect-pull centre is twice as wide.',
    quip: 'Twelve feet long. For very thick letters.',
  },
  goose: {
    name: 'The Blessed Goose',
    does: 'The crowd starts every run half-frenzied and never calms down.',
    quip: 'It has forgiven nothing.',
  },
};

export const upgradesForAct = (act: Act): UpgradeDef[] =>
  UPGRADE_IDS.map((id) => UPGRADES[id]).filter((u) => u.act === act);
