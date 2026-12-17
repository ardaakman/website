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
