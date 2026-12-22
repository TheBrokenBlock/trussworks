# TrussWorks dev log

## v1.0 — first full build (2026-12-22)

Built all at once from Cayden's spec, as requested — not a partial slice.
Cayden and his friends batch-test bugs; fixes come in rounds.
The same log is readable in-game (❓ Help → 📓 Dev log).

### Added

- 2D and 3D building (3D: orbit camera, build-layer plane, z slider in Advanced)
- Sandbox + 6 levels (3 bridges with a driving truck, 3 wind towers),
  star ratings by cost, progress saved in browser
- Node/member editor: drag members, road deck, nodes, select/move/box-select,
  delete, anchor/pin, pan/orbit, pinch + scroll zoom, mobile touch targets,
  collapsible tool panel on small screens
- Real XPBD physics simulation (honest failure, nothing scripted):
  - Simple physics (default, genuinely simulated, not dumbed down)
  - Advanced physics **toggle** (not a slider): more substeps, per-segment
    stress, buckling from section inertia, bending metal keeps pushing
    with decaying stiffness
  - Simple-physics bend mode fakes the bend visually on a broken member,
    exactly as specified
- Bend vs snap failure toggle — metal only; wood/concrete snap
- Metal fatigue toggle (advanced settings): stress-range cycles accumulate
  damage; fatigued members glow red at the midpoint and lose strength
- Materials with separate tension/compression strength: wood, steel,
  concrete (strong push, weak pull), rope (**zero** compression — it folds),
  steel cable (strong pull only), road deck
- Max member lengths: rope/cable longest (30 m), rigid members shorter
- Advanced West Point-style steel: carbon / high-strength low-alloy /
  quenched & tempered; solid/hollow square & round sections; diameter
  slider; apply to selected members; cost shown everywhere, level budgets
- Poly Bridge editor tools: symmetry, copy/paste, snapping toggle, grid,
  line fill, parabola (arch/sag) fill
- Linked repeat-floors for skyscrapers: stamp floors up; editing the
  original floor's nodes/materials updates the repeats
- Test tools: stress view (green→yellow→red with legend), drop adjustable
  weights (live during a test), tie a rope from any node to an anchor
  (live too), collision on/off for weights, wind slider + steady/gust toggle
- Progressive UI: simple tools first, 5-step tutorial, ⚙ Advanced side
  toggle reveals an organized Google Slides-style top bar
  (Physics / Failure / Steel / Editor / Repeat floors / Test / Examples)
  instead of a Photoshop wall of settings
- Saves: 8 localStorage slots + level progress + autosave.
  Export/import structures as .json files or copy-paste codes
  (browser storage is erasable — export what you love). No accounts.
- Shareable URL states: `?example=tower&adv=1&test=1&dim=3&level=b1`

### Deferred on purpose (per spec — many settings, add when core is solid)

- Springs and hydraulics
- Sinking soil / designable foundations (bonus levels + sandbox toggle later)

### Known limits / please bug-test

- **Menu navigation ease is for Cayden + friends to judge** — the builder
  already knows where everything is, so that judgement can't be faked here.
- 3D editing uses a build-layer plane; placing nodes off-plane is clunky.
- Vehicle is a single rolling mass, not a full two-axle truck.
- Fatigue uses a simplified cycle counter, not full rainflow counting.
- Physics values are game-scaled, not real-world engineering numbers.

### Testing done for v1.0

- `node --check` on the extracted inline JS: OK
- Headless logic/physics tests (`tests/run-tests.js`, 48 checks):
  materials, truss holds load, weak beam breaks, rope folds in compression /
  holds in tension, concrete compression, bend vs snap (simple ghost +
  advanced yield), fatigue accumulation on/off, tower in gusts, truck
  crossing level 1, 3D pyramid, linked repeat floors, import/export
  roundtrip + bad-code rejection, collision toggle, parabola/line/symmetry/
  copy-paste, per-segment stress, all levels load.
  Run 3× — 48/48 passed each time.
- Headless Chrome screenshots: desktop tutorial, advanced bar + test mode
  stress view, 3D tower, mobile layout. All render.
- Not yet tested: real phone touch feel, school Chromebook, real users
  finding things in the menus. That's the bug-test round.
