# Wellspring: water tracker (proof of concept)

A static three.js site, ready for GitHub Pages: no build step. three.js r170 loads from jsDelivr through an import map.

## Run locally
ES modules don't load from `file://`, so serve the folder:

```
python tools/serve.py 8174
```
Then open http://localhost:8174. The script is a no-cache static server, so edits show up on reload.

## What's here
One room, three places. You turn between them with `A`/`D` or the edge buttons:
- **Workshop** (left): your glass on a marble pedestal. Choose its style (pint, tumbler, mason jar, goblet) and colour, put in up to 3 floating trinkets, and see your stats (today, streak, best day, the last 7 days).
- **Bar** (front): everyone's glass on a back-bar shelf (1–3 shelves by player count), ranked by % of goal. When someone drinks, their tray slides out and water falls in from above.
- **Daily Dungeon** (right): a placeholder arched door with torches and stairs down. Click it to open.

Water has idle waves, rising bubbles, splashes and a shimmering caustic; glasses cast pale shadows. The look switches between Realistic and Hatch (`H`).

Code layout and conventions are in [CLAUDE.md](CLAUDE.md).

Controls:
- `1`/`2`/`3` or the buttons: log a drink.
- `A`/`D`: turn to the workshop or the dungeon. `Esc` returns to the bar.
- At the bar, click or scroll in on a glass to look closer. Scroll out or `Esc` shows the whole bar, and `←`/`→` steps by rank.
- Drag a trinket to fling it, or click it to poke.
- `?players=N` (or Settings) sets 2–15 players.

## Next: cloud
GitHub Pages serves only static files, so the API lives on Cloudflare:
- **Worker** at `api.<domain>`: `/auth/invite/:code`, `/me/today`, `POST /me/entries`, `DELETE /me/entries/:id`, `/group/today`
- **D1** tables: `users`, `invites`, `entries(user_id, day, ml, kind, t)`
- Auth: invite link, then email magic link (or Cloudflare Access), then a session cookie (`SameSite=None; Secure`, with CORS limited to the Pages origin)
- Leveling, the daily dungeon and the skill tree derive from `entries`, so keep the log append-only.
