# Santa and His Elves

A claymation-style Christmas game for kids ages 6 to 8, built with Three.js. You play Pip, a new elf, helping Santa, Mrs. Claus and Rudolph get Christmas ready before sunset.

## Play it locally

```bash
npm install
npm run dev      # opens a local dev server
npm run build    # builds the game into dist/
```

## What's in here

- `src/main.js`: boot, the village you walk around, switching into stations
- `src/village.js`: the North Pole village layout and cast
- `src/characters.js`: Santa, Mrs. Claus, elves, reindeer and Frosty, sculpted from clay shapes
- `src/clay.js`: the clay look (fingerprint bump texture, lumpy hand-made geometry)
- `src/workshop.js`: Toy Workshop mini-game (build and wrap three toys)
- `src/audio.js`: sleigh-bell sounds, a music-box Jingle Bells, spoken narration
- `src/ui.js`: speech bubbles, stars, buttons
- `docs/STORY.md`: story outline and cast
- `prototypes/style-test/`: the first clay look test

## Controls

Arrow keys or WASD to walk, tap or click the snow to walk there, Space to talk or go in. In the workshop, tap a piece or press 1 to 6.

## Roadmap

1. Story and clay style test (done)
2. Explorable village and Toy Workshop (done)
3. Kitchen, Reindeer Stable, Sleigh Delivery, trivia and sing-alongs
4. Polish, web release and a downloadable Windows desktop app
