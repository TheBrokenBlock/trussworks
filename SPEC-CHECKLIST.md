# Spec checklist — Cayden's spec vs v1.0 build

v1.1 additions audited below. Audited item by item against `~/memory/topics/trussing-game.md`,
the goal `GOAL.md` design notes, and Cayden's 2026-12-22 start message.

## Core

- [x] Node/member editor (place node, drag member to create)
- [x] Build → test → test the limits core loop
- [x] 2D mode
- [x] 3D mode (orbit camera, build-layer plane, z slider)
- [x] Sandbox mode (build anything, see how tall/strong)
- [x] Poly Bridge-like levels — 6 (3 bridge/truck, 3 tower/wind), budgets, stars
- [x] Skyscraper building (repeat floors, wind, bend mode)
- [x] Decent mobile usability (touch, pinch zoom, big targets, collapsible tools)
- [x] Static single file, no backend, no accounts

## Physics

- [x] Simple vs advanced physics **toggle, not a slider**
- [x] Simple is default and genuinely good (full XPBD simulation)
- [x] Simple bend = faked visual bend on broken member
- [x] Advanced: more iterations/substeps
- [x] Advanced: stress tracked along parts of a member (3 segments, drawn)
- [x] Advanced: bending compressed metal keeps pushing, weaker and weaker
- [x] Metal fatigue separate toggle in advanced settings
- [x] Bend vs snap failure toggle
- [x] Bend applies to metal only; concrete/wood snap
- [x] Buckling: long thin compression members weaker (section inertia in advanced)

## Materials

- [x] Simple presets: wood (own size), steel, concrete, rope, cable, road deck
- [x] Advanced West Point-style: carbon / HSLA / quenched & tempered steel
- [x] Cross-sections: solid square, hollow square, solid round, hollow round
- [x] Diameter setting, apply to selected members
- [x] Separate compressive vs tensile strength per material
- [x] Rope zero compressive strength (folds), good tensile
- [x] Steel cable strong tension only
- [x] Max lengths: rope/cable longest (30 m), rigid shorter
- [x] Cost displayed (West Point-style), level budgets, star ratings
- [ ] Springs — **deferred per spec**
- [ ] Hydraulics — **deferred per spec**

## Editor tools

- [x] Symmetry mode (mirror building)
- [x] Copy / paste (box select, Ctrl+C/V)
- [x] Snapping toggle
- [x] Grid toggle
- [x] Line fill tool
- [x] Parabola fill tool (arch/sag)
- [x] Linked repeat-floors (edit original → repeats update)
- [x] Undo / redo
- [x] Anchor/pin tool, delete tool, select/move

## Test tools (People Playground feel)

- [x] Stress view inside members + legend
- [x] Attach rope to any part (build mode and live during test)
- [x] Adjustable weights, place on top, drop live during test
- [x] Collision toggle (weights pass through when off)
- [x] Wind testing, steady vs gust toggle, direction/strength slider
- [ ] Sinking soil / foundations — **deferred per spec** (bonus levels later)

## UI / onboarding

- [x] Progressive introduction (simple UI + tutorial first)
- [x] Advanced toggle on the side revealing organized top bar
- [x] Settings grouped by job, not a Photoshop wall
- [x] In-game dev log listing everything added
- [ ] Navigation ease judged by Cayden/friends (builder can't judge fairly)

## Saves / hosting (start-message additions)

- [x] Save slots (8) in localStorage + level progress + autosave
- [x] Export structure as .json file
- [x] Export/import copy-paste code
- [x] Import .json file
- [x] No accounts; storage volatility explained in-game
- [x] Hosted static (see README for URLs + jsDelivr content-type evidence)

## v1.1 — Cayden's pre-test changes (2026-12-22 18:50 CST)

- [x] Default collision: walls/terrain + road deck only
- [x] Full-collision toggle makes every member solid
- [x] Test run does not lock the user out (live + paused interaction)
- [x] Grab tool: spring-vector to mouse, force grows with drag, kN shown, touch
- [x] Stack multiple cars on top of a structure
- [x] Car weight adjustable live, incl. slowly increasing while seated (slider)
- [x] Pause time, rope a car underneath the bridge, resume, it hangs/swings
- [x] Delete member live during test; add member/node live; anchor live
- [x] Pause/resume + slow-mo

## v1.2 — Cayden's first testing round (2026-12-22 19:32 CST)

- [x] Broken members never disappear, any mode (physical debris fragments)
- [x] Grid toggle in main/simple UI + G key; default grid finer (0.5 m)
- [x] Slight flex/non-rigidity in all nodes/joints/members, log-based
- [x] Real-time physics feel based on Poly Bridge / Poly Bridge 2
- [x] West Point = material/structural settings reference only (static
      failure detection, no real-time simulation — TrussWorks simulates it)
- [x] Select tool fixed: click-select + drag box-select, build/test/paused,
      2D+3D, mouse+touch; pan/orbit separate
- [x] Anchor nodes can be unanchored back to normal (tool click, selection
      buttons, A key; live, multi-node, level anchors)

## v1.3 — material flexing (2026-12-24)

- [x] Visible material flexing in simple/default physics (not advanced-only)
- [x] Wood noticeable, steel small, deck moderate-low, concrete near-none
- [x] Advanced physics shows somewhat more flex; amounts modest/capped
- [x] Horizontal sag (self-weight + load), compression bow, tension straightens
- [x] Length / diameter / section-inertia scaling
- [x] Rope/cable slack sag, straightens under tension
- [x] Smooth curve rendering 2D + 3D, advanced segment stress + deck dashes follow
- [x] Smoothed flex (no jitter); physics/failure unchanged

## v1.4 — fire / heat destruction sandbox (2026-12-26)

- [x] 🔥 Ignite tool (F): click/drag members ablaze, touch, auto-starts test
- [x] ♨ Blowtorch tool (B): hold to heat fast, flame cone, cuts steel
- [x] 💧 Water tool (W) + 🧯 Douse all: douse/cool, wet re-ignition delay
- [x] Wood/rope/deck burn, thin, char, weaken, sag more, crumble to debris
- [x] Steel/cable heat + glow + weaken, cool + recover, never ignite
- [x] Concrete slow spalling heat damage, never burns
- [x] Fire spread: shared-node conduction + radiant, wind-biased
- [x] Advanced → Test: fire spread toggle + intensity slider
- [x] Heat weakening in real failure capacity + solver stiffness
- [x] Flame/ember/smoke/spark/water particles, capped pool, 2D + 3D
- [x] Reset/rebuild clears fire; saves do not persist fire state

## v1.5 — bombs + harder campaign (2026-12-26)

- [x] 💣 Bomb tool (X): place charges, radius preview, click-to-detonate
- [x] Radius + power sliders; 💥 Detonate all (D) sequential blasts
- [x] Blast breakage by distance vs material strength; battered survivors
- [x] Blast impulse (nodes/cars/debris), ignites nearby wood, shake/FX
- [x] Standing verdict + % members / % base destroyed readout
- [x] Campaign 15 levels, 💀 difficulty, all selectable, ids preserved
- [x] Material-restricted levels enforced; twin-vehicle level
- [x] Scripted blast/fire event levels (Demolition Day, Firebreak, 90% Base)
- [x] Reference builds verified in budget (see DEVLOG v1.5 honesty note)

## v1.6 additions (2027-01-01)
- [x] Material cost ($/m) + tooltips in tools panel; tool tooltips
- [x] Empty-state example loaders + first-move hint (progressive UI)
- [x] Mobile 44px touch targets; focus-visible outlines; aria labels
- [x] Stress harness tests/stress.js (large lattice, combined
      fire/bombs/wind, 120 s long run, object pile, NaN checks)
- [x] Large-structure performance: adaptive substeps >500 members only
