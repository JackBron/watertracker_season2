# Customisation and collectibles (design)

Status: design only, no code changed. Written against `main` at `e055f1f` (includes `docs/style.md`).
Siblings being written in parallel: `docs/backend.md`, `docs/leveling.md`, `docs/dungeon.md`. Where this doc needs something from them it says so in section 9 (contracts) and section 8 (data requirements).

**In one paragraph.** Your glass is your identity on the shared shelf. Today you choose a style, a water colour and up to 3 trinkets, all free. This design turns that into a **slot-based loadout** (style, water, trinkets, charm, ring, coaster, plaque style, later pour effect, garnish, etching) over a **catalogue of owned items**. Trinkets are the headline collectible: 30 of them in four rarity tiers and themed sets, each with a small unique behaviour on the water. Everything is cosmetic. Items come from play (levels, dungeon, streaks, team and seasonal goals) and from **one shop that spends one in-game currency**; there is no real money. Every cosmetic obeys a per-slot size envelope so the bar still reads at a glance (fill level, gold at goal).

Inherited owner decisions (`docs/style.md`, section 11): Hatch is the production look; water colours are a fixed palette with none in the gold hue; shader looks and extra water swatches are sold in the customisation shop for in-game currency; cosmetic only. This doc adds plaque styles, charms, rings and coasters to the same shop.

---

## 1. Principles

1. **Cosmetic only.** Nothing owned changes rank, goal, ml or the dungeon's difficulty. Equipped items never touch the numbers.
2. **The bar is for ranking.** Customisation is expressed in the margins (inside the glass, beside it, on the plaque's trim). The fill line and the gold-at-goal bloom always win any conflict (section 7).
3. **Reward showing up, not volume.** Everything is earned from goal days, levels, runs and team goals, never from raw ml and never from rank. A player with a 1,500 ml goal progresses exactly as fast as one with 3,500 ml.
4. **Nothing is lost.** No expiry, no streak loss that removes items, no duplicates, no timed-only items that never return.
5. **Interactable.** Every trinket and hanging cosmetic can be poked, dragged and flung like today's trinkets. Behaviours add to the physics; they never replace poke/drag/fling.
6. **Designed for more.** New kinds of cosmetic arrive as new *slots* and new catalogue rows, not new code paths (section 2.2).

---

## 2. What can be customised

### 2.1 Slots

| Slot | What it is | Status | Where it is seen | Hook in code | Worth doing? |
|---|---|---|---|---|---|
| `style` | Glass shape (pint, tumbler, mason, goblet; later beaker, stein) | exists, free | bar, workshop | `VESSEL_TYPES` | **Yes**: gate behind unlocks (2 free), add 2 more in phase 3 |
| `water` | Water swatch (8 now) | exists, free | bar, plaque groove | `WATER_COLORS` | **Yes**: all 8 stay free; extra swatches sold (style.md) |
| `trinkets` | Up to 3 floating collectibles | exists, free | bar, workshop | `TRINKETS`, `Floater` | **Yes, the hero** (section 3) |
| `charm` | Small object hanging from the rim on the glass's right side | new | bar, workshop | rim anchor | **Yes**, phase 2 |
| `ring` | Ring around the stem (goblet) or foot (other styles) | new | bar, workshop | ring anchor | **Yes**, phase 2 |
| `base` | Coaster under the glass | new | bar (small), close-ups | foot anchor | **Yes**, phase 2 (close-up cosmetic, see 7.4) |
| `plaque` | Plaque style on the shelf edge | exists as one brass look | bar | `plaques.js` | **Yes**, phase 2, shop item (section 4.4) |
| `pour` | How your drink falls into the glass (stream tint, fizz, ribbon) | new | bar (everyone watches pours) | `Stream` | Yes, phase 2/3 |
| `rim` | Garnish on the rim (lemon wedge, mint, paper umbrella) | new | bar | rim anchor | Later (phase 3): shares the rim with charms |
| `etch` | One small etched emblem on the glass | new | bar, workshop | glass material | Maybe, phase 3: highest readability risk |
| `furnish` | Pedestal pad, niche trim, spotlight tint (private to your workshop) | new | only you | workshop.js | Low priority; zero readability risk, safe filler |
| team decor | Shared pieces on the bar's cornice/counter from team milestones | new | everyone | bar.js | Phase 3, owned by the Bar workstream |

Recommended order: **trinkets and ownership** (MVP) → **shop, style/water gating, plaque styles** → **charms, rings, coasters** → pour effects → rim garnish → team decor and cabinet → etching (only if the others land well).

Looks (the shader look, bought per style.md) are an entitlement in the same inventory (`look.*`) but are a viewer preference chosen in Settings, not part of the glass loadout, since other players never see your look.

### 2.2 Loadout shape (future-proof)

The stored glass becomes a versioned map; unknown slots and unknown item ids are ignored, so an older client never crashes on a newer loadout.

```js
// today: { style, water, trinkets: [id, id, id] }
{
  v: 2,
  style: 'goblet', water: 'lagoon',
  trinkets: ['paper_crane', 'cork'],      // 0..3, no repeats
  slots: { charm: 'brass_bell', ring: 'rope', base: 'cork_coaster', plaque: 'verdigris', pour: null, rim: null, etch: null }
}
```

Item ids are namespaced by slot in the catalogue and inventory (`trinket.duck`, `charm.brass_bell`, `plaque.verdigris`). Migration: today's `wellspring.glass` becomes `v:2` with empty `slots`, and everything currently equipped is auto-owned.

### 2.3 Catalogue file

A plain-data module (proposed `js/collection/catalog.js`, no three.js imports) lists every item: `{ id, slot, label, tier, set, fits?, source hints, price? }`. The model builders and physics stay in `trinkets.js` / the attachment modules. Why separate: the roster, the shop UI, the backend and tests can know every id and its tier without loading models, and `main.js`'s `loadGlass()` can validate against one list instead of `TRINKETS`.

### 2.4 Anchors: how attachments fit every glass style

Each `VESSEL_TYPES` entry gets an `anchors` block (derived from the profile where possible):

| Anchor | Position | Used by |
|---|---|---|
| `rim` | rim at the glass's right-hand silhouette (+x, 80-100 degrees from the camera axis), radius `rimR` | charm, rim garnish |
| `ring` | a band in a **dry zone**: goblet = stem (y 0.2-0.8, around the knop); pint, tumbler, mason = foot band (y 0.02 to just under `base`) | ring |
| `foot` | foot radius and floor, centred on the glass | base (coaster) |

**Rule:** the ring anchor is always below the water's floor (`y < base`) or on a stem, so a ring can never cross the water line. Pint base is 0.17, tumbler 0.34, mason 0.16, so each has room for a band 0.1-0.12 tall at the foot. A new glass style is not accepted without an `anchors` block (and a see-through body: an opaque mug would hide the fill).

Attachment modules share one shape, parallel to `Floater`:

```js
{ id, build(vessel) -> Object3D, update?(dt, time, vessel), onPoke?(), onGoal?(reached), dispose?() }
```

`glass.js` gets `syncAttachments(vessel, slots)` next to `syncTrinkets`. Charms are pendulums driven by the vessel's own acceleration (already measured in `Vessel.update`), so they swing when a glass slides to a new rank or lifts for a pour.

---

## 3. Trinkets as collectibles

### 3.1 Rarity

| Tier | Share of catalogue | What defines it | How it shows |
|---|---|---|---|
| Common | 10 | Simple behaviour, cheap to make, always findable | grey pip |
| Uncommon | 8 | One clear trick on poke or on the pour | green pip |
| Rare | 7 | A behaviour tied to your progress, the stream, or other items | blue pip |
| Legendary | 5 | A signature behaviour and an idle flourish; set capstones | violet pip |

Rarity never means "better". The hook is how surprising the behaviour is. Pips appear in UI (cards, tooltips, caption), **not** in the scene: no glow or halo marks a rare in the world, because the only glowing thing on the bar must be gold-at-goal. Legendaries get an idle flourish (a ripple ring or a beam sweep every ~10 s) visible in both looks.

Gold: a few items are gold-coloured (coin, golden duck). Gold means "earned reward" (style.md), so this is allowed, but those items are small, solid (no glow, no glitter) and never emit light.

### 3.2 Sets and themes

A set is a theme of 4-6 items that may span slots later (a Harbour set also gets a rope ring, an anchor charm, a driftwood plaque). Each set has a card in the collection. Completing a set gives: its cabinet card, a small currency bonus, and, for sets that have a Legendary, **the capstone Legendary** (capstones never drop; they are granted when the rest of the set is owned). Owning two or more items of a set in one glass triggers a visible interaction (listed under Behaviour), so sets are fun to equip together.

| Set | Theme | Items (trinkets, phase 1-3) | Capstone |
|---|---|---|---|
| Bath | Toy-box bathtime | duck, shark fin, toy submarine, golden duck | golden duck |
| Origami | Folded paper | paper boat, crane, frog, lotus | none (lotus is the top) |
| Harbour | Docks and tides | bobber, cork, message in a bottle, lighthouse | lighthouse |
| Delver | Dungeon loot | d20, gold coin, skeleton key, ruby, potion vial, mimic | mimic |
| Spa | Infused water | lemon slice, cucumber slice, ice cube, mint sprig | none |
| Pond | Garden pond | lily pad, frog, dragonfly, koi | koi |
| Seasonal | Annual windows (Winter, Spring, Summer; Autumn slot open) | snowflake, blossom petals, flamingo float | none |
| Standalone | | will-o'-wisp (deep dungeon only) | |

### 3.3 Behaviour system

Today a `Floater` is parameters (`k`, `c`, `tilt`, `steer`, `drift`) plus poke and drag. Behaviours are small hooks on the definition, so a trinket is data plus at most ~30 lines:

| Hook | Fires | Example |
|---|---|---|
| `rest` | `'float'` (default), `'sink'` (rests on the glass floor), `'hover'` (above the surface) | coin sinks, wisp hovers |
| `onPoke(f)` | click without drag | frog hops, d20 rolls |
| `onLand(f, speed)` | lands from a fling | splash variants |
| `onPour(f, stream)` | water is falling nearby | boat spins, koi scatters |
| `onGoal(f, reached)` | glass crosses 100% of goal | duck bobs, lighthouse sweep doubles |
| `onNeighbour(f, other)` | another floater touches or is near | spa items cluster |
| `tick(f, dt, time)` | every frame | shark circles, lotus opens |

A glass also exposes `fill` (0-1) alongside `goldTarget`, set by whoever owns the glass (bar or workshop), so progress-driven items (lotus, ice cube) need no store access.

Limits so behaviours cannot hurt the bar: an item never leaves the glass's footprint plus 0.4 above the rim; no item adds a light; effect particles reuse the shared `Drops` (240) and `Bubbles` (600) pools.

### 3.4 Catalogue (30)

Tier: C common, U uncommon, R rare, L legendary. "Exists" = already in `trinkets.js`.

| # | Trinket | Tier | Set | Behaviour (the hook) |
|---|---|---|---|---|
| 1 | Rubber duck (exists) | C | Bath | Turns to face where it drifts; does two happy hops when your glass reaches goal |
| 2 | Shark fin | U | Bath | Patrols the glass wall in slow circles leaving a V wake; poke makes it dart across and back |
| 3 | Toy submarine | R | Bath | Poke dives it under for about 3 s (periscope and bubble trail stay visible), then it surfaces with a splash |
| 4 | Golden duck | L | Bath | Duck physics; the other trinkets drift gently toward it like ducklings; leaves a slow shimmering wake |
| 5 | Paper boat (exists) | C | Origami | Steers hard into its heading, so a fling becomes a sail; the falling stream spins it like a leaf |
| 6 | Paper crane | U | Origami | Poke: flaps and glides in a low arc (never above rim + 0.4), landing with a ring ripple |
| 7 | Paper frog | U | Origami | Poke: springs a long hop across the surface and bounces off the wall |
| 8 | Paper lotus | R | Origami | Petals open with your fill: a bud at 0%, fully open at goal |
| 9 | Fishing bobber (exists) | C | Harbour | Stands upright and bobs deep; dips for a second whenever you log a drink ("fish on") |
| 10 | Cork | C | Harbour | Rides high and spins slowly; poke pops it half out of the water to land spinning |
| 11 | Message in a bottle | R | Harbour | Lies on its side and rolls downhill on ripples; the tooltip shows a one-line note that changes at streak milestones |
| 12 | Mini lighthouse buoy | L | Harbour | Tilts with the waves; its lamp sweeps a slow beam (an additive cone, no real light) across the glass, doubling in speed at goal |
| 13 | Lucky d20 (exists) | C | Delver | Heavy and low; poke rolls it, and a natural 20 (1 in 20) throws a bright ring ripple |
| 14 | Gold coin | C | Delver | **Sinker**: drops to the glass floor and lies there glinting; poke flips it to a random face |
| 15 | Skeleton key | U | Delver | Sinker that hangs nose-down just off the floor and sways with each ripple |
| 16 | Ruby | R | Delver | Sinker; flashes a facet glint whenever a ripple passes over it |
| 17 | Potion vial | R | Delver | Floats upright with a glow tinted to your own water colour; fizzes with bubbles when poked |
| 18 | Mimic chest | L | Delver | Floats lid-ajar; poke snaps it shut with a splash and shoves any trinket within reach |
| 19 | Will-o'-wisp | L | Standalone | Hovers 0.2 above the surface and never touches it (ripples form beneath); drifts away from the cursor; cool blue-white, not orange |
| 20 | Lemon slice | C | Spa | Floats flat; poke flips it over with a small spray |
| 21 | Cucumber slice | C | Spa | Floats flat; spa items that touch cluster gently ("infusion") |
| 22 | Ice cube | C | Spa | Sits mostly under; shrinks from 100% to 75% as your day's fill rises, resets next day (not a loss); clinks ripples against others |
| 23 | Mint sprig | U | Spa | Drifts with the current and sheds a slow trickle of tiny bubbles |
| 24 | Lily pad | C | Pond | Perfectly flat, rides ripples without bobbing, drifts to the wall and moors there; poke spins it |
| 25 | Pond frog | U | Pond | Poke: crouches then jumps (bigger than the paper frog); sits on a lily pad if one shares the glass |
| 26 | Dragonfly | R | Pond | Hovers over the surface, dips to touch it and leave a ring every few seconds; poke sends it zigzagging along the wall |
| 27 | Koi | L | Pond | Swims laps under the surface, scatters when the pour lands, sometimes rises to nibble the surface; rests on the floor below ~15% fill |
| 28 | Snowflake | U | Seasonal (Winter) | Spins flat on the surface; poke shatters it into six flakes that re-gather |
| 29 | Blossom petals | U | Seasonal (Spring) | Three petals float as a loose group; poke scatters them, they drift back together |
| 30 | Flamingo float | R | Seasonal (Summer) | Tips over when poked, then slowly rights itself |

Starters everyone owns: duck. Common trinkets are also in the shop (section 5.3).

### 3.5 How they look in Realistic and Hatch

A look changes drawing, never hue or layout (style.md), so each trinket is authored once. Rules for every model:

- **Silhouette first.** At the whole-bar view with 15 players (about 43 px per world unit at 1024 px wide) a 0.3-unit trinket is about 13 px. Identity must come from silhouette plus one dominant palette colour. Features thinner than 0.03 units are close-up detail only.
- **Floating things enable `OCCLUDER_LAYER`** on every mesh (existing behaviour in `Floater.setKind`), so they cut the water wash in Hatch where they break the surface. Sinkers and anything under the surface do not need it; they are seen through the water, which Hatch paints as wash plus ink strokes.
- **Realistic:** `MeshPhysicalMaterial` with clearcoat for glossy plastic, rough for paper and cork, `flatShading` for gems and dice. **Hatch:** colour comes from the same render, outlines come from normals and depth, hatching appears in the darkest tones only. So give models two-tone value contrast and chunky forms; avoid mid-grey transparent shapes (they turn to mush in the mask).
- **Translucent items** (ice cube, ruby, potion, koi): draw with solid colour plus a bright edge, not true transmission, so both looks read them. Hatch shows a ruby as a faceted outline with two hatch lines; Realistic adds clearcoat glints.
- **No lettering on trinkets.** (If ever: `CLEAN_LAYER`, per style.md.)
- **Budget per trinket:** at most 4 draw calls (merge geometry by material), at most 2,000 triangles, shared geometry and materials cached per kind (today every `Floater` rebuilds its geometry), no lights, `castShadow` only when the glass is in focus. Estimated worst case today: 15 players x 3 x about 8 meshes, drawn in about 4 passes (normals, mask cut, colour, shadow), is roughly 1,400 draw calls of the 1,527 style.md measured at the bar. The budget roughly halves that.

---

## 4. Other cosmetics

### 4.1 Charms (rim hangers)

A charm hangs from the rim on the **right-hand side** of the glass (always +x, never the left, so a neighbour's charm never collides with yours). It is a small pendulum on a short thread or chain, driven by glass acceleration, so it visibly swings when glasses reshuffle by rank or lift for a pour. Poke it and it swings with a small clink-ripple on the shelf; fling it and it spins on its tether. Cosmetic only; one charm per glass.

Examples (14 to start; free text is deliberately excluded, see open question 13): brass bell, wooden fish tag, tiny key, anchor, seashell, acorn, feather, paper lantern, star token, dice charm (Delver), rope knot (Harbour), tiny crane (Origami), lemon tag (Spa), snowflake (Seasonal). Tiers C-R; the best (a lantern whose small glow is purely emissive, a bell that rings a ripple) are Rare.

### 4.2 Rings (stem and foot rings)

A ring wraps the glass's ring anchor: the **stem** on a goblet (the wine-charm look), a **foot band** on pint, tumbler and mason (a dry zone, so it can never cross the water; see 2.4). One ring per glass. The ring is scaled to the anchor's radius, so one catalogue entry fits every style. Poke spins it around the stem. Examples (12): plain brass, coloured silicone (6 palette colours, the cheap tier), twisted wire, beaded, rope wrap (Harbour), ivy (Pond), chain, jewelled (Delver), bone, glass bead, copper, enamel.

### 4.3 Coasters (bases)

A coaster is a thin disc under the glass. It **travels with the glass** (it is a child of the glass group): when a glass slides to a new rank or lifts for a pour, its coaster comes too. That avoids a coaster orphaned in a slot another player now fills. Constraints come from the shelf geometry: shelf front is at z = 0.6 (0.9 on the bottom shelf), the glass centre is at z = -0.05, and a pint's foot radius is already about 0.65, so a coaster may not overhang the front. Rule: radius at most foot + 0.15, **centred 0.15 behind the glass so its front edge is flush with the foot**, thickness at most 0.04 (the vessel gets a `lift` of that thickness so the glass stands on it, and the contact decals use `groundY + lift`). At the whole-bar view a coaster is a coloured ring a few pixels wide; in the close-up (click a glass) it reads as a coaster. Be honest in the shop: coasters are a close-up cosmetic. Examples (10): cork, slate, woven rush (Harbour), brass saucer, felt in 4 palette colours, blue-and-white tile, lily-pad (Pond), stone slab (Delver), wooden slice, leaf.

### 4.4 Plaque styles (shop, in-game currency)

A plaque style is a skin for the plate under your glass. `drawPlaque()` is already a pure function from `(ctx, data, wear)` to a canvas, so a style is a data record the function reads. This is a **purchasable cosmetic** (owner request) and a good fit for the currency: it is visible all the time, but only in the margin.

A style may change: body metal and gradient, edge colour and bevel, fasteners (rivets, screws, nails, none), the patina/wear recipe, the border ornament, the rank-medallion shape (circle, shield, hex, laurel), the lettering colour pair (engraved, chalk, enamel), the groove inlay style, and optionally the plate's cut silhouette (clipped corners) inside the existing footprint (`PLAQUE_W` x `PLAQUE_H`).

A style may **not** change: the layout positions (rank, name, amount + %, groove), the plate's size, or the information shown (rank number, name, ml and %, the goal groove, the rank-1 star). The goal bar stays the water gold `#e8a33a` in every style (style.md decision 11); no style uses gold as a body colour, because gold means "goal reached" (a style called "gilt" is rejected; brass stays furniture).

Contract for every style (checked when it is added, with a contrast table like style.md section 9): name and amount lettering at least **4.5:1** against the body at the sampled lettering positions; the rank numeral at least 4.5:1; the groove inlay distinct from the groove's dark recess. It also renders correctly in Hatch via `CLEAN_LAYER` (as today), so lettering is never hatched over.

Starter set of 10 (price bands in 5.3):

| Style | Look | Source |
|---|---|---|
| Aged brass | Today's default | free |
| Blackened iron | Today's "You" plate | shop |
| Copper and verdigris | Green patina on copper | shop |
| Pewter | Cool grey, fine scratches | shop |
| Oak and brass | Wood plank with brass corner caps | shop |
| Slate and chalk | Dark slate, white chalk lettering | shop |
| White enamel | Enamel sign with dark letters, chipped corners | shop |
| Sandstone | Carved stone, deep cut letters | shop |
| Driftwood and rope | Weathered plank, rope edges (Harbour) | shop, Harbour set discount |
| Dungeon iron | Studded dark iron | dungeon reward (Delver) |

The plaque for your own glass today is blackened iron. With selectable styles that signal moves: see open question 4.

A later **plaque pin** slot (phase 3): one tiny emblem in the plate's top-right corner showing a completed set or a season, visible at the bar at no readability cost.

### 4.5 Pour effects, garnish, etching (later)

- **Pour effect** (what your drink looks like falling into the glass): everyone watches pours, so it is the most-seen cosmetic after the glass itself. Variants of `Stream` (tint, extra bubbles, a spiral ribbon, a sparkle that dies on landing). It must end when the stream ends, borrow from the shared drop and bubble pools, and respect Reduced motion (style.md).
- **Rim garnish** (lemon wedge, mint, paper umbrella): shares the right-side rim anchor with charms, so a glass has one or the other unless the garnish sits on the left. Limit: at most 0.25 above the rim, 0.45 wide.
- **Etching:** one small emblem, at most 0.4 units, on the glass's upper third and off the front centre, at most 12% luminance change, and never overlapping a graduation ring (`addGraduations`). Highest risk; only do it if everything else has landed.

---

## 5. Acquisition

### 5.1 Sources

| Source | Gives | Contract owner |
|---|---|---|
| Welcome | Pint, tumbler, all 8 waters, duck, plus a "choose 1 of 3 Commons" | this doc |
| Level rewards | One grant per level (items on odd levels, currency on even, a milestone pick every 5th) | `leveling.md` |
| Dungeon | A loot roll per daily run (biased to Delver), more tiers with depth | `dungeon.md` |
| Streaks | Milestones at 7, 30, 100 days of *best streak ever* (cannot be lost) | `leveling.md` |
| Team milestones | A shared item to every current member | this doc + `backend.md` |
| Seasonal | A seasonal item for N goal days in a season window; reruns every year | this doc |
| Shop | Spend currency: looks, swatches, styles, plaque styles, charms, rings, coasters, pour effects, Common trinkets | this doc |
| Set completion | Capstone Legendary, set card, currency | this doc |

Streak milestones key off the best streak ever so a broken streak removes nothing and re-earns nothing.

### 5.2 Duplicates

**There are none by design.** A "roll" picks only among items you do not own in the requested tier; if the tier is exhausted it rolls up, then down; if everything eligible is owned the grant converts to currency at a fixed value per tier. A "choose" grant fixes its options when granted (so reloading cannot reroll) and offers only unowned items.

Weights for a plain roll: Common 60, Uncommon 28, Rare 12, Legendary 0 (Legendaries come only from named grants: set capstones, deep dungeon, 100-day streak). Pity: at least one Uncommon+ within 5 roll-grants and one Rare+ within 12, counted from the grant log, so bad luck always ends.

### 5.3 Economy

One soft currency (placeholder name **Droplets**; open question 1). It is earned from play and spent in the shop; it is never sold.

- **Earn (proposal for `leveling.md`):** a full goal day 20, a day of at least 50% of goal 8, a dungeon run 10 to 30 by depth, level-ups per the pattern above. All keyed to your own goal, so low-goal players earn the same. At about five goal days a week that is about 100 a week.
- **Prices (sketch; tune once the earn rate is real):** swatch 30, coloured ring or coaster 40, Common trinket 60, charm 80, pour effect 120, plaque style 150, glass style 200, shader look 400. A steady player buys a plaque style about every 1.5 weeks and a shader look about monthly.
- **Not in the shop:** Rare and Legendary trinkets, set capstones, anything seasonal that has ended. These come from play.
- The shop has a fixed stock (no rotating "today only" tiles, so no pressure). Any item can be previewed on the pedestal before buying.

### 5.4 Pacing targets (steady player, about 5 goal days a week)

| When | Owns | Notes |
|---|---|---|
| First visit | 4-5 items | welcome pack, instantly shows the system |
| First week | about 8 items | a choose pick, a roll, a streak-3 roll |
| First month | about 18 items across slots | first set half done |
| Month 3 | about 40 | first capstone Legendary |
| Month 6 | most of the permanent catalogue | seasonals returning on their own cycle |

A Legendary arrives at most about once every 3 weeks. These are targets for `leveling.md` to tune, not promises.

### 5.5 Fairness and "not grindy, not punishing"

- Progress per day is capped by design (one daily dungeon roll, one level grant per level), so nothing rewards binge drinking or extra logging.
- A failed dungeon run still pays a roll capped at Uncommon (no empty-handed days).
- After 7 or more days away, one "welcome back" roll (up to Uncommon).
- Items are never revoked; seasonals return yearly; no countdown on anything permanent.
- Team milestone rewards go to **every current member** so an off day never costs you a shared reward.
- Known loophole: a very low goal makes goal days cheap. Accepted for a team of 10-15 friends (open question 10); the daily caps bound the effect.

---

## 6. Workshop experience

### 6.1 Panel

The 330 px right-hand panel (`#workshopHud`) becomes a tabbed panel. Tabs: **Look** (style, water, the 3 trinket slots, charm, ring, coaster, plaque), **Collection**, **Shop** (phase 2), **Stats**.

- **Look:** same chips and swatches as today, locked ones dimmed with a lock and "how to get it" or a price. Three small trinket slots with the equipped items. A "Pour test" button runs a stream into the pedestal glass without logging a drink (previews pour effects).
- **Collection:** a grid of cards filterable by slot, set, tier and owned/locked. Cards show a thumbnail (rendered once to a small data URL per item), name, tier pip, set. Locked items are shown as silhouettes with their real name and a truthful hint ("Dungeon, Delver set", "Level choice"); nothing is a mystery box. A set card shows "3/4".
- **Stats:** today's stats plus collection count, set progress and the **unlock history** (date, item, source).

### 6.2 Preview versus equip

Today `ctx.setGlass()` writes localStorage and updates the bar immediately. New flow:

1. Clicking any item changes the **pedestal glass only** (a draft). It drops in with the existing equip animation. A "Not on the bar yet" tag shows.
2. The draft is committed (stored, and the bar glass swaps with a small animation) when you press **Put on the bar** or simply leave the workshop (autosave). **Revert** restores the last committed look.
3. Items you do not own can be **tried on** the pedestal (shop items, plaque styles, looks). Preview-only items cannot be committed; the tag says so and offers the price.
4. Up to 3 **saved looks** (phase 3) so you can swap in one click.

### 6.3 The reveal

When a grant lands (level, run, milestone), a toast says "New: Paper crane. Equip it in the Workshop" and the item is badged NEW. The next time you enter the workshop, the new item drops into the pedestal glass as a short reveal (reusing `Floater.setKind`'s drop-in). Choose-grants open the picker in the Collection tab.

### 6.4 Showing off

- Others see your glass on the shelf with everything you committed: style, water, trinkets, charm, ring, coaster, plaque style, pour effect.
- Click a teammate's glass to focus it; the caption gets a line "Collection 14/27" and hovering a trinket shows its name, tier pip and owner (today's tooltip, plus the pip).
- Cosmetic flourishes (idle sweeps, hops) run only for glasses in view and respect Reduced motion; a Settings option "Show other players' flourishes" can quiet them.

### 6.5 Should the workshop grow?

Yes, but inside the workshop, without a fourth space, so the nav (workshop | bar | dungeon) and `Director.order` stay as they are.

- **Cabinet of curiosities (phase 3):** a glass-fronted cabinet on the west wall to the pedestal's left (screen-left is +z from the pedestal, there is free wall to z = 68). Every owned trinket stands on a small plinth as a slowly turning miniature; unowned ones are silhouettes with a set card. A "Collection" camera view (`pose({view:'cabinet'})`, the same way the bar focuses a glass) pans along the wall; clicking a miniature equips it to the pedestal. Its meshes are `visible = false` unless that view is active (like the per-space lights), so it costs the bar nothing. At most one extra light.
- **Trophy shelf (phase 3):** next to the cabinet, shows your set cards, milestones and season trophies. Team trophies stay a Bar-workstream decision (section 9.4).
- **Private furnishings:** pedestal pad colour, niche trim, spotlight tint. Cheap shop items visible only to you; safe because they cannot affect the bar.

---

## 7. Readability on the bar

The bar's job is a glance: *who is how full, and who has reached goal*. Gold water is the answer to the second, the fill line to the first.

### 7.1 Envelopes (what each slot may occupy)

World units: 1 = 10 cm. Slot width 2.2, glass outer diameter up to about 1.55, so about 0.65 free between neighbours; rim to the shelf above is about 0.9 after the shelf board, and a pour lifts the glass by 0.45.

| Slot | Allowed space | Never |
|---|---|---|
| Trinket | inside the glass footprint, at most 0.35 above its float line (a bobber's mast reaches about 0.24), radius at most 0.22 | taller than rim + 0.4; any light |
| Charm | right silhouette only, at most 0.12 out from the wall, hangs at most 0.55 below the rim, swing at most 25 degrees (reach at most 0.35) | left side, front centre, on the fill line zone |
| Ring | its dry-zone anchor, radial thickness at most 0.06, height at most 0.2 | any y above `base` on non-stem styles |
| Coaster | thickness at most 0.04, radius at most foot + 0.15, front edge flush | overhanging the shelf front |
| Plaque style | the existing plate footprint and layout | moving or shrinking lettering; gold body |
| Pour effect | the stream and the glass | outliving the stream |
| Garnish | at most 0.25 above the rim, 0.45 wide | right-side charm collision |
| Etch | one emblem at most 0.4, upper third, off-centre, at most 12% luminance | crossing a graduation ring |

### 7.2 Gold stays unmistakable

- Only goal water glitters and glows. No cosmetic emits glow, glitter or a gold halo.
- **Gold-coloured cosmetics** (gold coin, golden duck) are small, solid and matte-metal.
- **Honey water vs goal gold.** Measured on the current constants: `WATER_COLORS.honey.color` (`0xe0a030`) is **ΔE76 3** from the gold absorption colour (`0xe8a33a`); the next closest water, rose, is 73. The gold *wash* in Hatch (`0xf0cf7e`) is ΔE 11 from Honey's wash. A Honey glass at the whole-bar view and a gold-at-goal glass differ only by glitter and the plaque medal, which a squint loses. `docs/style.md` keeps Honey "the closest allowed". Recommendation (open question 2): retune it to a darker, redder **Tea** (for example `#b5642a`, ΔE 29 from gold and 54 from rose), a row change in `style.md`'s table.
- Information is never carried by colour alone (style.md section 9): the plaque shows the rank, the percentage and the star as well as gold.

### 7.3 The fill line stays visible

- Every glass style keeps its four graduation rings (25/50/75/100%). No cosmetic covers them.
- **Style rule:** the usable fill range (empty line to full line) must be at least **1.2 units**. Measured: pint 0.17 to 2.29 (2.12), tumbler 0.34 to 2.14 (1.80), mason 0.16 to 2.22 (2.06), goblet 1.0 to 2.31 (1.31). Goblet is the outlier: at 25% its surface is at y = 1.65, higher than a pint at 50% (1.33), so across styles heights are not comparable. It passes the rule, and the plaque groove carries the exact %. New styles (beaker, stein) must meet the rule; a beaker is the most readable by design.
- Trinkets float on the surface, so they sit at the fill line itself. The line stays readable because the water edge shows on both sides of them. Three trinkets at the 0.44 maximum width would cover about 1.3 of the 1.4-unit surface, so a glass with three large trinkets is the case to check in the squint test. Sinkers rest on the floor, away from the line.

### 7.4 Per-slot visibility

Not every cosmetic is seen at every zoom. Be explicit in the shop: **coasters** and **fine detail on charms** show mainly in the close-up; **plaque styles**, **water colour**, **trinket silhouettes** and **pour effects** read at the whole-bar view. At the whole-bar view the player's identity is style + water + one or two trinket silhouettes + plaque style; everything else is flavour.

### 7.5 The squint test (acceptance for every new cosmetic)

Run with `?players=15` at 1024x768 and at 375 px wide, in Hatch (production) and Realistic: put the new item on 5 of the 15 glasses with mixed fill; apply a 4 px blur (or squint). Pass if (a) you can still order the glasses by fill within about 10%, (b) the gold-at-goal glasses are still the warmest, brightest saturated shapes on the shelf, (c) the plaque lettering is still legible, and (d) frame time did not drop (about 60 fps with 15 players, style.md section 10). Record the screenshots in the PR.

---

## 8. Data needs (requirements for `docs/backend.md`)

Not a schema; the properties the backend must provide.

| # | Requirement |
|---|---|
| R1 | **Inventory:** per user, the set of owned item ids with `acquired_at`, `source`, `source_id`. Ids are namespaced by slot (`trinket.duck`). Owning an id twice is impossible. |
| R2 | **Equipped loadout:** per user, the versioned structure of 2.2 (style, water, up to 3 trinket ids, a `slots` map). Writes are **validated server-side**: only owned ids, at most 3 trinkets, no repeats, fits (a ring or coaster must exist for the style), unknown slot keys preserved. |
| R3 | **Unlock history:** an append-only **grant log** `(user, source, source_id, item or choice, result, time)`, unique on `(user, source, source_id)` so grants are **idempotent** (a retry or double event grants once). The history UI and the pity counters are derived from it. |
| R4 | **Server-side rolls:** random picks and pity counters are resolved on the server, seeded and recorded, so a client cannot reroll by clearing localStorage. A "choose" grant stores its offered options at grant time. |
| R5 | **Currency ledger:** append-only credits and debits (earn events, shop purchases, conversions), balance derived; a purchase is atomic with the inventory insert and idempotent. No refunds or transfers in v1. |
| R6 | **Teammates' loadouts in the group feed:** `/group/today` returns each member's committed loadout (already validated), so every client draws the same glasses. Drafts and inventory stay private. |
| R7 | **Catalogue versioning:** the loadout and the roster carry the catalogue version; an id the client does not know renders as a neutral fallback (a plain cork) rather than failing. |
| R8 | **Team milestone grants:** a job that detects a team milestone from `entries` and writes one grant per current member (idempotent per milestone). |
| R9 | **Derived, not stored:** streak, level, best streak, collection counts and set progress are derived from `entries` and inventory, so the log stays append-only (README). |
| R10 | **Shop catalogue prices** live with the catalogue (static file, versioned), not in the database, so a price tweak ships with the site. |
| R11 | **Migration:** a first CloudStore login imports the local `wellspring.glass` and auto-grants anything currently equipped. |
| R12 | **Privacy:** other players see only committed loadouts and your public collection count; no one sees your currency balance or your unopened grants. |

---

## 9. Interfaces

### 9.1 One grant contract

Everything that gives items calls one function (on the server; the client only displays the result):

```js
grant(user, {
  source: 'welcome' | 'level' | 'dungeon' | 'streak' | 'team' | 'season' | 'shop' | 'set',
  sourceId: 'level:7',                 // idempotency key, unique per (user, source)
  grant:
      { type: 'item',  mode: 'fixed',  itemId: 'trinket.paper_crane' }
    | { type: 'item',  mode: 'roll',   slot?: 'trinket', tier: 'common|uncommon|rare', set?: 'delver', bias?: { delver: 3 } }
    | { type: 'item',  mode: 'choose', n: 3, slot?: 'trinket', tier: 'common|uncommon' }
    | { type: 'currency', amount: 20 }
})
// -> { grantId, itemId } | { grantId, pending: [itemId, ...] } | { grantId, converted: { currency } }
```

Division of labour: **leveling and dungeon own *when* and *how much*** (thresholds, amounts, tier caps); **customisation owns *what*** (the catalogue, tiers, sets, rolling and conversion rules). Neither doc hard-codes an item id except for fixed grants of named items.

### 9.2 With leveling (`docs/leveling.md`)

Proposed reward slots; `leveling.md` confirms the levels and curve:

| Slot | Grant |
|---|---|
| Level 1 (welcome) | free items + `choose` 1 of 3 Commons |
| Odd levels | `roll` (Common 60 / Uncommon 28 / Rare 12) |
| Even levels | `currency` |
| Every 5th level | milestone: a style unlock, a pour effect, a plaque style, or a `choose` Rare |
| Best streak 7 / 30 / 100 | `choose` Uncommon / `choose` Rare / `fixed` named Legendary |
| Daily goal day | `currency` 20 (>= 50% of goal: 8) |

Needed back from leveling: the level, goal-day and best-streak signals (derived server-side from `entries`), and whether a **skill tree** may later add *cosmetic* unlocks (it must not add stat bonuses; section 1).

### 9.3 With the dungeon (`docs/dungeon.md`)

| Signal from dungeon | Customisation response |
|---|---|
| `runCompleted { runId, day, depth, outcome }` | one roll, `sourceId: 'run:' + day` (one per day). Weighted 60% to Delver. Depth raises the tier cap (Uncommon at depth 1-2, Rare at 3-4, Legendary only for the named deep grant of the wisp). |
| outcome `failed` | still pays a roll capped at Uncommon |
| deepest-floor first clear | `fixed` grant of the Will-o'-wisp (once) |
| a dungeon-flavoured plaque style | `fixed`: Dungeon iron on first clear of floor N |

The dungeon may **show** the player's glass or trinket for flavour but equipment has **no gameplay effect** (cosmetic only, section 1). Every set must have at least two sources (Delver items are also in level `choose` lists and the Common ones in the shop) so a player who skips the dungeon is never locked out.

### 9.4 With the bar and style workstreams

- **Bar (`bar.js`, `plaques.js`):** the plaque rework in style.md section 9 lands first; plaque styles are then a parameter to `createPlaque().show()` and `drawPlaque()`. Per the CLAUDE.md rule, the smallest change; named in that PR. The Bar workstream also owns where **team decor** goes.
- **Rendering and water:** adds the `lift` on `Vessel`, `fill`, `anchors` per style, pour variants of `Stream`, and shader-look entitlements.

### 9.5 Code touch points (smallest changes, owners per CLAUDE.md)

| File | Change | Owner |
|---|---|---|
| `js/collection/` (new) | `catalog.js`, inventory and grant client, attachment modules | Customisation |
| `core/trinkets.js` | hooks, `rest`, geometry/material cache, 30 definitions | Customisation (touches core) |
| `core/glass.js` | `syncTrinkets` matches by id, not index (removing the first trinket now re-drops the others), `syncAttachments`, `DEFAULT_GLASS` v2 | Customisation (touches core) |
| `core/vessels.js` | `anchors` per style, `lift`, `fill`; Honey row | Rendering and water |
| `core/roster.js` | mock teammates draw from the catalogue, with slots | Backend |
| `core/store.js` | `CloudStore` carries inventory, loadout, ledger | Backend |
| `main.js` | `loadGlass()` validates against inventory; `ctx.setGlass` splits into preview and commit | Customisation |
| `spaces/workshop.js` | tabs, collection, preview and revert, cabinet view | Customisation |
| `spaces/plaques.js` | style records | Bar |
| `restyle()` in `glass.js` | does not dispose the old vessel's geometry; with frequent previewing this becomes a leak, fix it in the same change | Customisation |

---

## 10. Phasing

**Phase 0: groundwork, no visible change.** Catalogue data file; loadout v2 shape plus migration of `wellspring.glass`; trinket geometry/material cache; `syncTrinkets` by id; `fill` on vessels; decide Honey (question 2).

**Phase 1: MVP (the collectible loop).**
- Local inventory (`wellspring.inventory`) and a `grant()` that leveling and dungeon stubs can call; unlock history.
- 2 free styles (pint, tumbler), all 8 waters free, mason and goblet unlockable.
- 10 Common trinkets: the 4 existing plus cork, lemon, cucumber, ice cube, lily pad, coin; hooks `onPoke`, `tick`, `onGoal`, `rest: 'sink'`.
- Workshop: tabs (Look, Collection, Stats), draft preview with commit and revert, locked states with hints, NEW badges, the reveal drop, rarity pips in tooltips.
- Budgets and the squint test written into the review checklist.

**Phase 2: depth and the shop.**
- Currency and the shop (needs `leveling.md`'s economy); extra water swatches; shader-look entitlements (Rendering).
- **Plaque styles** (after the plaque rework): the 10 starter styles.
- **Attachments:** anchors, `syncAttachments`, first 4 charms, 4 rings, 4 coasters.
- Uncommon and Rare trinkets with `onPour`, `onNeighbour`; sets and set cards; 2-3 pour effects; pity and server-side rolls (with the Cloudflare backend).

**Phase 3: showcase and long tail.**
- Cabinet and trophy shelf, saved looks, Legendaries and capstones, team milestone decor (Bar), seasonal windows, rim garnish, plaque pins, two new glass styles (beaker, stein), private furnishings, etching if everything else read well.

---

## 11. Open questions (each with a recommended default)

| # | Question | Recommended default |
|---|---|---|
| 1 | Currency name and icon | "Droplets", a silver (not gold) drop icon, since gold means a goal reached |
| 2 | **Honey is ΔE 3 from goal gold** (section 7.2); style.md keeps it. Retune? | Yes: replace Honey with a darker, redder Tea (about `#b5642a`) and update style.md's table |
| 3 | Can a glass carry the same trinket twice (today it can)? | No: one of each, since you cannot own duplicates |
| 4 | The "You" plaque is blackened iron today. With selectable styles, how do you tell yours? | Everyone sees your chosen style; the plate still says "You" to you. Retire the iron signal (a style.md change) |
| 5 | Charms always on the right-hand side? | Yes (collision rule); revisit if a left-hand garnish is added |
| 6 | Coaster travels with the glass (even during a pour)? | Yes, as one unit |
| 7 | Can Rares appear in the shop? | No: Rare and Legendary trinkets are earned |
| 8 | Are team milestone rewards for every current member? | Yes, everyone |
| 9 | Preview autosaves on leaving the workshop? | Yes, with a Revert button |
| 10 | Low goals make goal days cheap. Police it? | No; daily caps bound it for a team of friends. Revisit if abused |
| 11 | Seasonals return yearly, no "first year" badge? | Yes, no badge, no FOMO |
| 12 | A fourth trinket slot as a reward? | No: fixed at 3 (bar clearance). Offer saved looks instead |
| 13 | Free text on charms (name tags)? | No in v1 (moderation burden and legibility); preset initials later |
| 14 | Show other players' flourishes (idle sweeps, hops)? | Yes by default, off when Reduced motion is on; a Settings toggle |
| 15 | Tabs in the existing 330 px panel, or a wider panel? | Tabs in the same panel (phone bottom-docked at 42vh stays) |
| 16 | Which sets exist at launch? | Bath, Origami, Harbour, Delver, Spa, Pond; Autumn seasonal is the first new seasonal after launch |

---

## Appendix: numbers used

All measured from `main`, `vessels.js` unless stated.

| Style | Height | Empty line (`base`) | 25% | 50% | 75% | 100% (`fillTop`) | Fill range |
|---|---|---|---|---|---|---|---|
| Pint | 2.45 | 0.17 | 0.78 | 1.33 | 1.84 | 2.29 | 2.12 |
| Tumbler | 2.30 | 0.34 | 0.82 | 1.28 | 1.72 | 2.14 | 1.80 |
| Mason | 2.45 | 0.16 | 0.64 | 1.13 | 1.61 | 2.22 | 2.06 |
| Goblet | 2.45 | 1.00 | 1.65 | 1.89 | 2.10 | 2.31 | 1.31 |

Shelf geometry (`bar.js`): slot 2.2, shelf gap 3.5, glass centre z = -0.05, shelf front z = 0.6 (0.9 on the bottom shelf), pour lift 0.45. Colour distances are CIE76 ΔE between the sRGB constants in `vessels.js`. Trinket sizes: duck radius 0.19, boat 0.2, d20 0.12, bobber 0.09 (`trinkets.js`).
