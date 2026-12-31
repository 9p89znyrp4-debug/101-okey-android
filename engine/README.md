# OKEY Furkan Engine

A dependency-free CommonJS library for four-player 101 Okey. Use the extracted folder directly or install the release tarball with `npm install ./okey-furkan-engine-1.3.1.tgz`. No Android SDK or Firebase account is required.

Run this example from the engine directory with Node.js 18+.

```js
const E = require('.');
const match = E.deal({ hands: 1, level: 1 });
const first = E.active(match).hand[0];
if (E.discard(match, first)) throw Error('Discard failed');
if (E.draw(match)) throw Error('Draw failed');
console.log(match.turn, E.view(match).hand.length); // 1 22
```

In an installed project use `require('okey-furkan-engine')`. A browser script can load index.js before a second script that uses the global lexical binding `Okey`.

| API | Contract |
| --- | --- |
| deal(settings, previous, random) | New match state. Pass null and a seeded function returning a value in [0,1) for repeatable tests. |
| active(state) | Live player object. Treat it as read-only. |
| view(state) | Independent strategy snapshot without stock order or other players’ hands. |
| discard(state, id), draw(state, fromLeft), putBack(state) | Mutate the state. An empty string means success. A nonempty Turkish message explains a rejected move. |
| totals(state) | Scores by player or team. Lower is better. |

Physical IDs 0–103 contain two copies of each face. IDs 104–105 are false jokers. Pass physical IDs to moves. Keep full state on the server in networked games.

Run `npm test` from this directory. The MIT license is included.
