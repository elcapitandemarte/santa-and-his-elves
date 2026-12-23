// Talk back to the characters: each one has a set of questions to tap, about
// themselves, Christmas, and about you (your name, your outfit, your stars).
import { talk } from './ui.js';
import { progress } from './ui.js';
import { byItem, elfName } from './look.js';

const worn = (slot) => byItem[progress.wear?.[slot]]?.name.toLowerCase() ?? '';
const doneCount = () => ['workshop', 'kitchen', 'stable', 'sleigh', 'pose', 'snowball'].filter((k) => progress.done[k]).length;
const fancy = () => Object.entries(progress.wear || {}).filter(([, id]) => byItem[id]?.price > 0).map(([, id]) => byItem[id].name.toLowerCase());

const ABOUT_ME = {
  look: () => {
    const f = fancy();
    return f.length
      ? `I love your <b>${f.slice(0, 2).join('</b> and <b>')}</b>! You are the most stylish elf at the North Pole.`
      : `Your <b>${worn('hat')}</b> is a classic! You can find more hats and fun face paint in the <b>Elf Shop</b>.`;
  },
  stars: () => progress.stars > 0
    ? `You have <b>${progress.stars} stars</b> right now. Spend them in the <b>Elf Shop</b>, or keep saving for the golden crown!`
    : 'No stars right now, but every game gives you more. Then you can shop!',
  helped: () => {
    const n = doneCount();
    return n === 0 ? 'Not yet, but you are just getting started! Try the <b>Toy Workshop</b> first.'
      : n >= 6 ? 'You helped with <b>everything</b>! Every station at the North Pole. That is amazing!'
        : `You finished <b>${n}</b> of the 6 jobs so far. Keep going, you are doing great!`;
  }
};

export const QUESTIONS = {
  santa: [
    { q: 'How old are you?', a: () => 'Ho ho ho! I stopped counting a long, long time ago. Let us just say I am <b>older than the oldest pine tree</b> in the forest!' },
    { q: 'How do you visit every house?', a: () => 'Christmas magic! Time moves extra slowly on Christmas Eve, and the reindeer fly <b>faster than shooting stars</b>.' },
    { q: 'What is your favorite cookie?', a: () => '<b>Chocolate chip</b>, still warm from Mrs. Claus\'s oven. With a big glass of cold milk!' },
    { q: 'How do you fit down chimneys?', a: () => 'I take a deep breath, wiggle my nose, and <b>whoosh</b>! A little magic helps a lot.' },
    { q: 'What do you do after Christmas?', a: () => 'First, a very long nap! Then I read every thank-you letter, and we start planning toys for <b>next year</b>.' },
    { q: 'What is your favorite toy?', a: () => 'A wooden train that goes <b>choo choo</b>. I have loved trains since I was a boy.' },
    { q: 'Am I a good elf?', a: () => `${elfName()}, you are one of the <b>best elves</b> I have ever had. Kind, clever and hard working!` },
    { q: 'Do you like my outfit?', a: ABOUT_ME.look },
    { q: 'Which jobs did I finish?', a: ABOUT_ME.helped }
  ],
  mrs: [
    { q: 'What is your favorite thing to bake?', a: () => 'Gingerbread! The whole house smells of <b>cinnamon and ginger</b> for days.' },
    { q: 'How did you meet Santa?', a: () => 'He brought me a present one snowy night and stayed for <b>cocoa</b>. We have been laughing together ever since.' },
    { q: 'Does Santa ever get in trouble?', a: () => 'Only when he sneaks cookies before dinner! I always <b>catch him</b>. Hee hee.' },
    { q: 'What is your secret recipe?', a: () => 'A pinch of cinnamon, a spoon of honey, and lots of <b>love</b>. Shh, don\'t tell!' },
    { q: 'What do you do all year?', a: () => 'I bake, I knit warm scarves for the elves, and I keep the reindeer\'s <b>carrot garden</b> growing.' },
    { q: 'Do you like my look?', a: ABOUT_ME.look },
    { q: 'How many stars do I have?', a: ABOUT_ME.stars }
  ],
  rudolph: [
    { q: 'Why does your nose glow?', a: () => 'I was born with it! It glows brighter when I am <b>happy</b>, and it helps Santa see in fog and snow.' },
    { q: 'What do reindeer eat?', a: () => 'Carrots, oats, and <b>lichen</b>, a soft moss that grows on rocks. Crunchy and yummy!' },
    { q: 'How do reindeer fly?', a: () => 'Magic corn from Santa\'s barn and lots of <b>practice</b>. My first flight was very wobbly!' },
    { q: 'Who is your best friend?', a: () => `My friends on the team, and now you, ${elfName()}! You always make sure I get my <b>breakfast</b>.` },
    { q: 'Is it cold up there?', a: () => 'Brrr, very! But reindeer have <b>thick fluffy fur</b>, even on our noses. Well, except for the glowing part.' },
    { q: 'Can I ride on you?', a: () => 'Maybe one day! For now, you ride in the <b>sleigh</b> with Santa, and I will pull it.' },
    { q: 'What do you think of me?', a: () => `You are <b>${elfName()}</b>, the nicest elf at the North Pole! Your ${worn('hat')} looks great.` }
  ],
  tinsel: [
    { q: 'What is your job?', a: () => 'I run the <b>Toy Workshop</b>! I make sure every toy is built, wrapped and packed just right.' },
    { q: 'How many toys do you make?', a: () => 'More than there are snowflakes in a snowball! We work <b>all year</b> to make enough.' },
    { q: 'Why do you wear glasses?', a: () => 'For the tiny parts, like the springs in a jack-in-the-box. My glasses help me see <b>every little detail</b>.' },
    { q: 'What is the hardest toy?', a: () => 'A ship in a bottle! You have to build it <b>inside</b> the bottle. Very tricky!' },
    { q: 'How do I get more stars?', a: () => 'Finish games with <b>fewer moves</b>! In my workshop, matching the goal gives an extra star.' },
    { q: 'How many stars do I have?', a: ABOUT_ME.stars },
    { q: 'Do you like my outfit?', a: ABOUT_ME.look }
  ],
  frosty: [
    { q: 'Do you melt?', a: () => 'Only if it gets warm! At the North Pole it is <b>always snowy</b>, so I am happy all year.' },
    { q: 'What is your favorite game?', a: () => 'A <b>snowball fight</b>, of course! Ask me any time and we will play.' },
    { q: 'Where did your hat come from?', a: () => 'The children who built me gave it to me. The moment they put it on, I came to <b>life</b>!' },
    { q: 'What should I do next?', a: () => {
      const d = progress.done;
      return !d.workshop ? 'Go to the <b>Toy Workshop</b> up north and help Tinsel pack the sleigh!'
        : !d.kitchen ? 'Visit <b>Mrs. Claus\'s kitchen</b> in the pink house and bake cookies.'
          : !d.stable ? 'The reindeer are hungry! Go to the <b>stable</b> to the east.'
            : !d.sleigh ? 'Hop in the <b>sleigh</b> and deliver presents with Santa!'
              : !d.pose ? 'Visit the kids\' house for the <b>Elf Pose Party</b>.'
                : 'You did it all! Spend your stars in the <b>Elf Shop</b>, or beat me in a snowball fight!';
    } },
    { q: 'Which jobs did I finish?', a: ABOUT_ME.helped },
    { q: 'What is my name?', a: () => `Your name is <b>${elfName()}</b>! You can change it in the <b>Elf Shop</b> any time.` }
  ]
};

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const asked = {};

/**
 * Chat with a character. Starts with `opening`, then offers three questions at a
 * time until you say bye. `extras` are extra buttons (like "Snowball fight!");
 * picking one ends the chat and returns its label.
 */
export async function chat(id, name, opening, extras = []) {
  const all = QUESTIONS[id] || [];
  let left = asked[id] ||= shuffle([...all]);
  let text = opening;
  for (;;) {
    if (left.length < 3) left = asked[id] = shuffle([...all]);
    const offer = left.slice(0, 3);
    const c = await talk(name, text, [...extras, ...offer.map((x) => x.q), 'Bye!']);
    if (c === 'Bye!' || extras.includes(c)) return c;
    const pick = offer.find((x) => x.q === c);
    left.splice(left.indexOf(pick), 1);
    text = pick.a();
  }
}
