# TrussWorks — Bridge & Skyscraper Builder

A single-file static web game: build bridges and skyscrapers from nodes and
members, then test them with a truck, weights, ropes, and wind until they
break — or don't.

- 2D + 3D, sandbox + levels, simple/advanced physics toggle, bend vs snap,
  metal fatigue, West Point-style steel settings, symmetry, line/parabola
  tools, linked repeat floors, stress view.
- No backend, no accounts. Saves live in your browser (localStorage);
  export structures as files/codes so you never lose them.

Open `index.html` in any browser, or play the hosted version.
See `DEVLOG.md` for what was added and `SPEC-CHECKLIST.md` for the spec audit.
Tests: `node tests/run-tests.js`

## Hosting

- Play: https://thebrokenblock.github.io/trussworks/ (GitHub Pages, verified
  200 + `text/html`, content hash matches this repo)
- Mirror: https://raw.githack.com/TheBrokenBlock/trussworks/main/index.html
  (verified 200 + `text/html`)
- jsDelivr: https://cdn.jsdelivr.net/gh/TheBrokenBlock/trussworks@main/index.html
  serves the file (200) but as `text/plain` with `nosniff`, so browsers show
  the source instead of running the game. jsDelivr does this for HTML on
  purpose; it cannot host a runnable page directly. If jsDelivr is the only
  unblocked domain somewhere, download the single `index.html` and open it
  locally — it needs no network at all.
