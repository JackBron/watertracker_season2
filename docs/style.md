# Wellspring: art direction and style guide

How the site looks, and the rules every new space, glass, sign, effect and HUD panel follows so it keeps looking that way.
Read this with [CLAUDE.md](../CLAUDE.md) (code layout, space contract). The engine already enforces part of it; this doc covers the rest.

Conventions in this file:
- **[current]** is what the code does today (source file named). Changing it is an engine change.
- **[rule]** is a requirement for new work. **[proposed]** is a number or fix not in the code yet; it needs the owner's OK (see section 11).
- World units: 1 = 10 cm. Hatch pixel sizes are CSS pixels (the shader divides by device pixel ratio).

---

## 1. Pillars

1. **A warm, tactile bar.** One wood-and-plaster room, lit like a pub after hours: brass, oak, aged metal, velvet. Things look handled and a little worn, never glossy-new or sci-fi.
2. **Ink drawing over rich colour.** The Hatch look is a pen drawing laid on full-colour paint: dark ink outlines, hatching only in shadow, colour as saturated as the realistic render. It must never look like a grey pencil sketch or a flat cartoon.
3. **Water is the hero.** It is the only thing the app is about. It has the richest colour on screen, the most motion, and the only moving highlights. When a new element competes with the water for attention, quiet the element.

Tie-breakers: tactile beats clean; colour beats line weight; readable text beats any effect.

---

## 2. The two looks

| | Hatch (production) | Realistic |
|---|---|---|
| Use | **The production style** (owner decision). The only look players see by default; the look to design for. | Dev reference and fallback only: `H` key, "Compare" split, `?debug`. Not a player-facing choice. Must never break. |
| Colour | Realistic colour, slightly richer (1.18x saturation), paper grain on top | ACES tone map, vignette, film grain |
| Form | Ink outlines + shadow hatching | Shading and AO only |
| Water | Painted wash per water colour, horizontal strokes, deeper = darker | Physical transmission and absorption |

**Must stay true in both** [rule]:
- Same geometry, lights, shadows and palette. A look changes drawing, never hue or layout. If something is only readable in one look, it is a bug.
- Lettering stays legible and un-hatched (clean layer, section 5).
- Gold-at-goal is unmistakable and the colour of the water is identifiable.
- The HUD cards are identical; only `--paper` shifts (`#f1ead9` Hatch, `#f4f1ea` Realistic, `css/style.css`).
- Build and review new work in Hatch first, then press `H` and check Realistic (kept as the reference render).

### Future looks (purchasable shader styles) [rule]
The owner is open to extra shader styles later, sold as options. Hatch stays the default and the free baseline. A new look:
- is another mode of the same post-process (`stylize.js`), reading the same inputs (colour, normals/depth, water mask, clean layer), so spaces never need to know which look is active;
- must satisfy the whole "must stay true" list above and the section 9 contrast rules, and ships with its own palette-safe paper/ink pair for the HUD;
- passes the section 10 checklist in full and costs no more than Hatch (section 9 budgets);
- is **bought in the customisation zone's shop with in-game currency** (owner decision), so it is cosmetic only, and the entitlement is stored with the player's other unlocks (see the customisation, leveling and backend designs), never hard-coded in a space. The chosen look is switched in Settings, Display (section 7), and previewed in the shop.
- the same shop can sell other themes, such as extra water swatches, from the same fixed-palette rule.

---

## 3. Palette

All values below are lifted from code. Use these before inventing new ones; a new hue needs a row in this table.

### Paper and ink (UI and Hatch shader)
| Name | Hex | Where |
|---|---|---|
| Paper | `#f1ead9` | `--paper`; HUD cards; Hatch page colour (`stylize.js` `paper` 0.945/0.918/0.851) |
| Paper 2 | `#e7dec9` | `--paper-2` (reserved, little used) |
| Paper (Realistic) | `#f4f1ea` | `body[data-mode=realistic]` |
| Ink | `#1c2230` | `--ink`; all UI borders and text; Hatch outlines and hatch strokes (`ink` 0.11/0.135/0.19) |
| Ink soft | `#5b6170` | `--ink-soft`; secondary text |
| Line | `rgba(28,34,48,.22)` | `--line`; dashed dividers, fine hatch fills |
| Danger | `#b3402b` | delete hover, goal marker on the week chart, slot remove |
| UI water | `#2f7fa3` | `--water`; amounts, bars, selected outline |

### Room materials (procedural, `textures.js`, `hall.js`, `bar.js`)
| Name | Value | Where |
|---|---|---|
| Oak, planks | `hsl(26±, 22–30%, 34–44%)` | shelves, counter, floor (darker, light 24), wainscot (light 40) |
| Dark wood | `0x8a6a50` tint | back-bar cornice, side posts, counter panel |
| Trim | `#4a3322` | wainscot cap, skirting, picture rail |
| Plaster | `#e4dccb` | all upper walls (one treatment, `hall.js`) |
| Brass | `#c9a253`, metalness 1, roughness .28–.3 | shelf lips, bar rail, pedestal ring, niche trim |
| Aged brass plate | `#b8924e` → `#97733a` → `#6b4f24` | name plaques; "You" plaque is blackened iron `#55545a` → `#3b3a3f` → `#24232a` with `#e3b45a` lettering |
| Sign green | `#1d2a24`, text `#d8b25e` | WELLSPRING sign (brass frame `#c9a253`) |
| Marble | `#e9e5dc` + grey veins | workshop pedestal |
| Velvet | `#5e1424` | pedestal pad: the one deep red in the room |
| Stone | blocks `hsl(30–45, 6–12%, 50–66%)`, mortar `#4a4744` | dungeon frame and tunnel |
| Iron | `0x1d1d1f`, metalness .8 | door straps, torch brackets |
| Studio background | `#1c1916` | scene background (behind everything) |

### Water colours (`vessels.js` `WATER_COLORS`) [current]
`color` tints the water itself; `wash` is the paler tone Hatch paints it with.

| Key | Color | Wash |
|---|---|---|
| spring (default) | `#3d9fd0` | `#9fd0ea` |
| glacier | `#8fd8ea` | `#c9ecf5` |
| lagoon | `#14a89a` | `#8fd8cc` |
| mint | `#58cc8a` | `#b2e6c4` |
| rose | `#e0709c` | `#f2bdd0` |
| lavender | `#9278dc` | `#cdc0f0` |
| tea (replaces honey) | `#b5642a` | `#e6b892` **[provisional]** |
| ink | `#2445a8` | `#8a9ed8` |

New water colours [rule]: mid saturation, one clear hue, readable against plaster, oak and a white page. Keep them at least visibly distinct from gold (so `tea` stays the most orange one; do not add a yellow or amber water). Honey was retired because it measured ΔE 3 from goal gold (see `docs/customization.md` 7.2); stored `honey` loadouts map to `tea`.

**Colour picker** (owner decision: a fixed palette, no colour wheel) [rule]: the player chooses from a predefined palette of swatches, none of them in the gold/amber hue band (so gold keeps meaning "goal reached"; `tea` is the closest allowed and stays the most orange). Each swatch is a `{ color, wash }` pair authored by hand, like the table above, and passes the "new water colours" rule. Adding a swatch needs a row in that table and a screenshot of it in both its glass and its plaque groove. Colours beyond the base palette can be shop items (below). Store the swatch key, not a free hex.

### Gold [current: `vessels.js` `GOLD`, `plaques.js`]
Absorption `#e8a33a`, amber depths (0.72, 0.44, 0.13), pale surface (1.14, 1.04, 0.86), glow `#ffb84a`, Hatch wash `#f0cf7e`, caustic `#ffd27a`; plaque goal bar `#e8b64a`; rank medal `#f5d36b`.
**Gold means "goal reached" or an earned reward, nothing else.** Do not use gold for decoration, hover states or ordinary buttons. Brass is furniture; gold is achievement. [rule]

### Fire and torch light
Flame shader colours (before tone mapping): rim `#8c0f03`, body `#ff5c08`, heart `#ffad29`, core `#ffe69e`; light `#ff8f3a`, deep light `#ff7a2e` (`fire.js`, `dungeon.js`). Orange is reserved for fire and gold stays amber, so the two never merge.

### Dungeon HUD (separate dark card) [current, outside the CSS tokens]
`rgba(20,16,12,.78)` fill, `#8c6a2e` border, title `#d8b25e`, body `#f1e6cf`. **Stays dark** (owner decision): it reads as lantern-lit. Move these colours into CSS variables (`--dungeon-card`, `--dungeon-edge`, `--dungeon-title`, `--dungeon-text`) so the card is a documented second skin.

---

## 4. Lighting

### Rules
- **Lights belong to a space.** Each space returns its lights in `lights`; `main.js` switches them on only while that space is in view (plus 2.6 s after leaving, so the turn does not pop). Every light costs shading time on every glass pixel in the whole room. [current, rule]
- **Budget per space** [proposed]: at most 6 lights switched on, at most 1 shadow-casting light, no point-light shadows. Current counts include the shared hemisphere light:

| Space | Lights (on) | Shadow caster |
|---|---|---|
| Bar | key `DirectionalLight` `#fff0dc` 1.5; fill `#d9e6ff` .35; rim `#cfe3ff` .55; one warm `RectAreaLight` `#ffdcb0` 6.5 per shelf (1-3) | key, 2048 map |
| Workshop | `SpotLight` `#fff0dc` 1100, angle .32, penumbra .55 (pedestal pool); warm `PointLight` `#ffc98a` 40 fill | spot, 1024 map |
| Dungeon | two torch `PointLight`s `#ff8f3a` (32, flickering .85 +/- .22); deep stair light `#ff7a2e` 45; cool `DirectionalLight` `#9fb3d6` .25 | none |
| Shared | `HemisphereLight` `#fff2e0` / `#4a3524` .9; studio environment map, intensity .55 | none |

Measured at 15 players: bar 7 lights, workshop 3, dungeon 5. [measured]

- **Warm key, cool rim.** Key light warm (about 3000-3500 K feel), rim light and distant fill pale blue. Warm vs cool difference is what makes the glass edges read. Shadows are warm brown (the floor bounce is `#4a3524`), never grey-blue.
- **Light direction is shared:** from the upper left and front. A new object's shadow must fall right and back. Decals use `lightDir` for the fake contact shadow.
- **Shadows** [current]: opaque furniture casts full shadows. **Glass and water cast partial shadows only** through `castGlassShadows` (`stage.js`): screen-door discard keeping 22% (glass) and 50% (water), softened by PCF. Never give transparent things a full shadow. Contact decals under glasses (dark blob plus shimmering caustic) stay out of the outline pass.
- **Small light sources** (strips, torches) are real lights only when the space has budget; otherwise fake them with an emissive strip (`MeshBasicMaterial`, colour x4) like the bar shelf lights.

### Avoid
- A white or bleached spot on a wall (the torch light sits 0.9 units off the wall for this reason).
- Fully dark areas: the hemisphere plus environment keeps shadow tones readable, because Hatch turns the darkest tones into dense crosshatch and ink.
- Coloured lights stronger than the warm/cool pair, other than fire. Any extra hue fights the water colours.
- Spotlight cones that visibly end on a wall.
- More than one `castShadow` light, or shadow maps bigger than 2048.

---

## 5. Hatch rules

Everything here is in `js/core/stylize.js`. Constants are in CSS pixels unless noted.

### What the look is made of [current]
1. **Colour fill:** the realistic pixel, 1.18x saturation, mixed 5% to white, multiplied by paper grain (`fbm` noise, +/-7%). Not a cream tint: the page carries the scene's own colour.
2. **Shadow hatching only.** Lines describe *shadow*, never light areas or flat surfaces. `tone = clamp((0.5 - L) * contrast + 0.5)` with `contrast` 1.35. Four passes, each starting at a darker tone:

| Pass | Angle | Spacing | Starts when luma is below (at contrast 1.35) | Max stroke |
|---|---|---|---|---|
| 1 | 45 deg | 6.5 px | about .53 | .48 |
| 2 | -45 deg | 6.5 px | about .41 | .45 |
| 3 | horizontal | 5 px | about .29 | .45 |
| 4 | vertical | 4.5 px | about .20 | .50 |

   Lines wobble (a 5 px noise warp), each line is jittered 25% of its spacing, and strokes break along their length like pencil. Strength has a +/-11% noise variation.
3. **Ink outlines** (`edges()`): a Sobel filter over depth and normals. Outlines are *depth-weighted*: 1 px far away, up to 2.2 px (times DPR) near, fading in between 10 and 40 world units from the camera. The ink is `ink` at 92% (opacity scale .75 far to 1.0 near).
4. **Ambient occlusion** darkens creases and contacts before tone is measured, so contact shadows turn into hatching without extra effort. `aoStrength` .6 (x1.2 in Hatch), radius .5, 14 samples.
5. **Glint:** a pixel brighter than luma .86 (full at .97) is pushed toward bare paper white and is never hatched. Specular highlights on glass are the "paper showing through". Never darken highlights.

### Water [current]
- Rendered into the half-resolution **water mask** (`WATER_LAYER`). Mask colour = the water's `wash`; mask alpha runs .75 (bottom) to 1.0 (surface), which gives depth.
- Fill: the wash (deeper = wash squared and darker, near surface = slightly lifted) blended 55% with the realistic colour, so it stays recognisably "that water colour".
- Strokes: slow horizontal lines, 7.5 px apart, gently waving (+/-2.2 px, over time), thicker toward the bottom, thinner across the top surface, drawn in an ink mixed toward the water colour (`waterInk`), not black.
- Ordinary hatching is reduced to 40% inside water.
- Gold water sets `maskColor` to the gold wash; Hatch paints it gold with no extra code.
- **Anything floating in water** (trinkets) enables `OCCLUDER_LAYER` so it cuts a hole in the mask where it breaks the surface. Falling streams enable `WATER_LAYER` and copy `maskColor` from their glass.

### Clean layer [current, rule]
**Any lettering in the scene (signs, plaques, plates, numerals, labels on geometry) must enable `CLEAN_LAYER` on its mesh.** The Hatch look then shows that mesh's true pixels (a trace of paper grain only), with no hatching, no wash and no glint bleaching. Without it, text becomes unreadable under crosshatch. This is the single most common way to break the look. Also:
- Lettering is drawn on a canvas texture at least ~190 px per world unit (the bar sign and dungeon sign are 190-200; plaques are 550). [proposed floor]
- Text size: letter height at least 0.12 units for any text the player is meant to read from the default camera.
- Dark lettering on a lit plate, or light on dark, with at least 4.5:1 for body text and 3:1 for large lettering (section 9).
- Pure UI (HTML/CSS) is unaffected by this; this is for text inside the 3D scene.

### What a new object must do [rule]
| Object | Set |
|---|---|
| Opaque furniture | `castShadow`/`receiveShadow` as needed. Nothing else. |
| Water body or stream | `layers.enable(WATER_LAYER)`, `userData.maskColor`, and for vessels `userData.vessel` |
| Floating thing | `layers.enable(OCCLUDER_LAYER)` on every mesh |
| Any lettering | `layers.enable(CLEAN_LAYER)` |
| Glow, flames, embers, fake decals | Add to the `hideInNormals` list (`noOutline` in a space) so they get no outline, and use alpha or additive blending |
| Transparent glass-like | Custom shadow via `castGlassShadows`; `depthWrite: false` |

### Do not
- Do not hatch light surfaces, and do not add hatching in the shader per object. Only tone drives it.
- Do not draw outlines in colour or thicker than the near limit. Never use black; ink is `#1c2230`.
- Do not post-process on the page (no CSS filters or blend modes over the canvas).
- Do not change the defaults of `contrast`, `aoStrength`, or `wash` in code without an owner decision: the defaults are the art direction. Players adjust them in Settings, Display (section 7) within clamped ranges.

---

## 6. Materials and textures

### Procedural first [rule]
Every surface is generated in code: canvas textures (`textures.js`), `LatheGeometry`, shaders (`fire.js`, water), simple boxes. No image files ship today (README: static site, no build). Reasons: nothing to download, nothing to license, and every texture follows the palette automatically.
- Generate textures with the shared seeded random (`rnd` in `textures.js`) so a rebuild looks identical.
- Keep canvas textures at 512 px for broad surfaces that tile, 1024 px only for hero pieces; set anisotropy 8 and sRGB.
- Muted and low-contrast: Hatch amplifies contrast. High-frequency detail (small checkers, fine noise) turns into hatching noise. Calm plaster, soft grain and few big marks read well; busy patterns do not.
- Roughness .5-.95 for most things. Only brass, iron and glass go below .5.

### Scale [current]
1 unit = 10 cm. A glass is about 2.3-2.45 units tall; a shelf slot 2.2 wide; shelf gap 3.5; wainscot 7.5; door 7 wide. Texture repeats are chosen in world units, so grain looks the right size:
- Plaster tile = 12 units; wainscot tile = 6 units wide; floor tile = 10 x 5 units; stone tile = 12.5 units; marble is one tile on the pedestal.
- New tiling textures choose their `repeat` in world units the same way, so grain stays the right size on any wall length.

### When an outside asset is acceptable [rule]
Only when it cannot be done procedurally *and* it passes all of these:
1. **It is the art that makes the thing recognisable**, such as a drawn flame, a mascot or an icon set, not a surface that code can generate.
2. **Licence:** created for the project or CC0/MIT; recorded in `docs/` or a `LICENSE-assets` note with source and author. No unlicensed or scraped art.
3. **Style:** looks hand-inked: ink line in `#1c2230`, flat fills from section 3, no gradients, no photographic detail, no pure black or pure white.
4. **Weight:** one sheet or atlas of at most 512 x 512 per effect, PNG with alpha, under 150 KB; the whole site's image payload stays under 1 MB.
5. **Loading:** the scene works (with a procedural stand-in) if the image fails to load.

**Worked example: hand-drawn flame sprites** (approved for the torches) [rule]:
- 4-8 frames in one atlas, played at 8-12 fps with the existing flicker driving scale and brightness (`fire.js` sines), so it feels hand-animated but still tied to the light.
- Colours from the fire row in section 3; ink outline baked in (the flame is excluded from the outline pass).
- Keep it bright: Hatch only strikes tones below luma .53, so a flame at luma above .6 is never hatched. Alpha-blended, not additive (additive washes out to white).
- Keep the billboard behaviour (turns toward the camera around the vertical axis), the glow halo, embers, and the real `PointLight`. The sprite replaces only the flame body shader.
- Both looks: in Realistic it should still look like fire, not a sticker. Check both.

---

## 7. UI (HTML over the canvas)

### Paper card [current: `.card`]
- Fill `--paper` at 88% opacity, `backdrop-filter: blur(3px)`.
- Border **1.5 px solid ink**, radius **3 px**, hard offset shadow **`3px 3px 0 ink`** (no blur, no spread). This "printed on paper" shadow is the signature of the UI. Do not use soft drop shadows, glass blur panels, gradients or rounded pills.
- Padding 14 px 16 px. Gaps 6-10 px. Dividers: 1.5 px solid ink under section titles, 1 px dashed `--line` between rows.
- Hatched fills (`repeating-linear-gradient(-45deg, ...)`) are the UI's echo of the shader: used in the goal bar track and week chart bars. Use them for "progress area", sparingly.

### Type
| Role | Font | Size / style |
|---|---|---|
| Body, names, chips | serif (`Iowan Old Style`, Palatino, Georgia) | 13-14 px |
| Titles | serif 600 | 18-20 px |
| Numbers, labels, buttons, kbd, readouts | mono (`ui-monospace`, Cascadia, Consolas) | 11-13 px |
| Section labels | mono 600, uppercase, tracking .16-.22em | 11 px |
| Hero number | mono 700 | 46 px (34 px on phone) |
| Secondary notes | serif italic or mono, `--ink-soft` | 12-13 px |

Rules: serif for words, mono for numbers and controls; uppercase only for 11 px labels; **no text under 11 px** [proposed; today a few 10 px notes exist]; numbers always `ml` with thousands separators (`toLocaleString`).

### Buttons and chips [current]
- Button: paper fill, 1.5 px ink border, radius 2-3 px, `3px 3px 0 ink` shadow. Hover: shift `-1px -1px` and grow shadow to 4 px. Active: shift `+2px +2px`, shadow 1 px (it "presses"). `.08 s`.
- Selected state: ink fill with paper text (segmented control, chips). Swatches get a 2 px `--water` outline.
- Disabled: 40% opacity, no hover.
- Destructive: text turns `#b3402b` on hover only. No red buttons.
- Touch targets [proposed]: at least 40 x 40 px on phone widths (chips are about 28 px high today).

### In-scene signs and plaques [current, rule]
Metal, wood and stone signs are *geometry with a canvas texture* and `CLEAN_LAYER`, never HTML. Style: aged brass or blackened iron, rivets, bevelled edge, engraved dark lettering with a pale lip below (`plaques.js`), serif caps, mono for numbers. Rank medallion on the left, name top, amount + % below, progress groove inlaid with the player's water colour (gold at goal). Plate edges get `castShadow`. New signs reuse this recipe (`engrave()` helper idea) and the wear pattern (patina, pits, scratches seeded per plate so redraws don't flicker).

### HUD placement [current]
| Space | Placement |
|---|---|
| Bar | Today card top-left (270 px). Settings top-right (collapsed `<details>`). Drink buttons bottom-centre. Focus caption top-centre when a glass is selected. Sync pill bottom-left. Side nav tabs at mid-height at the screen edges. |
| Workshop | One panel on the right (330 px, top 70, right 70, scrolls at `100vh - 170`). The camera shifts so the glass is centred in the free area on the left. |
| Dungeon | Dark caption card bottom-centre above the drink buttons. |
Keep HUD within about 40% of the width on desktop so the scene stays the subject. A new space's HUD gets class `<id>-only` and follows the same card; it must not cover the thing the space is about.

### Settings menu [rule; owner decisions]
Today one flat Settings card mixes art sliders with gameplay options. Reorganise it into collapsible sections in the same card style:
- **Display** (the basic adjustments a game offers): **brightness** (the `exposure` uniform), **ink contrast**, **hatch density** (scales the line spacing), **outline weight**, plus colour wash and ambient occlusion. A **shader look** picker lists Hatch and any looks the player has bought. Each slider has a clamped range, so no setting can break legibility, and a "Reset to default" button. Realistic is not offered here. Hatch density and outline weight are new uniforms in `stylize.js` (an engine change for Rendering & water; today the spacings and widths are constants).
- **Accessibility and performance:** Reduced motion (starts from the system setting), Low-power mode (device pixel ratio 1, no AO, fewer bubbles), possibly text size. Both live here together.
- **Game:** shelf order, camera follow, goal, teammate simulation (dev only).
All values persist under `wellspring.` keys.

### Responsive (breakpoint 760 px) [current]
- Today card collapses to total + goal bar (log hidden), full width at the top. Settings becomes a bar above the drink buttons with only the mode switch. Drink buttons stretch to full width. Workshop panel docks at the bottom (max 42vh). Side nav tabs sit above Settings. The bar camera fits to the free area (`ctx.fit`).
- **Check at 375 x 812 and 760 x 900** and a short landscape phone (about 700 x 360) [rule]. Nothing may overlap the glass being discussed, and every control must remain reachable.

---

## 8. Motion

Motion is slow and physical: things have weight and settle. No bouncing UI, no spinning, no flashing. Easing is mostly one of two types:
- **Eased move (cubic in-out):** `ease(t)` in `bar.js` and `dungeon.js`. Use for anything with a fixed start and end (shelf swaps, fills, doors).
- **Exponential follow:** `x += (target - x) * (1 - exp(-dt * k))`. Use for anything that chases a changing target (camera, ml readout, gold).

| Thing | Value [current] |
|---|---|
| Camera turn between spaces | exponential, k = 2.6 /s (about 0.9 s to 90%), turns by yaw/pitch, not a straight line (`director.js`) |
| Space lights | stay on 2.6 s after leaving a space, then switch off |
| HUD fade between spaces | .45 s opacity |
| Glass fill, lift out | .7 s up (first 40%) then forward; hold .35 s; return .7 s; forward travel 2.1, lift .45 units; runs 1.6x faster when 3+ fills are queued |
| Stream | duration `clamp(0.7 + ml/500 * 1.4, .9, 2.2)` s, falls under gravity 30 |
| Water level / ml readout | follows at 10 /s while pouring, 2.2 /s otherwise |
| Rank swap | 1.1 s eased, steps forward 1.6 and up .3 to pass others; only when no fill is running; checked every .6 s |
| Gold at goal | exponential, k = 1.2 /s: a slow bloom (about 2 s) plus a soft glow pulse |
| Door | exponential k = 1.6 /s, eased, swing 1.15 rad |
| Buttons | .08 s press; bar fill .2 s |
| Wheel / scroll step | 450 ms debounce |

**Rules for new motion** [rule]: durations 0.4-1.2 s for state changes, up to 2 s for ambient blooms; never faster than .2 s except button presses; at most one thing should be the focus of motion at a time (a fill beats a rank change; defer ranking until fills finish, as the bar does); player action gets an immediate response within 100 ms (a lift, a ripple), even when the result takes longer.

### Idle life [current]
Nothing sits perfectly still: water has random tiny ripples (about 1.4 /s per glass) and a faint slosh; bubbles rise (0.8 /s per glass, pool of 600); caustics shimmer; floaters drift; torch flames flicker on layered sines (embers: 22, rising 0.8-2 s); the hatch water strokes wave. Glasses with calm water sleep after 4 s to save work. New spaces get an equivalent idle loop (something gently moving) but never anything that animates the whole screen.

### Reduced motion [proposed: not implemented today]
Respect `prefers-reduced-motion: reduce` as the starting value and expose a **Reduced motion** toggle in Settings, Accessibility and performance (owner decision) that overrides it:
- Camera turns become a 0.2 s fade or jump; rank swaps and fills teleport and ripple once; door snaps open.
- Idle ripples, bubbles and torch flicker drop to 25% rate or a static frame; hatch water strokes stop waving; no gold glitter.
- CSS transitions to 0.
- The content (levels, amounts, rank) must still change visibly.

---

## 9. Accessibility and performance budgets

### Contrast (WCAG 2.1; computed from the values in section 3)
| Pair | Ratio | Verdict |
|---|---|---|
| Ink `#1c2230` on paper `#f1ead9` | 13.3:1 | Pass (all body text) |
| Ink soft `#5b6170` on paper | 5.2:1 | Pass |
| Ink soft on Realistic paper `#f4f1ea` | 5.5:1 | Pass |
| Danger `#b3402b` on paper | 4.8:1 | Pass |
| `--water` `#2f7fa3` on paper (amounts, 12-13 px bold mono) | 3.7:1 | **Fails 4.5:1** for small text. Passes only for large text or graphics. |
| Dungeon title `#d8b25e` on card dark | 9.4:1 | Pass |
| Dungeon body `#f1e6cf` on card dark | 15.3:1 | Pass |
| Bar sign gold on green | 7.4:1 | Pass |
| Dungeon sign `#2b2622` on stone `#b3aa9a` | 6.5:1 | Pass |
| Plaque lettering `rgba(40,24,6,.9)` on brass | 5.9:1 top, 3.9:1 middle, about 3.3:1 where the amount line sits, 2.3:1 on the dark bottom edge | **Weak** on the amount line (bold 32 px canvas text, so it clears the 3:1 large-text bar only narrowly) |
| "You" plaque `#e3b45a` on iron | 5.9:1 mid, 3.9:1 top | Pass / marginal |
| Gold `#e8b64a` on paper | 1.6:1 | **Never use gold for text on paper** |

Fixes (owner approved) [rule]: add a text-only token `--water-text` darker than `--water` (`#1f6585` gives 5.4:1 on paper and 5.7:1 on the Realistic paper) and use it for amounts.

**Plaque lettering needs a rework, not a tweak** (owner: "barely legible on the screen"). The cause is size more than colour: at the whole-bar view with 15 players and a 1024 px window a plaque is only about 80 px wide, so name capitals are about 8 px tall and the amount line about 5 px. Rules for the Bar workstream [rule; the exact layout is theirs]:
- Everything readable at the whole-bar camera is at least 9 px tall on screen at 1024 x 768 with 15 players (at least 12 px for the name if possible).
- Far view shows the rank numeral and the name, larger and bold, on a flat plate area. Put the amount and % on the focus caption and tooltip (they already show them), or drop them from the plate unless they meet the same size.
- Lettering contrast at least 7:1 against the plate behind it, measured at the darkest point under the text; keep patina and scratches away from the text zone. Light engraved lettering on the dark iron plate style tests better than dark on brass (5.9:1 vs 3.3:1 on the amount line today), so evaluate making all plates dark with warm light lettering.
- Check legibility in both Hatch and Realistic and at 760 px width, where plates shrink further.

Other rules [rule]:
- Information is never carried by colour alone: ranks have numbers, goal reached has the medal and "Goal reached" text as well as gold, water colours have names.
- Both looks: lettering is on the clean layer, so it holds in both. Check a new colour pair at 4.5:1 (text) or 3:1 (large text, UI borders) against the *worst* tone it sits on, not the average.
- Keyboard: every HTML control must have a visible `:focus-visible` style [proposed: none exists today; use a 2 px `--water` outline with 2 px offset, as the swatches do]. The scene already supports keys `1 2 3 A D H F Esc ← →`. Keep any new feature reachable by keyboard, and give HUD buttons `aria-label`s when they show only an icon.
- Provide text alternatives for what only the 3D scene shows (ranks, amounts exist as plaque text and in the Today card; new scene-only data needs an HTML mirror, ideally `aria-live="polite"`) [proposed].
- Flashing: nothing flashes above 3 Hz; the gold glitter is slow and small.

### Performance
**Target: about 60 fps on a mid laptop GPU with 15 players, DPR capped at 1.75** (`stage.js`). The frame renders the scene several times (normals + depth, water mask in 3 layers, colour with 4x MSAA, then the full-screen post pass), so draw calls and lights multiply.

Measured on the pane (1024 x 768, DPR 1, RTX 2070 Super, `?players=15`; per full frame including all passes) [measured]:

| Space | Draw calls | Triangles |
|---|---|---|
| Bar (3 shelves) | 1,527 | 2.79 M |
| Dungeon | 403 | 0.76 M |
| Workshop | 131 | 0.42 M |

The frame rate could not be read reliably there (2.3 fps was reported on a discrete GPU, which points to the embedded pane throttling animation, not to the scene), so verify fps in a real browser tab with a stats overlay or `performance.now()` sampling before trusting a budget.

Budgets [proposed]:
- **Lights:** at most 6 on per space; one shadow caster; no more `RectAreaLight`s than shelves (they are the costliest).
- **Draw calls per frame** (all passes): bar at most 2,000 with 15 players; any other space at most 600. A new object that is repeated more than about 20 times is instanced or merged.
- **Triangles per frame:** at most 3 M for the bar and 1 M elsewhere. A glass lathe has 96 radial segments; do not raise that, and use fewer on distant props.
- **Textures:** at most 40 live textures; canvas textures are created once and reused.
- **Transparent layers:** each extra full-screen transparent pass is expensive; particles use instancing (`Drops`, `Bubbles`) and cap counts (240 drops, 600 bubbles).
- **Per-frame allocations:** avoid `new Vector3` in hot loops where it is easy to; sleeping vessels already skip simulation.
- **Load:** first render under 2 s on broadband; no blocking image loads.
- Quality escape hatch (owner approved): a **Low-power mode** in Settings, Accessibility and performance (with Reduced motion) that drops DPR to 1, skips AO, and halves ambient bubbles; offer it automatically if frames stay under 30 fps for several seconds.

---

## 10. Checklist: before handing back visual work

Run the site (`python tools/serve.py 8180`, `?debug`) and tick each:

1. [ ] **Hatch first:** it reads as ink over colour; shadows hatch, lit areas do not; no grey pencil look.
2. [ ] **Press `H`:** Realistic is fine too. Use "Compare" (split) to see both at once.
3. [ ] **Lettering:** every sign, plate and label in 3D has `CLEAN_LAYER`; readable at the default camera in both looks.
4. [ ] **Water:** floating things use `OCCLUDER_LAYER`; new water uses `WATER_LAYER` and a `maskColor`; gold at goal still reads on your surface.
5. [ ] **Palette:** colours come from section 3 (or a new row was added); gold only for achievement; no pure black or white.
6. [ ] **Lights:** the space's lights are in its `lights` array; at most 6 on; one shadow caster; no white spot on a wall; glass casts partial shadows only.
7. [ ] **Scale:** objects are sized in 10 cm units and sit on real surfaces with a contact shadow.
8. [ ] **Procedural:** no new image files, unless section 6 is met (licence, size, fallback).
9. [ ] **UI:** card recipe, 1.5 px ink border, hard shadow, serif for words and mono for numbers; nothing under 11 px; focus style visible.
10. [ ] **Phone:** checked at 375 x 812 and a narrow desktop window; nothing overlaps the glass; controls reachable.
11. [ ] **Motion:** uses the shared easing and durations; reduced-motion path exists or is queued in the PR.
12. [ ] **Performance:** 15 players (`?players=15`), all three spaces, no obvious slowdown; draw calls and lights within section 9 (read `renderer.info` through `?debug`).
13. [ ] **Console clean**, localStorage keys prefixed `wellspring.`, nothing imported across spaces.
14. [ ] **Screenshots in the PR:** Hatch + Realistic, desktop + phone, and the PR names any file owned by another workstream that was touched.

---

## 11. Decisions and open questions

### Decided by the owner [rule]
| # | Topic | Decision |
|---|---|---|
| 1 | Outside art, hand-drawn flame sprites | **Yes**, under the section 6 limits (<= 512 px atlas, CC0 or own art, procedural fallback, real light kept). |
| 2 | Realistic | **Not a player option.** Hatch is the production style; Realistic stays as a dev reference. Extra shader looks may come later as purchasable options (section 2). |
| 3 | Visual sliders | **Yes**, in a Settings, Display section: contrast, wash, AO and other visual options (section 7). |
| 4 | Dungeon caption card | **Stays dark**, colours moved into CSS variables (section 3). |
| 5 | Reduced motion | **Yes**, a Settings toggle that starts from the system setting (section 8). |
| 6 | Contrast fixes | **Yes**: `--water-text`, and the plaque lettering is **reworked for legibility** (section 9). |
| 7 | Fonts | **System fonts** only. |
| 8 | Low-power mode | **Yes**, in the same Settings section as Reduced motion. |
| 9 | Water colours | **A fixed palette of pre-selected swatches, no colour wheel**, none in the gold hues (section 3). |
| 10 | Sound | **Out of scope.** |
| 11 | Plaque gold bar | **Match the water gold** `#e8a33a`. |
| 12 | Display settings | **Brightness, ink contrast, hatch density, outline weight**, plus wash and AO (section 7). |
| 13 | Purchasable looks | **Sold in the customisation zone's shop for in-game currency**; cosmetic only (section 2). |

No open questions remain. New ones go here with a recommended default.

---

### Suggested follow-ups (not done here; design-only task)
- Implement the accessibility gaps in section 9 (focus-visible, reduced motion, `--water-text`) and the Settings reorganisation (section 7) as a PR owned by Rendering & water.
- Rework plaque lettering (Bar workstream, section 9).
