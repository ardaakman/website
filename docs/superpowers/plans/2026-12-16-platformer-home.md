# Platformer Homepage Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the homepage with a one-screen pixel platformer where each site section is reached by a different action, with a "simple mode" toggle that shows the current page.

**Architecture:** Static files only. `site/index.html` loads ES modules from `site/game/`. Pure logic (pixel-map parsing, start-mode choice, world layout and triggers) lives in small modules tested with `node:test`. `site/game/main.js` wires them into a Kaplay scene. The current homepage moves to `site/simple.html`.

**Tech Stack:** Kaplay 3001.0.19 (vendored ESM, no CDN), vanilla JS ES modules, `node:test` for unit tests, Playwright (dev only) for one browser smoke test.

**Spec:** `docs/superpowers/specs/2026-12-16-platformer-home-design.md`

## Global Constraints
- No build step for the game. Netlify still runs only `node build-blog.js` and publishes `site/`.
- The only runtime dependency is `site/vendor/kaplay.mjs`. Dev dependencies never ship.
- Logical resolution 320×180, scaled by an integer factor, `crisp: true`, no smoothing.
- No image files for sprites. All sprites come from text pixel maps.
- Content (bio, projects, links) is copied exactly from the current `site/index.html`.
- Toggle label: "simple mode". `localStorage` key: `mode`, values `game` | `simple`.
- Guide text: `← → move · space jump · x strike · ↑ read / enter · ↓ descend · esc close`.
- Look: dark Hollow Knight–style cavern, pixelated, original character (no copied art). Palette and font per the spec's Look section.
- Touch devices, viewports narrower than 700 px, and `prefers-reduced-motion: reduce` start in simple mode unless `mode` is saved.

## Review Focus
1. Window resize mid-game: canvas rescales to the largest integer factor that fits; no blur, no layout jump. (Task 4 smoke test resizes.)
2. Panel open while keys are held: the character stops; arrow keys do not move it until the panel closes. (Task 3 `canMove` test.)
3. Striking the same crystal twice quickly opens only one tab. (Task 3 cooldown test.)
4. Back button from `/blog/` after the lift: the game page shows again in a normal state, not stuck mid-fade. (Task 4 `pageshow` handler + smoke test.)
5. Saved `mode=game` on a phone: the game loads, and the toggle still reaches simple mode. (Task 2 test.)

---

### Task 1: Move the current page and vendor Kaplay

**Files:**
- Create: `site/simple.html` (copy of current `site/index.html`)
- Create: `site/vendor/kaplay.mjs` (from `kaplay@3001.0.19/dist/kaplay.mjs`)
- Create: `package.json` devDependencies + `"test": "node --test test/"`

- [ ] **Step 1:** `git mv site/index.html site/simple.html`. In the nav of `simple.html`, add `<a class="nav-link" id="mode-toggle" href="/">game mode</a>` that sets `localStorage.mode = 'game'` on click.
- [ ] **Step 2:** Copy `kaplay.mjs` into `site/vendor/`. Add a header comment with the version and MIT license line.
- [ ] **Step 3:** Verify: `node -e "import('./site/vendor/kaplay.mjs').then(m=>console.log(typeof m.default))"` prints `function`.
- [ ] **Step 4:** Commit `chore: move homepage to simple.html, vendor kaplay`.

### Task 2: Pure modules — pixel maps and start mode

**Files:**
- Create: `site/game/pixels.js`, `site/game/mode.js`
- Test: `test/pixels.test.mjs`, `test/mode.test.mjs`

**Interfaces:**
- Produces: `parsePixelMap(rows: string[], palette: Record<string,string|null>) -> {w:number, h:number, data:Uint8ClampedArray}` (RGBA; `.` and any char mapped to `null` are transparent; throws on unknown char or ragged rows).
- Produces: `stripFrames(frames: string[][], palette) -> {w, h: frameH, data}` — frames laid side by side for Kaplay `sliceX`.
- Produces: `initialMode({saved: string|null, touch: boolean, width: number, reducedMotion: boolean}) -> 'game'|'simple'`.

- [ ] **Step 1: Write failing tests**
```js
assert.deepEqual(parsePixelMap(['r.'], {r:'#ff0000'}), {w:2,h:1,data:new Uint8ClampedArray([255,0,0,255, 0,0,0,0])});
assert.throws(() => parsePixelMap(['rx'], {r:'#ff0000'}), /unknown/);
assert.throws(() => parsePixelMap(['rr','r'], {r:'#ff0000'}), /ragged/);
assert.equal(stripFrames([['r'],['.']], {r:'#ff0000'}).w, 2);
assert.equal(initialMode({saved:null, touch:false, width:1280, reducedMotion:false}), 'game');
assert.equal(initialMode({saved:null, touch:true,  width:1280, reducedMotion:false}), 'simple');
assert.equal(initialMode({saved:null, touch:false, width:699,  reducedMotion:false}), 'simple');
assert.equal(initialMode({saved:null, touch:false, width:1280, reducedMotion:true}), 'simple');
assert.equal(initialMode({saved:'game', touch:true, width:390, reducedMotion:true}), 'game');
assert.equal(initialMode({saved:'simple', touch:false, width:1280, reducedMotion:false}), 'simple');
```
- [ ] **Step 2:** `npm test` → FAIL (modules missing).
- [ ] **Step 3:** Implement both modules.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: pixel map parser and start-mode rule`.

### Task 3: World layout and trigger rules

**Files:**
- Create: `site/game/world.js`, `site/game/content.js`
- Test: `test/world.test.mjs`

**Interfaces:**
- Produces: `content` — `{ bio: string[], projects: {name, url, source, blurb}[], links: {id:'github'|'linkedin'|'twitter', url}[], hello: {text, url} }`, text copied verbatim from the old page.
- Produces: `THINGS` — array of `{id, kind:'tablet'|'crystal'|'lift'|'gate'|'bench', x, y, w, h}` in 320×180 space. Ground top at y=148. Order left to right: tablet (about), 3 crystals hanging from the ceiling, lift (blog), gate (projects), bench.
- Produces: `triggerFor(kind, event) -> 'about'|'blog'|'projects'|'link'|'hello'|null` where `event` is one of `'strike'|'down'|'up'`. tablet+up→about; crystal+strike→link; lift+down→blog (only when standing on it); gate+up→projects; bench+up→hello; everything else null.
- Produces: `createGate(cooldownMs: number, now: () => number) -> (key: string) => boolean` — true at most once per key per cooldown (default 800 ms).
- Produces: `canMove(state: {panelOpen: boolean, transitioning: boolean}) -> boolean`.

- [ ] **Step 1: Write failing tests**
```js
assert.equal(triggerFor('tablet','up'), 'about');
assert.equal(triggerFor('lift','down'), 'blog');
assert.equal(triggerFor('lift','up'), null);
assert.equal(triggerFor('gate','up'), 'projects');
assert.equal(triggerFor('crystal','strike'), 'link');
assert.equal(triggerFor('crystal','up'), null);
assert.equal(triggerFor('bench','up'), 'hello');
let t = 0; const gate = createGate(800, () => t);
assert.equal(gate('github'), true); t = 300; assert.equal(gate('github'), false); t = 900; assert.equal(gate('github'), true);
assert.equal(canMove({panelOpen:true, transitioning:false}), false);
// layout sanity: all things inside 320x180, no overlaps, left-to-right order
```
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement. Spread things so the player passes the tablet first (about is closest to spawn). Crystals hang low enough to reach with one jump + strike.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: world layout, triggers, content`.

### Task 4: Game page, scene and animations

**Files:**
- Create: `site/index.html`, `site/game/main.js`, `site/game/sprites.js`, `site/game/ui.css`
- Test: `test/smoke.spec.mjs` (Playwright, run with `npx playwright test`)

**Interfaces:**
- Consumes: everything from Tasks 2–3.
- Produces: `sprites.js` exports `SPRITES: Record<name, {frames: string[][], palette}>` for player (idle×2 breathing, walk×4, jump, fall, strike×3, sit), slash arc×3, tablet (2-frame glow), crystal (whole + 3 shard shapes), lift, gate (closed/open), bench, lantern, stalactite, root, ledge and ground tiles, three link glyphs.
- Page structure: `<canvas id="game">`, `<button id="mode-toggle">simple mode</button>` top right, `<div id="guide">` bottom left with the guide text, `<div id="panel" role="dialog" hidden>` HTML overlay for text (Cormorant Garamond in a thin pale ornate frame, selectable, links clickable).

- [ ] **Step 1: Write failing smoke test** — serve `site/` with `npx serve`; page loads with no console errors; canvas visible; `#guide` text equals the guide string; pressing ArrowRight for 600 ms changes `window.__game.player.x`; driving the player to the tablet and pressing ArrowUp opens `#panel` containing "I build backend systems"; Escape closes it; clicking `#mode-toggle` navigates to `/simple.html` and sets `localStorage.mode='simple'`; resize to 900×600 keeps an integer scale (`canvas.width / 320` is an integer).
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Build the scene. Animations from the spec, all required: walk cycle with cloak sway, jump/land squash, dust puffs, idle breathing, strike arc + screen shake + 60 ms hit-stop, light motes, two fog layers at different parallax speeds, falling ceiling dust, swinging flickering lanterns, tablet glow pulse, crystal shatter + regrow, lift descent + fade before navigating, gate grind open, bench sit + light pulse, panel fade-in with typewriter text (Esc or click skips), pulsing glyph above the nearest thing. Expose `window.__game = {player}` for tests. On `pageshow` with `persisted`, reset fade and player state.
- [ ] **Step 4:** Run smoke test → PASS. Open the page and check by eye that every action from the spec table works.
- [ ] **Step 5:** Commit `feat: platformer homepage`.

### Task 4b: Rooms

**Files:** Create `site/game/rooms.js`, `test/rooms.test.mjs`; modify `build-blog.js`, `site/game/main.js`.

**Interfaces:**
- Produces: `parseRoute(hash: string) -> 'hub'|'about'|'projects'|'blog'` (unknown → `hub`).
- Produces: `roomLayout(room, items: any[]) -> {width: number, things: {id, kind, x, y, w, h, item}[]}` — width = max(320, 64 + 72·n); items spaced 72 px.
- `build-blog.js` writes `site/blog/posts.json`.

- [ ] Tests: `parseRoute('#/projects')==='projects'`, `parseRoute('#/nope')==='hub'`, `parseRoute('')==='hub'`; `roomLayout('projects',[a,b,c]).things.length===3`; `roomLayout('blog',[]).things[0].kind==='engraving'`; running `node build-blog.js` creates `site/blog/posts.json` equal to `[]`.
- [ ] Implement; scenes listen to `hashchange`; left-edge exit and esc go to `#/`.
- [ ] Smoke: ↑ at tablet → hash `#/about`; `history.back()` → hub.
- [ ] Commit `feat: data-driven rooms`.

### Task 5: Mode redirect and blog link back

**Files:**
- Modify: `site/index.html` head, `build-blog.js` (nav "arda akman" link stays `/`)

- [ ] **Step 1:** Add smoke test: with `localStorage.mode='simple'`, visiting `/` lands on `/simple.html`; with a touch-emulated context and no saved mode, `/` lands on `/simple.html`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** First lines of `main.js` (before `kaplay()` runs) call `initialMode(...)` and do `location.replace('/simple.html')` when it returns `simple`. The body starts with `visibility:hidden` until this check passes, so there is no flash.
- [ ] **Step 4:** `npm test && npx playwright test` → PASS. `node build-blog.js` still succeeds.
- [ ] **Step 5:** Commit `feat: start-mode redirect`.
