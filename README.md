# Thirty-Eight Midnights

The new year reaches the world 38 times, once for each clock offset in use. This is a one-button rhythm game about lighting a firework for every one of them.

Play: https://sorodent.github.io/thirty-eight-midnights/

- Hold (mouse, touch or Space) to send up a rocket. Let go when a place meets the midnight line. Longer holds burst bigger, but the next midnight may be close.
- A quarter of an hour is one beat at 100 beats a minute, so Kiritimati to Pago Pago takes exactly one minute, and the odd offsets (Chatham, Eucla, Kathmandu) fall off the beat because they really do.
- The title screen stands at the real midnight, wherever it is when you open it.
- At the end your fireworks are printed as a sheet of matchbox labels you can save.

No build step and no dependencies: serve the folder and open it. `npm test` checks the rules, and checks every offset against the time zone data in Node.

`places.js` the 38 places · `time.js` beats and the real midnight · `rules.js` timing · `art.js` the drawings · `draw.js` bursts and labels · `sound.js` the music, all generated · `main.js` the game.

Fonts: Rozha One and Saira Condensed, SIL Open Font License (see `fonts/`).
