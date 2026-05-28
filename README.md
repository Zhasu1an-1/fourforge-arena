# FourForge Arena

FourForge Arena is a startup-style Connect Four platform for fast strategic duels. It is not only a board game: it combines AI competition, post-match coaching, city identity, progression, shareable rooms, and a visible Pro monetization path.

## Built features

- Full Connect Four rules: gravity, turn order, full-column blocking, draw detection, and highlighted winning lines.
- AI Arena with Rookie, Sharp, Pro, and Grandmaster levels. Stronger levels use minimax-style search and tactical evaluation.
- Best Move assistant that explains wins, blocks, center control, and fork-building ideas.
- AI Coach scorecard after matches: move quality, missed blocks, forks, edge-vs-center patterns, next lesson, and coach score changes.
- Daily Tactic mode for training strategy in short sessions.
- Match history, replay notes, exportable notation, XP, streaks, rating, and profile persistence in LocalStorage.
- City leaderboard layer for social identity, such as top players from Almaty.
- Same-screen two-player mode.
- Real Duel Link multiplayer through a WebSocket server. Friends can join the same room link and receive moves in realtime.
- Pro Shop surface with premium skins, Founder Pro state, and a clear Stripe-ready upgrade concept.
- Dark/light themes, responsive mobile layout, and polished product UI.

## Audience

FourForge is for students, casual competitive players, and children learning strategic thinking. The niche is quick tactical duels with coaching: users can play a short match, learn one concrete idea, and come back later to improve their rating.

## Why this can become a real service

Most Connect Four websites only let people play. FourForge creates retention loops: daily puzzles, coach score, streaks, city leaderboard, match history, shareable duels, and premium cosmetic/analysis upgrades. That gives the product a path toward multiplayer seasons, school clubs, and paid Pro accounts.

## Run locally

For single-player and same-screen play, you can open `index.html` directly.

For real WebSocket multiplayer, run the local server:

```bash
npm run dev
```

Then open `http://127.0.0.1:4173`.

To play with a friend on the same Wi-Fi:

1. Run `npm run dev`.
2. Open the app through your computer IP, for example `http://192.168.1.20:4173`.
3. Press `Duel Link`.
4. Send the copied room link to your friend.
5. Both players will connect to `/ws` and moves will sync through WebSockets.

## Next production steps

- Replace the local leaderboard with Supabase or Firebase auth and database.
- Connect Stripe Checkout to Pro upgrades and custom skins.
- Add cloud replay pages, friend invites, and city seasons.
- Add parent/teacher dashboards for the strategic-thinking learning niche.

The game made by vibeCoding 
