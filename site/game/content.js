// Site text: the home page and the garden's characters both read it from here. Bio items are HTML.
// The work history follows Arda's LinkedIn.
export const content = {
  bio: [
    'I work on infrastructure, backend systems, and harness engineering.',
    'Currently working on harness engineering and infrastructure around agents at a stealth company. Before that I took a break and played around with GPUs, mostly distributed systems and Kubernetes. I was the first hire and a founding engineer at <strong>Delve (YC&nbsp;W24)</strong>, cofounded ObviousAI, and interned at <a href="https://www.sigmacomputing.com/" target="_blank" rel="noopener">Sigma Computing</a> and Zendesk. Studied EECS at Berkeley.',
    "I like history a lot — <em>The Crusades Through Arab Eyes</em> is one of my favorite books. Lately I've been looking more into robots.",
    'Reach out if you want to chat, or if you have good learning sources in robotics. Feel free to <a href="https://x.com/arda_akmann" target="_blank" rel="noopener">DM me on Twitter</a>.',
  ],
  projects: [
    {
      name: 'sf court map',
      url: 'https://sf-court-map.netlify.app',
      source: 'https://github.com/ardaakman/sf-court-map',
      blurb: 'was irritated that booking a tennis court in sf means scrolling a list with no map, so I built a small ui around it.',
    },
  ],
  links: [
    { id: 'github', label: 'github', url: 'https://github.com/ardaakman' },
    { id: 'linkedin', label: 'linkedin', url: 'https://www.linkedin.com/in/arda-akman/' },
    { id: 'twitter', label: 'twitter', url: 'https://x.com/arda_akmann' },
  ],
  // The wolf in the blog room. Up at her opens a chat; each choice gets its reply.
  wolf: {
    title: 'leah',
    intro: '<p class="scene">A grey wolf trots out of the moonlit grass, tail up, and tilts her head at you.</p><p class="say">“Wuff?”</p>',
    choices: [
      { id: 'hi', label: 'how you doing, leah?', reply: '<p class="say">Woof!</p><p class="scene">Her tail sweeps the grass. Doing great, by the look of it.</p>' },
      { id: 'pet', label: 'pet', reply: '<p class="say">Woof woof!</p><p class="scene">She leans into your hand and closes her eyes.</p>' },
      { id: 'bye', label: 'see you around', close: true },
    ],
  },
  // Current interests, in the burrow under the island. Each is a find dug out of the floor; `icon`
  // picks its picture (book, robot, brain, ballot).
  interests: [
    {
      id: 'history', name: 'history', icon: 'book',
      text: 'I like history a lot. <em>The Crusades Through Arab Eyes</em> is one of my favorite books.',
    },
    {
      id: 'robots', name: 'robots', icon: 'robot',
      text: "Lately I've been looking more into robots. If you have good learning sources in robotics, send them my way.",
      label: 'DM me on Twitter', url: 'https://x.com/arda_akmann',
    },
    {
      id: 'mind', name: 'brain & consciousness', icon: 'brain',
      text: "How the brain works, and what consciousness is. I read <em>Dopamine Nation</em> recently, and I'm reading Carl Jung's <em>Dreams</em> now.",
    },
    {
      id: 'politics', name: 'politics', icon: 'ballot',
      text: 'I enjoy politics. Before the 2026 midterms I handed real ballots to AI models to see how they vote.',
      label: 'read "How do models vote?"', url: '/blog/how-do-models-vote.html',
    },
  ],
  // The island's hammock.
  hammock: {
    text: 'A hammock at sunset. Nothing to do here but listen to the waves. Stay as long as you like.',
  },
  hello: {
    text: 'Rest a while. If you want to chat, or have good learning sources in robotics, send me a message.',
    label: 'DM me on Twitter',
    url: 'https://x.com/arda_akmann',
  },
};
