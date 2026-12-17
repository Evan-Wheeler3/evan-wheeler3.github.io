# Chess Coach

Trains how you find moves, using your own Chess.com games. It's a static site, so there's no server.

- Games load by username from Chess.com's public API.
- Stockfish runs in the browser.
- Games and progress are saved in the browser (IndexedDB), with backup and restore under Setup.
- The AI coach is optional. It uses your own OpenAI key, kept in your browser.

Run it locally with any static server, for example `python3 -m http.server`.

## Licences

This app is GPL-3.0, because it ships [Stockfish.js](https://github.com/nmrugg/stockfish.js) (see `engine/COPYING.txt`). chess.js is BSD-2-Clause. Pieces are by Cburnett, CC BY-SA 3.0.
