# Platformer homepage — design

## Intent
People who visit arda's site see a one-screen pixel-art world with the mood of Hollow Knight:
a sunlit, overgrown garden cave (think Greenpath, not the dark crypts): mossy greens, sunbeams, fireflies,
flowers and drifting petals. It stays pixelated. Revised 2026-12-16 after the first cut read "like a cemetery".
They move a small cloaked character with the arrow keys, jump with space and strike with X.
Each part of the site is a thing in the world that you reach by doing a different action.
This is not a game with levels. It is a playful layout of the same content.

## Goals
- A visitor finds the bio in about 10 seconds with no instructions other than the guide.
- Lots of small animation: the world feels alive.
- A "simple mode" toggle in the top right shows today's page exactly as it is.

## Non-goals / anti-goals
- No levels, enemies, death, score or timer.
- The content must never be hidden behind skill. A visitor who cannot play still gets everything
  through simple mode.
- No build step for the game. The site stays static HTML on Netlify.

## Approaches
1. **Kaplay (picked).** A small 2D game library, 70 KB gzipped, vendored into `site/vendor/`. Two local patches: `antialias:!1` (crisp pixels), and a null guard in the body component's `update` (`u&&s&&`), because 3001.0.19 reads a cleared position when a frame leaves exactly one fixed step over and then shows its blue error screen. The browser test "frames that land exactly on the physics step boundary" pins the second patch.
   It gives sprite animation, tweens, platformer physics and particles. Arda allowed small
   dependencies and asked for more animation, and this is the cheapest path to it.
2. Plain canvas with no dependency. Lighter, but all animation, tweening and collision is hand-written.
3. Phaser. Too large (about 1 MB) for one screen.

## Look
- Palette: deep teal-green sky bands (#0f2f2e → #1d5240), leaf greens (#3f9a4c, #7fd16a), warm wood
  (#a8703f) and parchment (#f6e6b8), lantern gold (#ffcf6b), pink crystals (#ff9fcf) and small flower
  accents (pink, yellow, white, sky blue).
- The character is an original small traveller: dark hair, a red scarf whose end flutters behind,
  navy tunic, outlined like the rest of the art. (Revised 2026-12-17: a horned-mask figure looked
  like a Hollow Knight copy; a blocky Steve-style figure looked out of place. Arda picked this one
  from four drawn options.)
- Leaf canopy with hanging vines and buds, grassy floor with flowers and glowing mushrooms, round
  bushes and tree trunks in parallax, sunbeams, brass lanterns on ropes. Wooden signposts, not stone
  tablets (stones in a row read as graves).
- Text panels use Cormorant Garamond (already on the site) inside a thin pale ornate pixel frame.

## The world (revised 2026-12-17)
The hub is one screen with four entrances, one per room. Each room is entered and left through the
same kind of passage, with the same animation both ways, and you come back out at the entrance you
used.

| Hub entrance | Key in | Room | Address | Way out (left end of the room) | Contents |
|---|---|---|---|---|---|
| Wooden door in a tree stump | ↑ | About | `/#/about` | the same door, ↑ | one signpost per bio paragraph; ↑ reads it |
| Giant moth hovering in the hub | ↑ | Socials | `/#/socials` | the same moth, waiting over the open air at the walkway edge, flies you back down, ↓ | treetop walkway; 3 crystals (GitHub, LinkedIn, Twitter) struck with X open the link; bench ↑ "say hi" |
| Lift in a shaft | ↓ | Blog | `/#/blog` | the same lift, back up, ↑ | one signpost per post from `site/blog/posts.json`; ↑ opens the post. No posts: an empty notice board |
| Mossy stone gate | ↑ | Projects | `/#/projects` | the same gate, ↑ | one shrine per project; ↑ shows blurb + live / source links |

- Garden bugs wander the floor of every room. A strike (x) makes one flinch, flash and get knocked
  back; three strikes pop it into petals, and it comes back about five seconds later somewhere else.
  They never hurt the player.
- A loading screen (title, blinking fireflies, a pixel bar that fills one block per part loaded)
  covers the page until the first room is ready, shown for at least 0.7 s so it never just flickers.
- The only way out of a room is its passage. Walking into the left wall does nothing, and esc only
  closes the text box. Browser back and forward still move between rooms.
- A room is as wide as its contents need; the camera follows the character. New projects or posts
  add things to their room with no game code change.
- `build-blog.js` also writes `site/blog/posts.json` (`[{title, date, url}]`).

## Animation list
Walk cycle (4 frames) with arm swing, a hanging pose for the moth ride, jump/land squash, dust puffs on land and turn, idle
breathing, strike arc with a short screen shake and hit-stop, blinking fireflies, butterflies, two mist
layers at different parallax speeds, petals and leaves drifting down from the canopy, flickering lanterns that swing,
glowing signpost pulse, crystal shard particles; each passage animates both ways (door swings open
and the character steps through, gate bars rise, lift sinks or rises, the moth carries you up or down); bench sit +
light pulse, panel fade-in with typewriter text, a faint pulsing glyph above the thing you are near.

## Layout and controls
- Guide in the bottom left: `← → move · space jump · x strike · ↑ read / enter · ↓ descend · esc close`.
- Toggle in the top right: "simple mode". Choice saved in `localStorage`.
- Touch devices and narrow screens start in simple mode.
- `prefers-reduced-motion` starts in simple mode.

## Files
- `site/index.html` — the game page (loads `site/game.js`, `site/vendor/kaplay.mjs`).
- `site/simple.html` — the current homepage, unchanged except for a "fun mode" button in the top right that goes back to the game (hidden on touch and narrow screens).
- All sprites are drawn in code from small text pixel maps. No image files.

## Left to the builder
Exact palette, sprite shapes, positions, and text box styling.

## Round 6 (2026-12-17): game feel, the pond, the secret island

Research brief (Celeste's public player code, Pittman's "Building a Better Jump", Keren's "Scroll Back", Thorson's "Celeste and Forgiveness", Team Cherry on secrets) drove these changes. Numbers live in `site/game/movement.js` and are unit tested.

- **Jump:** height 40 px on paper (about 38.5 px in play: Kaplay's fixed-step physics loses a little), 0.38 s to the top, so gravity 554 and launch speed 211. Falling uses 1.8× gravity, holding jump near the top uses 0.5×, top fall speed 240 px/s. Releasing jump early halves the rise (small hops), and a buffered jump whose key is already up launches at half speed.
- **Forgiveness:** 0.1 s coyote time and a 0.1 s jump buffer. Up jumps when there is nothing to open, since many people press up to jump.
- **Running:** 90 px/s, full speed in about 0.09 s, 0.65× control in the air, no skid.
- **Camera:** wide rooms ease after the traveller (k 8/s) with a 28 px look-ahead, rounded to whole pixels. The hub holds two fixed views instead: the garden, and the pond. It pans right once you pass the signpost (x > 306), and back when you are well into the garden (x < 228). Arda asked for the screen to shift as you reach the end.
- **Juice:** jump stretch (0.8, 1.2), landing squash, footfall dust. Screen shake is off under `prefers-reduced-motion`.
- **Keys:** arrows or WASD; space, Z or K jump; X or J strike.
- **First visit:** a tag over the traveller says "← → to walk", then "space to jump", then is gone for good (`localStorage.taught`).
- **The pond:** the hub is 548 px wide. Past the projects gate, a signpost says "→ the pond". Then come grass, a jetty (420–460) and water with a sailboat (484–536). There is a 24 px gap, so walking off the end splashes in, and a running jump lands on the deck. The boat reaches the wall, so a jump cannot overshoot it. Falling in is harmless: a splash, and you are back on the jetty. Fish jump now and then.
- **The island (`#/island`):** a secret room. Landing on the boat's deck sails you there, and the same boat brings you back to the jetty (same-passage rule). It has a sunset sky, a sea, a sandy shore, palms, crabs (the bug logic with a crab sprite), a hammock (rest) and a chest. Opening the chest throws confetti and shows a note. It also sets `localStorage.found-island`, after which the pond signpost carries the boat's red flag.
- **Engine timing:** the arrival's `done()` writes the player's position before clearing `moving`, so readers never see the spawn point.
- **Deferred:** optional sounds (muted by default), lily pads that dip, and a jump-skippable boat ride.

## Round 7 (2026-12-17): link signposts, the bush, glasses and a beard

- **Socials:** each link is a wooden signpost on the walkway with the link's mark on its board (x 84, 128, 172). ↑ opens the link in a new tab, once per 0.8 s. The hanging crystals and the jump-and-strike to open them are gone.
- **The bush:** the leafy bushes are back at the right edge of the garden (x 294–338). They replace the "→ the pond" signpost, which is gone; finding the island puts the boat's red flag in the bush. You walk through them: the front leaves cover you, they rustle, leaves puff as you step in, and the view pans to the pond while you are inside.
- **Traveller:** glasses (dark rims, pale lenses), a row of cheek under them, then a beard with a mouth, in every frame. The cheek row keeps the eyes from sitting on the beard.

## Round 8 (2026-12-17): sound

- All sound is made in the browser with Web Audio (`site/game/audio.js`). There are no files to load. Sound starts with the first key press or click, because browsers block audio before that.
- **Ambience:** the waves are low-filtered noise that swells every 5–7 s. They are full on the island. In the hub they grow from silent in the garden to full at the jetty (`waveLevel`, unit tested). Birds chirp now and then in the garden rooms, quieter near the water.
- **Effects:** footsteps, jump, landing, strike, critter hit, a splash with bubbles, a chime (link signs, reading the note again), a whoosh through passages, and a bell for the boat and for opening the chest.
- **Button:** "sound on / sound off" beside "simple mode", remembered in `localStorage.sound`. On by default.

## Round 9 (2026-12-17): a sound for everything you touch

- **Steps match the ground** (`stepSound`, unit tested): leaves in the bush, wood on the jetty and the boats, sand on the island, grass elsewhere. Stepping into the bush gives a leafy rustle.
- **Each passage has its own sound, going in and coming out** (`passageSound`, unit tested): the door creaks, the gate rumbles, the lift clanks, the moth flaps, the boat rings its bell. The lift and the boat land with a thud.
- **Things you meet:** a stone sign hums as it lights; a panel opens with a page turn (also a blog stele); the bench and the hammock creak as you sit; the chest lid creaks before the bell; a popped bug pops and a new one sprouts; a fish plops back into the pond, as loud as the waves are there; turning sound back on gives a blip.
- The audio keeps its last 40 sound names in `played`, so browser tests can check what played.
- **The bush** rustles on the way in, every 0.16 s while you push through (also mid-jump), and on the way out. It no longer shows the island flag.

## Round 10 (2026-12-18): creatures instead of signs, blog pages in the game's colours, the gate

- **Creatures, not signs** (Arda's pick: "creatures to talk to"). In the about, blog and socials rooms, each thing to read is a small creature: owl, frog, snail or hedgehog (`CREATURES` in `rooms.js`), never two of a kind side by side. They turn to face you, blink, hop when you press ↑, and answer in their own voice (`voiceFor`: hoot, ribbit, squeak, sniff). In the socials room each one holds its link's mark in a speech bubble. The thing kinds keep their names (stone, stele, linksign) for what they do. The sign tablet sprite and the link signpost are gone.
- **Blog pages in fun mode** (Arda's pick: "game skin on the page"). The same pages and addresses; a head script picks fun or simple with the game's own `initialMode`, so a page matches the home page. In fun mode `/game/blog-fun.css` gives the night garden: a pinned leafy canopy, fireflies, light beams, and the page in a frame like the game's panels. A bar on top has "↑ ride the lift back" (to `/#/blog`) and "simple mode". The plain page has a small "fun mode" button.
- **Projects gate:** the bars and the light inside start at the arch's own curve (`gateOpeningTop`, unit tested), so they no longer cover the stone frame.

## Round 11 (2026-12-18): people to talk to, and coming back from a post

- **People in the about and blog rooms** (Arda: animals were hard to read there; keep them for the socials links). A gardener (straw hat), a baker (red hair), a scholar (purple hood) and a sailor (black bun) stroll near their spots (`villagers.js`, unit tested): they walk at 14 px/s within 14 px of home, pause now and then, and stop and turn to you within 60 px. Their thing moves with them, so the hint and ↑ follow, with 8 px of extra reach. They share the traveller's body (`person()` in `sprites.js`), with their own head and colours and no glasses or beard. The socials room keeps the animals with their speech bubbles.
- **Back from a post you stand beside the one who holds it**, with no lift ride (`returnSpot`, unit tested). It works from the page's button, from esc on the page (fun mode), and from the browser's back button: the game and the page both note the post in `sessionStorage['return-post']`, and the blog room reads it once. The page's button now reads "esc · back to the garden".
- **Update, same day (Arda: "can they be walking around instead, same with the animals"):** people and the socials animals now roam the whole room. Each picks a spot, walks there, looks around for 1.5–4.5 s and picks another. They stop and turn to you within 36 px. People walk at 16 px/s; animals keep their own pace (`CREATURE_SPEED`: snail 5, owl 10, hedgehog 12, frog 15, the frog in little hops). They keep clear of the room's fixed things (the way out, the bench), so ↑ there still works. Browser tests walk up to a wanderer by following it (`walkToThing`).

## Round 12 (2026-12-18): no simple mode

- Arda: "get rid of the simple mode". There is no switch any more: no "simple mode" button on the game, no "fun mode" button on the plain page, none on blog pages. The device decides (`initialMode`): keyboard devices get the game and the game-coloured blog pages; touch or narrow screens, which cannot play, get the plain page. An old saved choice is ignored, and reduced motion no longer sends people to the plain page (the game does not shake for them). The plain page stays as the fallback when the game fails to load.
- The sound button moved into the top-right corner where "simple mode" was.

## Round 13 (2026-12-18): the hole, the burrow, the luna moth

- **The island's chest is gone.** In its place is a hole in the sand with a heap of dug sand and a shovel stuck in it. ↓ at the hole: a hop in and down in a spray of sand. You drop through the roof of the **burrow** (`#/burrow`) into the light falling through it. ↑ under the light: a big jump up through the roof, and you spring out of the same hole on the island. The passage sound is `dig`.
- **The burrow holds Arda's current interests** (`content.interests`): one find per interest dug out of the floor, softly glowing (a red book, a small robot, a ballot box). ↑ opens its note, with a link where there is one. The first three come from his bio and blog: history, robots, politics. Warm earth, hanging roots, glowing mushrooms and glowworms; no bugs underground.
- **The burrow is spooky** (feedback: the mounds looked unnatural). Each find sits on a stone shelf in an arched niche carved in the wall. Torches flicker on the walls with embers; stalactites drip; mist drifts over the floor. Its beings: bats hang from the roof and fly a loop when you walk under them (`flap`); eyes glow in cracks, blink, and shut when you come near; a spider climbs up and down its thread. Logic in `cave.js`.
- **The moth is now a luna moth**, pale leaf green with gold eyespots and two long tails, with a soft green glow, to match the garden.

## Round 14 (2026-12-18): playtest feedback

- Island: waves break with a `surf` crash at each swell, and the waves are louder. The far sea and the near water are one set of bands (`seaColor`), so the sea has no seam. The hole sits lower, in front of the crabs, and the crabs keep off it.
- The blog room, down the lift, is the garden by moonlight (`caveTheme('blog')`), and a wolf roams it.
- Each room has its own bug: blue (hub), ladybird (about), gold (projects), violet (blog), green (socials), crabs (island).
- The burrow has three torches.

## Round 15 (2026-12-18): chats

- The text box can hold a chat (`dialog.js`, `openPanel({ choices, onChoice })`): choices listed under the text; ↑/↓ (or w/s) move, enter or space picks, 1-9 pick straight away, a click picks. A pick shows its reply above the choices, which stay so the rest can be asked. A box with one answer has no choices and opens as before.
- The wolf (Leah) is a 22x13 sprite with a raised head, upright ears, a long snout and a low bushy tail. Up at her opens a chat: "how you doing, leah?" → Woof!, "pet" → Woof woof! (two barks, hearts). Sound `woof`.

## Round 16 (2026-12-18): every character chats

- Every character opens a chat (`chats.js`): a short scene in italics, a line in their own voice, then choices. The first choice is the main thing (hear the story, read the post, follow the link), a middle one asks about it, and the last says goodbye in the character's own way. The blog room's first holder is the veiled figure: "I hold great secrets about how the world works. Would you like to know them?"
- Posts may carry a `blurb:` line in their front matter; the blog room's characters say it when asked.
- Choices are { reply | act | close }. Hovering moves the highlight without rebuilding the list, so clicks land.
- The wolf is a real-looking but friendly wolf: head up, dark eye, soft coat, tail up.

## Round 17 (2026-12-21): a personal site first

Arda: improve the landing page as much as possible, "while keeping it in fact a personal website, rather than a full fledged game"; fix the z axis, the colour palette and the design language.

- **One page for everyone.** The home page is HTML: greeting, garden, then about, projects, blog, interests and contact. The garden is its picture. This replaces Round 12's split: phones get the same page, `mode.js` is gone, and `simple.html` only redirects. A still picture shows until the garden runs, and stays if it cannot.
- **One source for the words.** `npm run build` fills the marked parts of `site/index.html` from `content.js` and the posts, with the sprites as inline SVG.
- **No keyboard needed.** A click or tap walks there; on a thing, it uses it (the boat gets a running jump). The ways out of the hub have name tags, which are links. Arrow keys belong to the garden only while it is on screen. Tab leaves it. Out of view it stops and is silent. On phones the picture is taller and pans with the traveller.
- **Depth** has one table, `layers.js`. Vines, ropes and whoever rides up go behind the canopy; mist stays behind the path; people walk on three lanes, lower is nearer; everyone has a shadow; some grass grows in front of feet; dark leaves drift along the bottom edge.
- **Palette:** far layers sit near the sky's colour and nearer ones are darker and greener, so people stand out. Sky, leaves and soil are painted once into dithered strips (`paint.js`). From 18:00 to 6:00 on the visitor's clock the garden is at sunset (`?time=evening` shows it).
- **Page look** (`theme.css`): the page is the soil under the garden, links are the traveller's red scarf, gold marks only what is active. Two typefaces: Jersey 15 for names and labels, Newsreader for reading.

### Follow-up: where am I

Arda could not tell which page he was on. `here.js` now marks one entry of the top menu in lamp gold (the room while the garden is in view, otherwise the section being read), hangs the room's name on a wooden sign in the garden, and names the browser tab. The menu gained `home` and `interests` (the burrow counts as interests) and stays at the top while scrolling, except on small screens.

Same day: the full key legend is back under the garden; links in the box keep one underline; the work history follows Arda's LinkedIn (page and characters share the text in `content.js`); the island's pit is drawn in two parts (`hole`, `holeFront`) so you climb in between them.
