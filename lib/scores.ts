/** What each score says, from one to ten. Shown while someone chooses, and read out with the number. */
const WORDS = [
  'Awful',
  'Nearly turned it off',
  'Not for me',
  'Had its moments',
  'It was fine',
  'Pretty decent',
  'Good',
  'Really good',
  'Brilliant',
  'A favourite',
];

export const SCORES = WORDS.map((_, i) => i + 1);

export const scoreWord = (score: number | null | undefined): string => (score ? WORDS[Math.round(score) - 1] || '' : '');
