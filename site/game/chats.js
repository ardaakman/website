// What each character says when you walk up and press up. Every character opens a chat: a
// greeting, then choices. The first choice is always the main thing (hear the story, read the
// post, follow the link); the last is goodbye. Pure data and text, no drawing.
//
// A choice is { id, label } plus one of:
//   reply: HTML shown in the box (the choices stay, so the rest can be asked)
//   act:   'post' or 'link': the game does it (opens the post, or the link in a new tab)
//   close: true: closes the box

const BYE = { id: 'bye', label: 'see you around', close: true };

// The about room: four people, each telling one part of the story.
const ABOUT = [
  { title: 'what i do', ask: 'what does arda do?' },
  { title: "where i've been", ask: 'where has he worked?' },
  { title: 'what i like', ask: 'what is he into?' },
  { title: 'reach out', ask: 'how do i reach him?' },
];
const GREETING = {
  gardener: 'Hello there! Mind the flowers. I could tell you about Arda while I weed.',
  baker: 'Fresh out of the oven: a story about Arda. Want a slice?',
  scholar: 'Ah, a curious one. I keep notes on Arda. Ask away.',
  sailor: 'Ahoy! I know a thing or two about Arda. What do you want to know?',
};

// The socials room: an animal minds each link.
const VOICE = {
  owl: 'Hoo! I keep watch over',
  frog: 'Ribbit! I hop guard over',
  snail: 'Hello... slowly... I look after',
  hedgehog: 'Sniff sniff! I keep',
};
const LINK_INFO = {
  github: 'His code: side projects, experiments and this very website.',
  linkedin: 'The formal version: where he has worked and what he did there.',
  twitter: 'Where he posts thoughts, and the best place to DM him.',
};

const say = (text) => `<p class="say">“${text}”</p>`;

// The chat for thing `t` in `room`: { title, intro, choices }, or null if it does not talk.
export function chatFor(t, room) {
  if (t.chat) return t.chat;
  if (room === 'about' && t.person) {
    const a = ABOUT[t.index] ?? ABOUT[0];
    return {
      title: a.title,
      intro: say(GREETING[t.person] ?? 'Hello!'),
      choices: [{ id: 'ask', label: a.ask, reply: `<p>${t.item}</p>` }, BYE],
    };
  }
  if (room === 'blog' && t.person) {
    const p = t.item;
    return {
      title: p.title.toLowerCase(),
      intro: `${say(`I've been reading Arda's post, “${p.title}”. Want a look?`)}<p class="aside">written ${p.date}</p>`,
      choices: [
        { id: 'read', label: 'let me read it', act: 'post' },
        { id: 'what', label: "what's it about?", reply: say(p.blurb ?? `You'll have to read it and see! It's from ${p.date}.`) },
        BYE,
      ],
    };
  }
  if (room === 'socials' && t.creature) {
    const id = t.item?.id ?? t.link;
    return {
      title: t.link,
      intro: say(`${VOICE[t.creature] ?? 'Hello! I look after'} Arda's ${t.link}.`),
      choices: [
        { id: 'go', label: `take me to his ${t.link}`, act: 'link' },
        { id: 'what', label: "what's over there?", reply: say(LINK_INFO[id] ?? 'Come and see!') },
        BYE,
      ],
    };
  }
  return null;
}
