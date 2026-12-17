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
1. **Kaplay (picked).** A small 2D game library, 70 KB gzipped, vendored into `site/vendor/`.
   It gives sprite animation, tweens, platformer physics and particles. Arda allowed small
   dependencies and asked for more animation, and this is the cheapest path to it.
2. Plain canvas with no dependency. Lighter, but all animation, tweening and collision is hand-written.
3. Phaser. Too large (about 1 MB) for one screen.

## Look
- Palette: deep teal-green sky bands (#0f2f2e → #1d5240), leaf greens (#3f9a4c, #7fd16a), warm wood
  (#a8703f) and parchment (#f6e6b8), lantern gold (#ffcf6b), pink crystals (#ff9fcf) and small flower
  accents (pink, yellow, white, sky blue).
- The character is original: a small dark cloak with a pale round mask and two short curved horns.
  It is inspired by the mood, not a copy of the Knight or any Hollow Knight art.
- Leaf canopy with hanging vines and buds, grassy floor with flowers and glowing mushrooms, round
  bushes and tree trunks in parallax, sunbeams, brass lanterns on ropes. Wooden signposts, not stone
  tablets (stones in a row read as graves).
- Text panels use Cormorant Garamond (already on the site) inside a thin pale ornate pixel frame.

## The world (one screen, fixed 320×180 pixel grid, scaled up crisp)
| Thing | Action | Result |
|---|---|---|
| Signpost (glowing) | stand in front, press ↑ | glow swells, panel with the bio |
| Lift platform | stand on it, press ↓ | lift sinks with the character, fade to black, goes to `/blog/` |
| Arched gate in the rock | stand in front, press ↑ | gate grinds open, panel with projects (SF Court Map) |
| 3 hanging crystals (GitHub, LinkedIn, Twitter) | strike with X (jump to reach) | crystal shatters into shards, link opens in a new tab, crystal regrows |
| Bench at the right end | stand on it, press ↑ | character sits, light pulses, "say hi" panel with Twitter DM link |

## Rooms (added 2026-12-16)
The first screen is a hub cavern. The tablet, gate and lift are entrances to rooms, not panels.
Each room is its own scene with its own address, built from what the site already has, so a new
project or blog post adds a new thing to its room with no game code change.

| Room | Address | Entered by | Contents |
|---|---|---|---|
| Hub | `/#/` | start | entrances, 3 link crystals, bench ("say hi") |
| About | `/#/about` | ↑ at the tablet archway | one tablet per bio paragraph; ↑ reads it |
| Projects | `/#/projects` | ↑ at the gate | one shrine per project; ↑ shows blurb + live / source links |
| Blog | `/#/blog` | ↓ on the lift | one tablet per post from `site/blog/posts.json`; ↑ opens the post page. No posts: an engraving says "no posts yet" |

- Leave a room by walking out its left edge or pressing esc. Browser back and forward move between rooms.
- A room is as wide as its contents need; the camera follows the character.
- `build-blog.js` also writes `site/blog/posts.json` (`[{title, date, url}]`).

## Animation list
Walk cycle (4 frames) with cloak sway, jump/land squash, dust puffs on land and turn, idle
breathing, nail-strike arc with a short screen shake and hit-stop, blinking fireflies, butterflies, two mist
layers at different parallax speeds, petals and leaves drifting down from the canopy, flickering lanterns that swing,
glowing tablet pulse, crystal shard particles, lift descent + fade, gate grind open, bench sit +
light pulse, panel fade-in with typewriter text, a faint pulsing glyph above the thing you are near.

## Layout and controls
- Guide in the bottom left: `← → move · space jump · x strike · ↑ read / enter · ↓ descend · esc close`.
- Toggle in the top right: "simple mode". Choice saved in `localStorage`.
- Touch devices and narrow screens start in simple mode.
- `prefers-reduced-motion` starts in simple mode.

## Files
- `site/index.html` — the game page (loads `site/game.js`, `site/vendor/kaplay.mjs`).
- `site/simple.html` — the current homepage, unchanged except for a toggle back to the game.
- All sprites are drawn in code from small text pixel maps. No image files.

## Left to the builder
Exact palette, sprite shapes, positions, and text box styling.
