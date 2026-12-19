// What each character says when you walk up and press up. Every character opens a chat: a
// little scene, a line in their own voice, then choices. The first choice is always the main
// thing (hear the story, read the post, follow the link); the last one says goodbye.
// Pure data and text, no drawing.
//
// A choice is { id, label } plus one of:
//   reply: HTML shown in the box (the choices stay, so the rest can be asked)
//   act:   'post' or 'link': the game does it (opens the post, or the link in a new tab)
//   close: true: closes the box

const scene = (text) => `<p class="scene">${text}</p>`;
const say = (text) => `<p class="say">“${text}”</p>`;

// ---------- the about room: four people, each with one part of the story ----------
const ABOUT = [
  {
    title: 'what i do',
    scene: 'A gardener straightens up from the flowerbed and wipes the soil off her hands.',
    line: 'Every garden has someone fixing the pipes underneath. Around here, that is Arda. Want to know what he builds?',
    ask: 'what does he build?',
    bye: 'let her get back to weeding',
  },
  {
    title: "where i've been",
    scene: 'A baker leans out of a cloud of flour, a tray of something warm in each hand.',
    line: "I've watched this one's career rise like good dough. Shall I tell you where he has been?",
    ask: 'where has he worked?',
    bye: 'leave before you are asked to knead',
  },
  {
    title: 'what i like',
    scene: 'A hooded figure looks up from a very old book and marks the page with one finger.',
    line: 'I know what keeps him up at night, and it is not work. Curious?',
    ask: 'what keeps him up?',
    bye: 'let them read in peace',
  },
  {
    title: 'reach out',
    scene: 'A sailor coils a rope, squints at the horizon, then at you.',
    line: 'Need to send word to Arda? I know every route out of this garden.',
    ask: 'how do i reach him?',
    bye: 'wave and walk on',
  },
];

// ---------- the blog room: each person holds one post ----------
const BLOG = {
  scholar: {
    scene: 'A veiled figure glides toward you, a scroll held close to her chest.',
    line: 'I hold great secrets about how the world works. Would you like to know them?',
    read: 'tell me your secrets',
    what: 'what kind of secrets?',
    bye: "i'd rather stay ignorant",
  },
  sailor: {
    scene: 'A sailor fishes a bottle out of her coat and taps the message inside.',
    line: 'Washed up on the last tide: a letter from Arda. Fancy a read?',
    read: 'open the bottle',
    what: "what's the letter about?",
    bye: 'throw it back to sea',
  },
  gardener: {
    scene: 'A gardener holds up a page, still muddy from the flowerbed.',
    line: 'Dug this up by the roses. It is some of Arda\'s writing. Want it?',
    read: 'dust it off and read',
    what: 'what does it say?',
    bye: 'plant it back',
  },
  baker: {
    scene: 'A baker slides a fresh page out of the oven, still steaming.',
    line: "Hot off the press, like my bread. A slice of Arda's writing?",
    read: "i'll take a slice",
    what: "what's in it?",
    bye: "i'm full, thanks",
  },
};

// ---------- the socials room: an animal minds each link ----------
// The animals speak only animal. `voice` is the sound; `point` is how the animal shows the sign
// for its link, so the scene text carries the meaning.
const ANIMAL = {
  owl: {
    scene: 'An owl turns its head all the way round to look at you.',
    voice: 'Hoo. Hoo-hoo? Hooo!',
    point: 'It lifts one wing at a sign nailed to the branch.',
    bye: 'hoo-bye',
  },
  frog: {
    scene: 'A frog blinks at you, very slowly, from the edge of the walkway.',
    voice: 'Ribbit. Rrrribbit! Croak?',
    point: 'Its tongue flicks out and taps a sign in the reeds.',
    bye: 'hop along',
  },
  snail: {
    scene: 'A snail turns toward you. This takes a while.',
    voice: 'Ssslllp... blup... ssslllp.',
    point: 'One eyestalk bends, in no hurry, toward a sign beside its trail.',
    bye: 'leave before it finishes waving',
  },
  hedgehog: {
    scene: 'A hedgehog uncurls and sniffs your boots.',
    voice: 'Snff snff! Squeak! Snff?',
    point: 'It noses a small sign out of the leaves and pats it twice.',
    bye: 'back away from the prickles',
  },
};
// What the sign says for each link.
const SIGN = {
  github: "<em>github</em>: Arda's code. Side projects, experiments, and the garden you are standing in.",
  linkedin: "<em>linkedin</em>: Arda's career, neatly ironed. Where he has worked and what he did there.",
  twitter: "<em>twitter</em>: Arda's thoughts, half-thoughts and hot takes. He reads his DMs, too.",
};

// The chat for thing `t` in `room`: { title, intro, choices }, or null if it does not talk.
export function chatFor(t, room) {
  if (t.chat) return t.chat;
  if (room === 'about' && t.person) {
    const a = ABOUT[t.index] ?? ABOUT[0];
    return {
      title: a.title,
      intro: scene(a.scene) + say(a.line),
      choices: [{ id: 'ask', label: a.ask, reply: `<p>${t.item}</p>` }, { id: 'bye', label: a.bye, close: true }],
    };
  }
  if (room === 'blog' && t.person) {
    const p = t.item;
    const b = BLOG[t.person] ?? BLOG.scholar;
    return {
      title: p.title.toLowerCase(),
      intro: `${scene(b.scene)}${say(b.line)}<p class="aside">the writing is titled <em>${p.title}</em>${p.date ? `, from ${p.date}` : ''}</p>`,
      choices: [
        { id: 'read', label: b.read, act: 'post' },
        { id: 'what', label: b.what, reply: say(p.blurb ?? 'Ah, that would spoil it. You will have to read it.') },
        { id: 'bye', label: b.bye, close: true },
      ],
    };
  }
  if (room === 'socials' && t.creature) {
    const a = ANIMAL[t.creature] ?? ANIMAL.owl;
    const sign = SIGN[t.link] ?? `<em>${t.link}</em>: Arda's ${t.link}.`;
    return {
      title: t.link,
      intro: `${scene(a.scene)}${say(a.voice)}${scene(a.point)}<p class="aside">${sign}</p>`,
      choices: [
        { id: 'go', label: `take me to his ${t.link}`, act: 'link' },
        { id: 'bye', label: a.bye, close: true },
      ],
    };
  }
  return null;
}
