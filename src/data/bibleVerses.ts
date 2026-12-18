export interface BibleVerse {
  id: string;
  reference: string;
  text: string;
  theme: 'strength' | 'endurance' | 'discipline' | 'courage' | 'perseverance';
  reflection?: string;
}

export const BIBLE_VERSES: BibleVerse[] = [
  {
    id: 'phil-4-13',
    reference: 'Philippians 4:13',
    text: 'I can do all things through Christ who strengthens me.',
    theme: 'strength',
    reflection: 'Divine power sustains your effort when biological reserves feel depleted.',
  },
  {
    id: 'isa-40-29',
    reference: 'Isaiah 40:29',
    text: 'He gives power to the faint, and to him who has no might he increases strength.',
    theme: 'strength',
    reflection: 'When muscular failure is reached, restoration and divine energy follow.',
  },
  {
    id: 'isa-40-31',
    reference: 'Isaiah 40:31',
    text: 'But they who wait for the Lord shall renew their strength; they shall mount up with wings like eagles; they shall run and not be weary; they shall walk and not faint.',
    theme: 'endurance',
    reflection: 'Patience and recovery renew what momentary effort expends.',
  },
  {
    id: '1cor-9-24',
    reference: '1 Corinthians 9:24-25',
    text: 'Do you not know that in a race all the runners run, but only one receives the prize? So run that you may obtain it. Every athlete exercises self-control in all things.',
    theme: 'discipline',
    reflection: 'True high-intensity training requires total mental and physical self-control.',
  },
  {
    id: '1cor-9-27',
    reference: '1 Corinthians 9:27',
    text: 'But I discipline my body and keep it under control, lest after preaching to others I myself should be disqualified.',
    theme: 'discipline',
    reflection: 'Master your flesh through relentless devotion and focused form.',
  },
  {
    id: '2tim-1-7',
    reference: '2 Timothy 1:7',
    text: 'For God gave us a spirit not of fear but of power and love and self-control.',
    theme: 'courage',
    reflection: 'Approach the heavy set with courage, confidence, and unwavering purpose.',
  },
  {
    id: 'josh-1-9',
    reference: 'Joshua 1:9',
    text: 'Have I not commanded you? Be strong and courageous. Do not be frightened, and do not be dismayed, for the Lord your God is with you wherever you go.',
    theme: 'courage',
    reflection: 'Step up to the iron without fear—conviction precedes victory.',
  },
  {
    id: 'gal-6-9',
    reference: 'Galatians 6:9',
    text: 'And let us not grow weary of doing good, for in due season we will reap, if we do not give up.',
    theme: 'perseverance',
    reflection: 'Consistent progressive overload reaps monumental physical transformation.',
  },
  {
    id: 'heb-12-11',
    reference: 'Hebrews 12:11',
    text: 'For the moment all discipline seems painful rather than pleasant, but later it yields the peaceful fruit of righteousness to those who have been trained by it.',
    theme: 'discipline',
    reflection: 'The momentary pain of mechanical failure yields lasting resilience.',
  },
  {
    id: 'rom-5-3-4',
    reference: 'Romans 5:3-4',
    text: 'Not only that, but we rejoice in our sufferings, knowing that suffering produces endurance, and endurance produces character, and character produces hope.',
    theme: 'endurance',
    reflection: 'Every difficult repetition constructs both muscle tissue and unshakeable character.',
  },
  {
    id: 'prov-24-10',
    reference: 'Proverbs 24:10',
    text: 'If you faint in the day of adversity, your strength is small.',
    theme: 'strength',
    reflection: 'True strength is forged during the deepest grind at the end of the set.',
  },
  {
    id: 'ps-28-7',
    reference: 'Psalm 28:7',
    text: 'The Lord is my strength and my shield; in him my heart trusts, and I am helped; my heart exults, and with my song I give thanks to him.',
    theme: 'strength',
    reflection: 'Give thanks for health, breath, and the capacity to push beyond limits.',
  },
  {
    id: 'col-3-23',
    reference: 'Colossians 3:23',
    text: 'Whatever you do, work heartily, as for the Lord and not for men.',
    theme: 'discipline',
    reflection: 'Execute every rep with complete honesty and supreme standard of effort.',
  },
  {
    id: 'ps-18-32',
    reference: 'Psalm 18:32',
    text: 'The God who equipped me with strength and made my way blameless.',
    theme: 'strength',
    reflection: 'Honor your physical vessel by training with deliberate intensity.',
  },
  {
    id: '2tim-4-7',
    reference: '2 Timothy 4:7',
    text: 'I have fought the good fight, I have finished the race, I have kept the faith.',
    theme: 'perseverance',
    reflection: 'Finish every workout knowing nothing was left in the tank.',
  },
  {
    id: 'ps-46-1',
    reference: 'Psalm 46:1',
    text: 'God is our refuge and strength, a very present help in trouble.',
    theme: 'strength',
    reflection: 'Draw upon an inexhaustible foundation when the load feels overwhelming.',
  },
  {
    id: 'prov-27-17',
    reference: 'Proverbs 27:17',
    text: 'Iron sharpens iron, and one man sharpens another.',
    theme: 'discipline',
    reflection: 'Surround your mind with excellence and allow the resistance to hone your will.',
  },
  {
    id: '1thess-5-11',
    reference: '1 Thessalonians 5:11',
    text: 'Therefore encourage one another and build one another up, just as you are doing.',
    theme: 'courage',
    reflection: 'Build your body and spirit up to serve others with greater vigor.',
  },
];

let lastVerseIndex = -1;

export function getRandomBibleVerse(): BibleVerse {
  let index = Math.floor(Math.random() * BIBLE_VERSES.length);
  if (index === lastVerseIndex && BIBLE_VERSES.length > 1) {
    index = (index + 1) % BIBLE_VERSES.length;
  }
  lastVerseIndex = index;
  return BIBLE_VERSES[index];
}
