# Hacklahoma 2027 landing page: handoff

Last updated 2026-12-01. Read this first in a new session.

## Where things stand

- **Live:** `main` deploys to Netlify at **https://2027.hacklahoma.org**.
  - **Launched 2026-12-01:** the site is the root page **`/`**, public, with no password. The old plain announcement page and the preview password gate are gone (both are in git history: `src/announcement/`, `src/components/Gate.jsx`, `preview/index.html`). Old **`/preview`** links redirect (301) to `/`.
- **Branches (since 2026-12-01):** `main` is the source of truth and has everything (`pivot` and `OceanEndingTest` are old and no longer updated). Small fixes go on `main`; a big new change gets its own branch off `main`, merged back when the user says. Pushing `main` deploys straight to the public site.
- **The page today:** Hero → "The spirit of Hacklahoma" → [Tyler's "Find your current" cards go here] → "Your journey" (added 2026-12-01) → FAQ ("A little guidance before you set sail") → the closing city, now the sponsors' section ("Our 2027 sponsors / Lighting the way.", Register, and the sponsors' logos floating in the city as it builds; changed 2026-12-01, replacing "Let’s see where your spark goes." and the separate sponsor wall) → Footer. It works on desktop and on phones from 320 to 440pt wide, and the user has confirmed it's smooth on their iPhone 17.
- **Next up:** the "Find your current" section (Figma layout; see Next steps), and wiring Register to the Hacksy sign-up link once someone copies it (see Registration).

**People:** the user (Kolby) drives step by step. The **director** and **Bryan (tech director)** review studies via artifact links and GIFs, and the user forwards things on Discord.

## The project

The landing page for **Hacklahoma 2027**, the University of Oklahoma's main hackathon, **February 6–7, 2027**. Theme: **"Where Worlds Meet"**.

Visual direction (agreed): one reference image of a figure sitting in dark blue night water surrounded by glowing amber paper boats. Calm, quiet, cinematic. Deep navy and teal, with one warm amber accent. Earlier drafts (Draft1–3) were abandoned because they tried to do everything at once; Draft3's uncommitted work is in `git stash` ("Draft3 WIP before pivot"). Don't revive it unless asked.

The layout blueprint is the Figma file (see Reference material). Content facts come from the 2026 site, not its design.

## How we work (important)

- **One designed piece at a time, matched to the Figma.** The user shares a Figma screenshot of a section and we build that section. Don't build several sections in one pass. A one-shot build of everything below the hero was rejected as "too Claude generated and rushed". The tells were code-drawn stand-in art, the same label + serif heading + grey paragraph formula in every section, and the same fade on everything.
- **After the hero, the page just scrolls.** No scroll-driven camera moves or "dive under the water" transitions. A descent study was built and rejected for this reason.
- **Crunch time means bigger steps, not less care.** Same quality bar, same verification.
- **Recommend one option and let the user choose.** Keep explanations plain.
- **Only commit or push when the user says so.** Pushing to `main` puts it live. A push the user didn't ask for in that turn gets blocked.
- **Verify before saying it works.** The browser pane is often hidden, which throttles animation, so use headless Chrome screenshots and measurements (see Testing).
- **"Launch it"** means start the dev server in the browser pane (`preview_start` name `site`).
- **Painted imagery (people, the city, card art) comes from ChatGPT** from a text-only prompt we write; code handles motion and light around it. Code-drawn figures and art were rejected.

## The site (React + Vite)

### One page

- `index.html` → `src/main.jsx`: the site (search engines may index it now; the page description is in `index.html`).
- `vite.config.js`: builds it to `build/` for Netlify, and sends `Cache-Control: no-store` from `vite preview` (testing only).
- `public/_redirects`: `/preview` and `/preview/*` → `/` (301), everything else → `/index.html`.

### The new site (`src/`)

- `main.jsx`: mounts the app and adds a `motion` class unless reduced motion is on.
- `App.jsx`: Nav, Hero, then a `.page` wrapper with Spirit, Faq and Footer. It runs `observeReveals` from `motion/scroll.js`, which adds `.in` to `[data-reveal]` elements when they scroll into view.
- **Register** (2026-12-01): one action everywhere: the hero's and the closing section's buttons and the nav's all go to the Hacksy application (`src/links.js`, `REGISTER_URL`). The nav's Register is hidden while the hero's own Register button is on screen and comes in once it has scrolled up behind the nav. The closing line under the heading is now "Save your spot at Hacklahoma 2027."
- `components/Nav.jsx`: wordmark, About and FAQ links (hidden on phones), Register (**TODO href `#register`**), and the **MLH 2027 member badge**. The badge is MLH's "gray" (navy) variant, hangs from the top-right corner, fades in with the hero and tucks up out of view once you scroll past the hero. MLH requires it top-right, and Hacklahoma must be an official MLH member event to use it.
- `components/Hero.jsx`: the hero copy and the lazily imported 3D scene. **It reveals only when `scene.ready` resolves and the hero's fonts have loaded** (fonts capped at 2.5 s, overall fallback 10 s). While waiting, a small amber "night spark" pulses after 1.2 s. Its button is Register (see Register above).
- `components/Spirit.jsx`: "The spirit of Hacklahoma / Small sparks. Extraordinary possibilities.", the copy on the right, then a rule with "Open minds / Shared ideas / Boundless possibility" (Figma layout).
- `components/Faq.jsx`: the Figma layout. A large heading on the left stays in place on desktop while the bold questions on the right open and close. There are 9 questions; the 2026 answers still need confirming for 2027 (cost, 18+, teams of 4, travel, new projects only). It ends with the MLH Code of Conduct and hacklahoma@ou.edu.
- `components/Closing.jsx`: "Your next big idea starts here / Let’s see where your spark goes." (Figma), then the **underwater city**. The still painting shows at once (framed by `scene/cityFrame.js`, the same crop the 3D camera uses); the live scene loads about a screen before you reach it, fades in over the still, and only draws while on screen. Reduced motion keeps the still. Its button is Register too.
- `scene/city.js`: the living city, **rebuilt 2026-12-01 from layers** (our own painting; the Figma's image, likely from the internet, is gone). Like a film's multiplane camera: the empty avenue (`assets/city2/base.webp`) is projected onto a measured 3D tunnel (vanishing point 795,740 in the 1536×1024 painting; focal 900 px; eye 1.6 m; glass walls ±9 m up to 6.5 m, vault crown 14.3 m; the hall at 120 m is excluded from the glass), and six buildings are painted cards standing at the depth where their base meets the avenue (`BUILDINGS`). **Build-in** (`play()`, called once the section is a third in view; reworked 2026-12-01 to be subtler): far pair, middle pair, near pair, overlapping over about 4.5 s. Each building **emerges from the deep water**: it fades in over 2.8 s through the water's teal (`DEEP`), soft at first (a blurrier mip level) and wavering as if seen through moving water, coming into focus as it drifts a short way (6% of the frame, `DRIFT`) in from its own side on a long ease-out with no overshoot; then its lantern and windows warm up, and only then do its reflections show on the wet stone. The camera pushes in slowly while the city forms. Far buildings keep a little haze (`haze`) so they sit back into the sea; a soft vignette (`.city-fade`) draws the eye down the avenue. Living effects: water light on the avenue and facades, subtle glass shimmer and wobble, light shafts, specks, faint fish beyond the glass, lantern halos, kelp sway on the cards. Before the build the page shows the empty avenue as the still; reduced motion, no-GPU and give-up get the finished city (`assembled.webp`). `?citydbg=1|2` shows caustics or surfaces; `?cityq=0..3` forces a quality level.
  - **The art pipeline:** ChatGPT master + three "peel" edits (prompts in `explorations/art-prompts.md` section 2; sources in `explorations/city/layers/`), upscaled 4× with Real-ESRGAN `realesrgan-x4plus`, then cut with `explorations/city/tools/cut_layers_sam.py`: each building is traced **whole** by Segment Anything (Meta's open-source model, box prompts in `BUILDINGS`) in the image where it's complete and in front; the base is edit-c with edit-b kept around the hall (its wings and hazy far buildings); the layers stack far to near, and wherever the stack still differs from the master next to a near building, the master's pixels join that near layer, so the finished city matches the painting. Exported with `export_city.py` to `src/assets/city2/` (desktop 2400 px and phone 1536 px sets; `city-layers.json`). Tools (scratch, not the project): Python 3.12 via `uv`, `torch`, `segment-anything`, `opencv-python-headless`, the `sam_vit_b_01ec64.pth` checkpoint; run on the CPU (the Apple GPU backend crashed). GIF: `exports/city-build-in.gif`.
  - **The back-left building** (2026-12-01): the painting's back-left corner was nearly empty haze while the back-right has a hazy building, so `back_left()` (in both scripts) adds the back-right one mirrored about the centre line, 6% smaller, a little lower and dimmer, into the base.
  - **Mist and bubbles in the build-in (2026-12-01):** pale sheets of sea mist (`mistFrag`) stand across the avenue behind the far pair, between the far and middle pairs, and between the middle and near pairs, so each building comes out through mist with mist still behind it. Each side's mist breaks into wisps and drifts outward as its pair arrives (`MIST`: `row`, `lag`, `rest`), then settles to a faint haze on the street. As each building settles, uneven bursts of bubbles rise around it: fizzes of tiny ones, a few big ones with small ones trailing, and the odd late straggler. They're different for every building and come from its foot and now and then a ledge (`bubbles` x-spots in `BUILDINGS`; `bubVert`). The water light on the street brightens a little on each side as a building lands (`uStir`). Phones get one mist sheet; at the lowest desktop level it drops to one sheet and no bubbles, and the weakest phone level drops the bubbles. Video: `exports/city-build-in-mist.mp4`.
  - **Videos for approval:** `exports/city-build-in-desktop.mp4` (1920×1080) and `exports/city-build-in-phone.mp4`. `?cityrec` makes the scene keep no clock of its own so `explorations/city/tools/record-video.mjs` (headless Chrome over DevTools; dev server on 5182) can step it at exactly 30 fps; encode the frames with ffmpeg (`pip install imageio-ffmpeg` provides one).
  - **Camera kept small on purpose** (sway ±0.09 m, pointer ±0.12 m, dolly 0.3 m): the buildings are flat paintings at their depths, and bigger moves slide the near ones off the ones behind (the turret came off the castle building).
  - **Older and weaker devices (measured 2026-12-01):** the still painting is always the baseline. No live scene at all with reduced motion, data saver, ≤2 GB memory or ≤2 CPU cores (where the browser reports them), no WebGL, or software rendering (no real GPU; the hero notes the chip at startup in `scene/gpu.js`, because asking later stalls for seconds on such machines). Live, it steps itself down (`LEVELS` in `city.js`: sharpness 1.5× → 1× → 0.85× → 0.7×, then no water light, then no fish and half the specks) whenever it averages under ~25 fps, and past the last level fades back to the still and frees the GPU (about 7 s on a hopelessly slow device). It loads without freezing (images decoded and pre-flipped off the main thread, one texture upload per frame, shaders compiled in the background; the setup costs one ~50 ms frame), draws every other frame while the page is actively scrolling, and falls back to the still if the GPU resets. Phones load a 1600 px painting and an 800 px mask. `?cityq=0..3` forces a level; the canvas's parent carries `data-q` with the level it settled on.
- `components/Journey.jsx`: "Your journey / From 'what if' to 'we made this.'" (Figma): four steps on a line. When you reach it a spark runs along the line (down the left on phones) and lights each step's dot as it passes; without motion everything is just lit. CSS only.
- **Sponsors (2026-12-01):** one list, `src/sponsors.js` (how to add a sponsor is at the top; only confirmed ones go on the page). Confirmed (sponsorship team, 2026-12-15, in this order): **Gold** Virtualitics; **Silver** Boeing, Alias Cybersecurity, American Fidelity, Love's (added 2026-12-19); **Bronze** Coca-Cola; **Special Thanks** Williams (the Tulsa energy company), MLH and OU Fab Lab (added 2026-12-19; no logo of its own found, so its name shows as text until the team sends one). Boeing's and Coca-Cola's logos came from the 2026 site, Alias's from the team, the rest (and all the links) from each company's own website (MLH: `static.mlh.io/brand-assets`). The team asked: Virtualitics biggest, the three silvers the same size, Coca-Cola smallest, biggest at the top. **Logos are in each brand's own colours** (user, 2026-12-15; Boeing blue `#0033A1`, Coca-Cola red `#F40000`, Alias's two purples, Williams blue swoosh + black lettering, MLH's red/blue/yellow; Virtualitics and American Fidelity in their own dark-background versions). Several of those colours sink into the night city, so each logo has a soft lantern-coloured light behind it (`.sky-logo::before`, a radial gradient; strength per logo is `glow` in `sponsors.js`). White cards behind the logos were tried and rejected.
  - **Logos in the air over the city** (the page): each sponsor's logo sits in the air over the avenue (`logoLayout()` / `LOGO_ROWS`: one centred row per tier, gold at the top, then silver, bronze, special thanks, filling the air from under the Register button down to the hall's steps, all at the same depth so sizes compare truly; `fit()` and per-logo `size` even out logos of different shapes). Once the last building is in place they fade in row by row from the top (`inAt` 3.9–4.8 s into the build-in, a 1.1 s fade) and then stay still. **The sponsor team asked (2026-12-01) for the logos to be still and as little altered as possible:** no motion of their own. (They were plain white until 2026-12-15; now in brand colours with a soft light behind, see above.) They're page elements over the canvas (`.sky-logos` in `Closing.jsx`): crisp, real links, read by screen readers. Every frame the scene reports its camera (`onCamera`) and `cityPoint()` (in `scene/cityFrame.js`, the painting's projection) pins each logo to its spot so it sits with the buildings as the camera breathes; over the still painting (reduced motion, no GPU, give-up) they're simply there. A narrow screen shrinks every row together so the widest (silver) fits across it.
  - **Banner studies, kept as ideas** (`scene/cityBanners.js`, `bannerLayout()`): `?banners=float`: banners on stone blocks (texture cut from the painting, `assets/city2/stone.webp`) that arrive with the buildings, then rise on glass floats out of their rolls, trailing bubbles that clear; swallowtail at the top. `?banners=hang`: banners unrolling down from the glass vault on cords. Both stitch the logo in the tier's metal with the same glow, keep a link over each logo, and draw over the mist. The user liked both but found the logos too small on cloth; the floating logos replaced them.
  - The fade above the city (`.city-fade`'s cup) is shallower than before, so more of the vault shows. The old sponsor wall and its "Become a sponsor" link are gone (the title above the city is now the sponsors' copy, so a wall would repeat it).
- `components/useSection.js`: the nav's "The Experience" and the footer's "Experience" links appear only once a section with `id="experience"` is on the page (Tyler is building "Find your current").
- `components/Footer.jsx`: the wordmark alone (no tagline, as asked 2026-12-01), About and FAQ links, © line, email, MLH Code of Conduct.
- `components/Lines.jsx`: headings that rise in line by line (used by Spirit and FAQ).
- `index.css`: all styles. Fonts are Cormorant Garamond (400/500/700 and italic), DM Sans and DM Mono, from Google Fonts in `index.html`.

### The 3D hero (`src/scene/`, framework-free three.js 0.160.0, pinned)

- `heroScene.js`: assembles the hero: camera views (desk, wide, portrait, all eye level), the fleet, the painted person and the sky.
  - **Quality tiers:** `high` (desktop), `phone` (default on phones: 2× sharpness, half-size bloom, 512 reflection, no grain, no MSAA) and `low`. Force one with `?q=low|phone|high`.
  - **`?fps`** shows a meter: fps, worst frame, tier, render size, and a startup timeline ("scene · compiled · smooth") with the worst freeze while loading.
  - **`ready`** resolves after shaders compile, the sky's fonts land, and 12 frames in a row come in under 40 ms (8 s cap). Boats start lighting after that.
  - Portrait screens use a wider headline clearing in the sky and no extra-wide sky. Phones draw the sky instantly instead of animating it on.
  - The camera view only changes when the layout really changes, not when Safari's address bar resizes the page.
- `water.js`: reflective water (Reflector + custom shader), the boat fleet, post (bloom, grade with optional grain; Kuwahara off), pointer drift. It takes `opts.quality`. The canvas uses `touch-action: pan-y`, because OrbitControls otherwise blocks touch scrolling. The scene stops drawing when less than 20% of the hero is on screen.
- `sky.js`: the constellation sky (style `blend`). It's pinned to the camera (the stars don't move with the pointer), widened with extra star field on desktop so there are no side margins, drifts on its own five-minute loop and draws on over 13 s on desktop. **The local working copy also holds the uncommitted gilded style. See "Local-only" before editing or committing this file.**
- `boat.js`, `paper3d.js`, `painted.js`: the paper boat (2D renderer + 3D geometry/shader) and the painted figure card with the light in their hands.
- `figureStudy.js`: how the person meets the water. Live: a dark, painterly wooden rowboat (clinker planks, painted rails, candle-lit inside, moonlit rim) that hides the painting's cut and bobs on the swell. `?fig=lantern` / `?fig=soft` / `?fig=water` show the alternatives (lantern on the bow, ripples, the old straight cut). The boat turns on 4× MSAA in the composer for its long edges; the last slow-device step-down halves it (laptops) or turns it off (phones).
- `src/intro/sparkIntro.js`: the opening animation (bee "orbit" style), finished but **not wired in** (see Open items).

### Older and weaker devices (added 2026-12-01)

- **`scene/gpu.js` `probeGpu()`** runs before the hero starts: a throwaway WebGL context with `failIfMajorPerformanceCaveat` (no context = software rendering or a blocklisted GPU), plus a check of the chip's name. The answer is cached for the closing scene (asking later stalls for seconds on such machines).
- **No usable GPU:** the hero shows a still of its own scene (`assets/hero/hero-still.webp` landscape, `hero-still-tall.webp` for portrait screens, captured from the live scene with the text hidden; only downloaded in this case), the 3D is never loaded, the city keeps its still, and `<html>` gets `.no-gpu`, which swaps the page's blur effects (title halos, load-in blur, frosted nav) for the phones' blur-free versions. Measured with Chrome on a software GPU: 60 fps from about 2 s after load (before: crawling for 7 s). `?still` shows this version on any machine.
- **Too slow for the hero:** `createHeroScene(…, { onTooSlow })`. After its two step-downs, under ~25 fps (or three 250 ms frames in a row) fades the canvas out over the still and disposes the scene; a device whose typical (median) frame is still over 60 ms 4 s into warm-up switches straight away instead of waiting out the 8 s reveal cap. Phones at 4× and 6× CPU slowdown were not affected.
- Recapture the stills if the hero scene changes (headless Chrome, hide `.copy,.corner,.nav,.mlh-badge,.veil,.night`, 1440×810 at 2× and 390×844 at 3×, after ~17 s so the sky and boats are fully lit).

### Phones: what mattered (measured on the user's iPhone 17)

Chrome on the Mac, even with a slower CPU simulated and in Playwright's WebKit, did **not** reproduce the iPhone problems. Only the real phone did. What fixed it:
1. **No CSS blur filters on touch screens.** The title's moonlit halos were two copies of the word blurred by 25 px and 84 px. Safari re-blurred them every frame while the title faded in, freezing the page at about 1 fps (733 ms frames) just as the lines below it faded. Phones now get a gradient glow (`.moon::before`). The load fade drops its blur and animated letter-spacing, and the solid nav bar replaces the blurred one.
2. **Touch scrolling:** see `touch-action` above.
3. **The sky draw-on** sent about 6 GB of texture uploads in 10 s. Phones draw it once instead.
4. **Reveal only when smooth and when fonts are in.** Otherwise lines "spawn" instead of fading.
5. **Layout:** sizes scale with screen width (320–440pt). The hero copy is anchored from the top, not centred, and there are tighter rules for short screens; safe areas are respected.

## Registration (Hacksy)

Bryan says a Hacklahoma event already exists on **Hacksy**, the user's own hackathon platform (a separate repository on the user's machine; Go API + React portal + Expo app).
- The link to use is in the **organizer portal** (https://portal.hacksy.app, Google sign-in): **Events → the event → Home → "Share your sign-up" → Copy** ("Sign-up link").
- From the Hacksy code, it will look like `https://hacksy.app/events/<org-slug>/<event-slug>/apply` for an application event, the same without `/apply` for one-tap sign-up, or `https://hacksy.app/apply?eventId=<id>` for unlisted or invite-only events. The slugs aren't in the code; **don't guess the URL**.
- On 2026-11-25/26, hacksy.app returned **502** and the portal API was intermittent (production is tunnelled from someone's PC). The event must also be **published**, or its link shows "No event at this link".
- **Done 2026-12-01:** every Register button points at `https://hacksy.app/events/hack-ou/hacklahoma-2027/apply` (`src/links.js`). Still confirm hacksy.app is reliably up and the event is published before launch.

## Decisions made

- **Boat:** live 3D, Lantern style (amber inside, dark hull, translucent rim), softened folds, subtle drift and flicker, "Ignite" on hover.
- **Water:** smooth ripples.
- **Figure:** an AI-generated painting (ChatGPT), cut out, eye level, lower left, static. **The camera stays near eye level.** On 2026-12-01 the Hacklahoma lead asked for it smaller (height 1.05 → 0.86 in `heroScene.js`) and more gender-neutral; the repaint prompt is section 0 of `explorations/art-prompts.md`. A gender-neutral repaint with empty hands and a live 3D boat on the palms was tried the same day and reverted at the user's call; the site keeps the original figure (smaller). That painting and its cut-out are parked locally (not committed) in `explorations/figure/ref/person-neutral-*.webp`. On 2026-12-07 the director found the cut into the water too sharp; after drafts (softer waterline, rowboat, rowboat with lantern) the user picked the **wooden rowboat**, made to match the painting's dark, brushy style (see `figureStudy.js`).
- **Sky:** Blend style with our four constellations (The Vessel, Two Worlds, The Spark, The Bracket), SASEHacks-style coordinate labels, and draw-on. It moves independently of the foreground (director's request) and is pinned to the camera so the pointer doesn't move it. The gilded style was explored and kept local-only (user's call).
- **Wordmark:** moonlit (director's "glow like the moon"). Two blurred halos on desktop, a gradient glow on phones.
- **Hero copy:** "February 6–7, 2027 / University of Oklahoma" (two lines on phones), "Every great idea starts with a spark.", "Hacklahoma", "Oklahoma’s largest 24-hour hackathon" (changed 2026-12-01), "Register" (to the Hacksy application), "First-time hackers. Seasoned makers. Everyone aboard." (hidden on very short phones), "Scroll to explore" in the bottom-right corner (links to `#about`). "Where worlds meet" was taken off everywhere on 2026-12-01 (the bottom-left corner, the footer, the page description): it's going to be part of the theme statement.
- **MLH badge:** the navy ("gray") 2027 badge.
- **Opening animation (on hold):** Orbit with the bee.
- **Bryan's moodboard ("Journey Beyond the Horizon"):** mood only. Possibly borrow the Darkness → Signal → Discovery → Connection → Possibility flow, a distant lighthouse, and compass / north-star icons. Not the stone archway.

### Tried and rejected (don't redo without asking)

- **Quick build of all sections at once** (orbit carousel for the three cards, journey timeline, closing city, a "spark" line travelling down the margins, Lenis smooth scroll, drifting specks, light-ray stripes, code-drawn stand-in art). All removed, **never committed**. The user **did like the orbit carousel idea** for "Find your current": the focused card in front, the other two behind, a constellation ring with a star you drag to rotate them, and a "Drag me by the star" hint. Worth revisiting as its own study.
- **The descent** (scroll takes the camera under the water to a deep city): rejected, code deleted. The study artifact still exists: https://claude.ai/artifact/Lbuhcrv88qcSvU7BHkzaMP.
- **Zooming the sky to fill wide screens:** too zoomed; replaced by widening it with more star field.

## Open items

**Questions waiting on the director, Tyler and the domain owners are collected in `DIRECTOR-QUESTIONS.md`** (2026-12-01). Update it as answers come in.

1. **Register link:** set (`src/links.js`); confirm hacksy.app is reliably up and the event is published before launch.
2. **FAQ answers** come from 2026; confirm for 2027.
3. **AI-art approval:** the figure is AI-generated. Check with Hacklahoma and OU before launch.
4. **Sponsors:** no 2027 list yet.
5. **Intro not wired:** mount the scene with `intro: true`, call `playSparkIntro({ target: face, wordEl: moon, hooks: scene.intro, ready, style: 'orbit' })`, drop `.rise` from the h1, play once per session, and keep the reduced-motion path. It now also has to coexist with the `ready` / fonts reveal and the phone tiers.
6. **Desktop sky draw-on** still uploads about 6 GB of textures in its first 10 s (fine on desktop GPUs, wasteful). Fixing it properly means editing `sky.js`, which also holds the local gilded code.
7. **Launched (2026-12-01):** the gate and noindex are gone and the site is the root. Still to confirm: the MLH member-event status.

## Next steps (suggested)

1. **"Find your current"** (Figma: "The experience / Find your current." with "There's more than one way to make a little magic." on the right, then three cards: 01 Follow a spark, 02 Find your crew, 03 Make waves). Ask the user for the Figma screenshot. Consider the orbit carousel idea as a study. Card art: ChatGPT paintings (prompts in `explorations/art-prompts.md`).
2. **Registration link** once available.
3. The remaining Figma sections, one at a time: "Your journey / From 'what if' to 'we made this'" (four steps) and the closing "Let's see where your spark goes." (with the underwater-city painting).
4. Confirm FAQ answers; sponsors; the intro decision.

## Local-only (not committed, keep it that way unless asked)

- **Gilded sky:** extra code in the working copy of `src/scene/sky.js` (88 lines, the `style === 'gilded'` block), study 07 `explorations/gilded/`, `exports/sky-current-vs-gilded.jpg`. When committing other `sky.js` changes, stage a copy without that block (as done for `93e2e21`).
- `explorations/homie/`: not ours; leave it.
- `.claude/`: local config, including `launch.json` (see Running).

## Design studies (`explorations/`)

Standalone pages; their scene modules are symlinks to `src/scene/`.

| Study | Folder | Artifact |
|---|---|---|
| 01 Paper boat | `boats/` | https://claude.ai/artifact/JMcVsG377CTgvPXUWvnDrU (public) |
| 02 Water | `water/` | https://claude.ai/artifact/ML8GtwLxR9FHYLhWAzuzi4 |
| 03 Figure in the water | `figure/` | https://claude.ai/artifact/PmGWNEBzwMnVrVZjYbRtJT |
| 04 Constellation sky | `sky/` | https://claude.ai/artifact/1m7eqMo9eU5xxPJ4eYen1E |
| Hero prototype | `hero/` | https://claude.ai/artifact/Y9iA9DY1i5awXfNc3RtGee (public) |
| 05 Moonlit wordmark | `wordmark/` | https://claude.ai/artifact/1wEetoo2whWEorGF2DFeKD |
| 06 Opening animation | `intro/` (`?manual` for stepping) | https://claude.ai/artifact/HiGNVsoqRDt9oWz4euUv9r |
| 07 Gilded sky (local-only) | `gilded/` | https://claude.ai/artifact/BG7S3cDDVM7QKxp2VRQU9R |
| 08 Descent (rejected, code deleted) | — | https://claude.ai/artifact/Lbuhcrv88qcSvU7BHkzaMP |

`explorations/art-prompts.md`: ChatGPT prompts for card 02 ("Find your crew"), the underwater city (closing + card 03), and an optional card 01. `exports/`: intro GIFs (`orbit-bee.gif` is the current direction).

## Reference material

- **Figma:** https://www.figma.com/design/KPhBBYkay3CuW7aPDMeblS/Untitled. Readable without sign-in: https://www.figma.com/proto/KPhBBYkay3CuW7aPDMeblS/Untitled?node-id=0-1&scaling=scale-down-width&content-scaling=fixed (click the canvas, then scroll).
- **Motion references (Pinterest):** a moon that travels with the scroll (https://pin.it/6BAVavAmS; the video plays without signing in once its sign-up pop-up is closed), an underwater village (https://pin.it/5DC45iHm8), KRAI-style focused cards (https://pin.it/1EK7bsclT).
- **2026 site (content only):** https://2026.hacklahoma.org. Contact: hacklahoma@ou.edu.
- **MLH brand guidelines:** https://www.mlh.com/brand-guidelines (the 2027 member badge and its embed code).
- **Bryan's moodboard:** a Discord attachment; ask the user to resend it if needed.
- **Measured palette:** water `#02233c` / `#07405d` / `#25516b` / `#041a2c`; boat interior `#e48821`, hull `#443732`, glow `#ffa63e`; UI ink `#f6ecd9`, amber `#e8b86a`, page `#07121c`.

## Running

`.claude/launch.json` entries (use `preview_start` with the name):
- **`site`:** dev server, http://localhost:5182 (the site is at `/`). It runs React StrictMode, so the scene is built twice; don't judge performance here.
- **`built`:** production build + `vite preview` on http://localhost:5183. Use this for performance measurements.
- **`lan`:** production build served on the Wi-Fi at port 5184, for the user to test on their phone: `http://<Mac's LAN IP>:5184/?fps` (find the IP with `ipconfig getifaddr en0`). Stop it when done.
- **`studies`:** `explorations/` on port 5181.
- Build: `npm run build` → `build/` (both pages).

## Testing (headless, because the pane is often throttled)

Scripts live in the session scratchpad, so recreate them as needed: install `playwright-core` in a scratch folder, never the project. Launch the system Chrome headless with `--use-angle=metal --ignore-gpu-blocklist`; Playwright's WebKit (`npx playwright-core install webkit`) is useful for engine checks. To skip the Gate, set `localStorage['hk27-preview']` to the hash in `Gate.jsx` with `addInitScript`. Measurements that proved useful:
- phone screenshots at 320×568, 375×667, 393×852, 402×874 and 440×956 (`isMobile`, `hasTouch`, DPR 2–3), plus a layout report (element boxes, horizontal overflow)
- a touch swipe via CDP `Input.synthesizeScrollGesture` with `gestureSourceType: 'touch'`, to check that scrolling works
- launch cost with `Emulation.setCPUThrottlingRate` 4×: time to `.ready`, long tasks, especially any after the reveal
- GPU texture upload volume, by hooking `texImage2D` / `texSubImage2D`
- each hero line's opacity sampled every 100 ms after the reveal (fades), including with the Google font files delayed through `page.route`

**But the real iPhone is the final test.** The `?fps` meter screenshot from the user's phone is what found the blur freeze.

For GIFs of motion: step `window.__intro.seek(t)` at 15 fps in `explorations/intro/?manual`, screenshot each frame, then assemble with Pillow (600×375, one shared 200-colour palette).
