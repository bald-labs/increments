import type { UpgradeId } from './sim/config';

export const BARKS = {
  idle1: ['I give him a week.', "My nan's stronger.", 'Is there a queue?', 'Lovely day for it.', 'Is it a play?', 'Which one is the sword?', "He's holding it wrong."],
  idle2: ['Forsooth, etc.', 'I paid for a chair.', 'Down in front!', 'Is that a DRAGON?', 'We had a smaller one.', 'I can see up his tunic.', 'Who is Gary?'],
  weak: ['Was that it?', 'Did it move?', 'I blinked.', 'Boo. Politely.', 'My soup is stronger.'],
  good: ['Ooh!', 'It moved!', 'Well I never!', 'More!', 'Long, innit?', 'STILL going?!'],
  perfect: ['Take my coins!', 'Marry me!', 'WITCHCRAFT!', 'I felt that in my knees!', 'Put me in his will!'],
  snap: ['I heard that.', "That's his spine.", 'Is there a barber?', 'Bones: not supposed to.', 'Bagsy his shoes.'],
  sync: ['HUZZAH!', 'I have gone deaf!', 'TELL THE BISHOP!', 'I must lie down!', 'AGAIN!'],
  cow: ['COW!', 'Not again!', "That's MY cow!", 'It winked at me.'],
};

export const FIRST: string[] = ['It moved! A quarter of an inch!'];

export const WAT = {
  run: ['Ow.', 'Just resting.', 'Tell mother I tried.', 'I can see my house.', 'My back is a rumour.', 'Leave me. I live here.'],
  start: ['Right.', 'Once more.', 'Ow. Ready.', 'This time.', 'Lift with the knees...'],
};

export const ARRIVE: Record<UpgradeId, string[]> = {
  grease: ['HONK.', 'It got in my shoes.', 'Everyone slid home.'],
  turnip: ['Crunch.', 'Crunch, crunch.', 'I am mostly turnip.'],
  bors: ['BORS PULL.', 'Stand up straight, Bors.', 'Moo.'],
  pies: ['Get yer pies!', 'NOW with pies!'],
  piper: ['Oh no. Bagpipes.', 'He found the loud end.'],
  gary: ['I have read ONE book.'],
  butter: ['Mind the butter.', 'The moat is spreadable.', 'We are out of toast.'],
  ale: ['Hic.', 'What is my name?', 'The keg is humming.'],
  oxen: ['Moo.', 'Moo. (Seconded.)', 'MOO.'],
  wizard: ['Fully licensed!', 'Behold: taller.', 'The hat has a hat!'],
  treb: ['The cow is fine.', 'The cow is concerned.', 'WHY.'],
  dragon: ['Mama?', 'Burp.', 'I feel seen.'],
  nobles: ['How quaint. Pull.', 'Bless this mess.', 'Is that MY sword?'],
};

export const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
