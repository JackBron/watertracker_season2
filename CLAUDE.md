# Wellspring: working notes for Claude

A team water tracker rendered as one three.js scene. Static site with no build step (GitHub Pages);
three.js r170 comes from jsDelivr through the import map in `index.html`.

## Run
`python tools/serve.py 8174`, then open http://localhost:8174. It serves with no-cache headers.
Keep port 8174: localStorage (logged drinks, settings) is stored per origin.
Add `?debug` to expose `window.wellspring` (stage, director, spaces) in the console. Example: override `wellspring.dungeon.pose` to frame something up close.

## Layout
```
js/main.js          entry: builds stage + spaces, shared UI (drinks, settings, nav), input routing, frame loop
js/core/            shared engine. Changes here affect every space.
  stage.js          renderer, scene, camera, studio env map, shadow helpers
  director.js       camera between spaces (turns by yaw/pitch); order: workshop | bar | dungeon
  stylize.js        post-process: Realistic / Hatch, SSAO, outlines, water mask layers
  vessels.js        glass styles (VESSEL_TYPES), WATER_COLORS, water body, ripple sim, slosh, idle waves
  glass.js          buildGlass / restyle / syncTrinkets from a player's { style, water, trinkets }
  trinkets.js       floating collectibles + Floater physics
  fx.js             Drops, Bubbles, Stream (water falling into a glass)
  fire.js           procedural torch flame (shader), glow, embers, flickering light
  textures.js       procedural canvas textures
  store.js          LocalStore (localStorage). A future CloudStore must keep this interface.
  roster.js         players: "you" from the store, teammates mocked + simulated
js/spaces/          one file per place in the room
  bar.js            ranked back-bar shelf (front wall)
  plaques.js        rustic metal name plaques fixed to the shelf slots (canvas-textured, CLEAN_LAYER)
  hall.js           floor + all three walls (one plaster/wainscot treatment; cuts the dungeon opening)
  workshop.js       left: pedestal glass + customisation/stats panel (#workshopHud)
  dungeon.js        right: placeholder door (#dungeonHud)
```

## Space contract
A space module exports `createX(ctx, layout)` and returns:
`{ id, root, lights, pose() -> {pos, target}, update(dt, time), vessels(), floaters(), hover(ray)?, click(ray)?, wheel(ev, ray)?, key(e)?, onEnter()?, onLeave()? }`
- Add all of its objects under `root`, and its lights to `lights`. main.js switches a space's lights on only while it is in view, because every light costs shading time on every glass pixel.
- Its HUD goes in `index.html` with the class `<id>-only`. CSS shows it only when `body[data-space=<id>]`.
- Talk to other spaces through `ctx` (`ctx.bar`, `ctx.setGlass`, `ctx.store`, `ctx.fx`). Never import another space's internals.
- World units: 1 = 10 cm. The room's floor is `layout.floorY`. Side spaces sit at `HUB_Z` (hall.js).

## Conventions
- Plain ES modules, no framework, no bundler. Small focused functions, comments explain *why*.
- Water meshes enable `WATER_LAYER` and set `userData.maskColor` (the Hatch wash). Anything floating in water enables `OCCLUDER_LAYER`. Signs or any lettering in the scene enable `CLEAN_LAYER` so Hatch never hatches over them (stylize.js).
- Walls come from hall.js only, so the room stays consistent. Spaces add furniture, not wall surfaces.
- Glass casts partial shadows via `castGlassShadows` (stage.js). Don't give transparent things full shadows.
- After a visual change, check both looks (key `H`) and a narrow window. Aim for ~60 fps with 15 players.
- localStorage keys are prefixed `wellspring.`.

## Workstreams (one Claude session each, on its own branch)
| Workstream | Owns | Touches core? |
|---|---|---|
| Bar / leaderboard | spaces/bar.js, spaces/plaques.js | rarely |
| Workshop / customisation | spaces/workshop.js, glass.js, trinket models | glass.js, trinkets.js |
| Dungeon | spaces/dungeon.js (+ new files under js/dungeon/) | no |
| Rendering & water | core/stylize.js, vessels.js, fx.js, fire.js, stage.js | owns core |
| Environment (the room) | spaces/hall.js, room props and set dressing in every space, per-space lighting, core/textures.js | textures.js only |
| Backend (Cloudflare) | worker/ (new), core/store.js → CloudStore, roster.js | store/roster only |
| Progression (levels, skill tree) | js/progression/ (new) | reads store |
A session that needs a change in a file another workstream owns makes the smallest change it can and says so in its PR.
Visual work follows `docs/style.md` once it is merged. The Style session writes that guide; builders apply it.
